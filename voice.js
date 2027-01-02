/* Voix des séances. Trois sources, dans l’ordre : les mots enregistrés sur cet appareil, la voix
   livrée avec Tempo (voix.mp3, celle d’Aurélien), puis la voix de synthèse du téléphone.
   Les enregistrements de l’appareil restent dans ce navigateur (IndexedDB). */
const Voice = (() => {
  const RATE = 24000,
    MAX_SECONDS = 6;
  /** Morceaux d’annonce. L’identifiant est la clé de stockage : ne le renomme pas. */
  const PHRASES = {
    "phrase:echauffement": "Échauffement",
    "phrase:repos": "Repos",
    "phrase:ensuite": "Prochain exercice",
    "phrase:mi-parcours": "À mi-parcours",
    "phrase:terminee": "Séance terminée",
  };
  const UNITS = {
    "unit:repetitions": "répétitions",
    "unit:repetitions-lentes": "répétitions lentes",
    "unit:secondes": "secondes",
    "unit:par-cote": "par côté",
  };
  const DOSE_UNITS = { s: "secondes" };
  const phrase = (key) => ({
    id: "phrase:" + key,
    text: PHRASES["phrase:" + key],
  });
  /** Le nom interne sert de clé, comme pour l’historique : un clip survit à un changement d’affichage. */
  const move = (name) => ({ id: "move:" + name, text: Names.of(name) });
  /** « 8 par côté » → le nombre, puis l’unité. */
  function dose(text) {
    const [, count, rest] = text.match(/^(\d+)\s*(.*)$/) || [];
    if (!count) return text ? [{ id: "", text }] : [];
    const unit = DOSE_UNITS[rest] || rest,
      id = Object.keys(UNITS).find((k) => UNITS[k] === unit) || "";
    return [
      { id: "number:" + Number(count), text: count },
      unit && { id, text: unit },
    ].filter(Boolean);
  }

  /* ---------- Stockage ---------- */
  /** id → { id, rate, pcm: Int16Array } */
  const clips = new Map();
  let loaded = false;
  function store(mode, work) {
    return new Promise((resolve, reject) => {
      const fail = () =>
        reject(
          Error("Enregistrement impossible. Vérifie l’espace disponible."),
        );
      if (!globalThis.indexedDB) return fail();
      const r = indexedDB.open("tempo-private-voice", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("clips", { keyPath: "id" });
      r.onerror = r.onblocked = fail;
      r.onsuccess = () => {
        const tx = r.result.transaction("clips", mode),
          request = work(tx.objectStore("clips"));
        tx.oncomplete = () => (r.result.close(), resolve(request?.result));
        tx.onerror = tx.onabort = () => (r.result.close(), fail());
      };
    });
  }
  /** Voix livrée : des MP3 mis bout à bout, et la place de chacun. id → [début, taille] */
  let pack = { index: {}, bytes: new ArrayBuffer(0) };
  async function loadPack() {
    const version = "?v=" + document.documentElement.dataset.version;
    const [index, bytes] = await Promise.all(
      ["voix.json", "voix.mp3"].map(async (file) => {
        const r = await fetch(file + version);
        if (!r.ok) throw Error(file);
        return file.endsWith("json") ? r.json() : r.arrayBuffer();
      }),
    );
    pack = { index, bytes };
  }
  // Une source absente n’empêche rien : la suivante prend le relais.
  const ready = Promise.allSettled([
    store("readonly", (s) => s.getAll()).then((rows) =>
      rows.forEach((c) => clips.set(c.id, c)),
    ),
    loadPack(),
  ]).then(() => (loaded = true));
  const inPack = (id) => Object.hasOwn(pack.index, id);
  async function save(list) {
    await store("readwrite", (s) => list.forEach((c) => s.put(c)));
    list.forEach((c) => clips.set(c.id, c));
  }
  async function remove(id) {
    await store("readwrite", (s) => s.delete(id));
    clips.delete(id);
  }

  /* ---------- Traitement d’un enregistrement ---------- */
  /** Garde la parole : sans les silences du début et de la fin, ni le bruit du toucher. null si rien. */
  function speech(samples, rate) {
    const size = Math.round(rate / 100),
      levels = [];
    for (let i = 0; i + size <= samples.length; i += size) {
      let sum = 0;
      for (let j = i; j < i + size; j++) sum += samples[j] ** 2;
      levels.push(Math.sqrt(sum / size));
    }
    const limit = Math.max(0.006, 0.1 * Math.max(0, ...levels));
    /** @type {[number, number][]} */ const runs = [];
    levels.forEach((level, i) => {
      if (level < limit) return;
      const last = runs.at(-1);
      if (last && i - last[1] <= 8) last[1] = i;
      else runs.push([i, i]);
    });
    // Un bruit de moins de 70 ms est un choc sur le téléphone, pas un mot.
    const words = runs.filter(([a, b]) => b - a >= 6);
    if (!words.length) return null;
    const from = Math.max(0, words[0][0] - 5) * size,
      to = Math.min(levels.length, words.at(-1)[1] + 13) * size;
    const active = levels.filter((x) => x >= limit);
    const loudness = Math.sqrt(
      active.reduce((a, x) => a + x * x, 0) / active.length,
    );
    const cut = samples.slice(from, to);
    const peak = cut.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    // Même volume pour tous les clips, sans saturer.
    const gain = Math.min(0.16 / loudness, 0.95 / peak);
    const fade = Math.min(Math.round(rate * 0.01), cut.length >> 1);
    return Int16Array.from(cut, (x, i) => {
      const edge = Math.min(1, i / fade, (cut.length - 1 - i) / fade);
      return Math.round(x * gain * edge * 32767);
    });
  }
  /** Fichier ou enregistrement audio → clip prêt à jouer. */
  async function toClip(id, blob) {
    const bytes = await blob.arrayBuffer();
    let source;
    try {
      source = await context().decodeAudioData(bytes);
    } catch {
      throw Error("Ce son est illisible. Réessaie.");
    }
    if (source.duration > MAX_SECONDS + 1)
      throw Error(`Un seul mot à la fois, ${MAX_SECONDS} secondes au plus.`);
    const offline = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(source.duration * RATE)),
      RATE,
    );
    const node = offline.createBufferSource();
    node.buffer = source;
    node.connect(offline.destination);
    node.start();
    const mono = (await offline.startRendering()).getChannelData(0);
    const pcm = speech(mono, RATE);
    if (!pcm) throw Error("Je n’ai rien entendu. Rapproche le téléphone.");
    return { id, rate: RATE, pcm };
  }

  /* ---------- Lecture ---------- */
  /** @type {AudioContext} */ let audio;
  const context = () => (audio ??= new AudioContext());
  /** À appeler depuis un toucher : Safari n’autorise le son qu’à ce moment. */
  function unlock() {
    try {
      context()
        .resume()
        .catch(() => {});
      // Sans ce premier appel muet, la voix du téléphone ne pourrait pas suivre un clip.
      if (window.speechSynthesis) {
        const silent = new SpeechSynthesisUtterance(" ");
        silent.volume = 0;
        speechSynthesis.speak(silent);
      }
    } catch {
      /* Son indisponible. */
    }
  }
  /** Profil audio de Safari : « playback » s’entend même en mode silencieux, mais coupe la musique. */
  function route(type) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = type;
    } catch {
      /* Réglage refusé : le navigateur garde le sien. */
    }
  }
  let turn = 0;
  /** @type {AudioBufferSourceNode[]} */ let playing = [];
  function stop() {
    turn++;
    playing.forEach((n) => n.stop());
    playing = [];
    window.speechSynthesis?.cancel();
  }
  /** id → son décodé de la voix livrée */
  const decoded = new Map();
  function fromPack(id) {
    if (!decoded.has(id)) {
      const [start, size] = pack.index[id];
      decoded.set(
        id,
        context()
          .decodeAudioData(pack.bytes.slice(start, start + size))
          .catch(() => (decoded.delete(id), null)),
      );
    }
    return decoded.get(id);
  }
  function fromClip(clip) {
    const buffer = context().createBuffer(1, clip.pcm.length, clip.rate);
    buffer.copyToChannel(
      Float32Array.from(clip.pcm, (x) => x / 32768),
      0,
    );
    return buffer;
  }
  const sound = (id) =>
    clips.has(id)
      ? fromClip(clips.get(id))
      : inPack(id)
        ? fromPack(id)
        : undefined;
  function playSounds(list) {
    return new Promise((resolve) => {
      const ctx = context();
      let at = ctx.currentTime + 0.03;
      playing = list.map(({ buffer, pause }) => {
        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.connect(ctx.destination);
        node.start(at);
        at += buffer.duration + (pause ? 0.25 : 0);
        return node;
      });
      playing.at(-1).onended = resolve;
    });
  }
  function speak(text) {
    return new Promise((resolve) => {
      if (!window.speechSynthesis) return resolve(undefined);
      const message = new SpeechSynthesisUtterance(text);
      message.lang = "fr-FR";
      message.onend = message.onerror = resolve;
      // Safari oublie parfois de signaler la fin.
      setTimeout(resolve, 1500 + text.length * 120);
      speechSynthesis.speak(message);
    });
  }
  /** Dit une annonce. Chaque phrase est une liste de morceaux ; un mot sans enregistrement est lu par le téléphone. */
  async function say(...sentences) {
    stop();
    const mine = turn;
    // Attente seulement au tout premier lancement : Safari veut entendre la voix dès le toucher.
    if (!loaded) await ready;
    const parts = sentences.flatMap((pieces) =>
      pieces.map((p, i) => ({
        ...p,
        buffer: sound(p.id),
        pause: i === pieces.length - 1,
      })),
    );
    if (parts.some((p) => p.buffer instanceof Promise))
      for (const p of parts) p.buffer = await p.buffer;
    for (let i = 0; i < parts.length;) {
      if (mine !== turn) return;
      const end = parts.findIndex(
        (p, j) => j > i && !p.buffer !== !parts[i].buffer,
      );
      const run = parts.slice(i, end < 0 ? parts.length : end);
      await (run[0].buffer
        ? playSounds(run)
        : speak(run.map((p) => p.text + (p.pause ? "." : "")).join(" ")));
      i += run.length;
    }
  }
  /** Fait entendre un clip qui n’est pas encore gardé. */
  const preview = (clip) => (stop(), playSounds([{ buffer: fromClip(clip) }]));

  /* ---------- Sauvegarde ---------- */
  function exportJson() {
    return JSON.stringify({
      tempoVoice: 1,
      clips: [...clips.values()].map(({ id, rate, pcm }) => {
        const bytes = new Uint8Array(
          pcm.buffer,
          pcm.byteOffset,
          pcm.byteLength,
        );
        let text = "";
        for (let i = 0; i < bytes.length; i += 8192)
          text += String.fromCharCode(...bytes.subarray(i, i + 8192));
        return { id, rate, pcm: btoa(text) };
      }),
    });
  }
  /** Les clips déjà présents sur l’appareil sont prioritaires. Rend le nombre de clips ajoutés. */
  async function importJson(text) {
    const raw = JSON.parse(text);
    if (raw?.tempoVoice !== 1 || !Array.isArray(raw.clips))
      throw Error("Ce fichier n’est pas une sauvegarde de ta voix.");
    const list = raw.clips.slice(0, 500).map(({ id, rate, pcm }) => {
      if (
        typeof id !== "string" ||
        !/^(phrase|unit|number|move):.{1,100}$/.test(id) ||
        rate !== RATE ||
        typeof pcm !== "string"
      )
        throw Error("Un audio de la sauvegarde est invalide.");
      const bytes = Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0));
      if (
        !bytes.length ||
        bytes.length % 2 ||
        bytes.length > 2 * RATE * (MAX_SECONDS + 1)
      )
        throw Error("Un audio de la sauvegarde est invalide.");
      return { id, rate, pcm: new Int16Array(bytes.buffer) };
    });
    await ready;
    const added = list.filter((c) => !clips.has(c.id));
    await save(added);
    return added.length;
  }
  return {
    PHRASES,
    UNITS,
    MAX_SECONDS,
    ready,
    phrase,
    move,
    dose,
    clip: (id) => clips.get(id),
    inPack,
    ids: () => [...clips.keys()],
    save,
    remove,
    toClip,
    context,
    unlock,
    route,
    say,
    preview,
    stop,
    exportJson,
    importJson,
  };
})();
