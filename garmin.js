/* Synchronisation Garmin : lit les sorties depuis le relais personnel d’Aurélien.
   La clé Garmin reste dans le relais. Le code d’accès reste sur cet appareil :
   il n’entre ni dans la sauvegarde, ni dans une adresse. */
const Garmin = (() => {
  const KEY = "tempo.2027.garmin";
  const GUIDE =
    "https://github.com/AurelienLenoir/tempo/blob/main/garmin/README.md";
  const FIRST_DAYS = 90, // première synchronisation
    OVERLAP_DAYS = 7, // montre synchronisée en retard
    CHUNK_DAYS = 30, // le relais accepte 31 jours par demande
    PAUSE_MS = 15 * 60000;
  const ERRORS = {
    offline: "Relais injoignable. Vérifie Internet et l’adresse.",
    code: "Code refusé. Vérifie TEMPO_CODE dans Cloudflare.",
    setup: "Il manque GARMIN_KEY ou TEMPO_CODE dans Cloudflare.",
    garmin_key: "Clé Garmin refusée ou expirée. Remplace-la dans Cloudflare.",
    garmin_limit: "Garmin limite les demandes. Réessaie plus tard.",
    garmin_down: "Garmin ne répond pas. Réessaie plus tard.",
    storage: "Le stockage du téléphone est plein ou bloqué.",
    full: "Le calendrier est plein : 3 000 activités maximum.",
  };
  const UNKNOWN = "Réponse inattendue du relais. Vérifie son adresse.";
  /** url vide : pas encore relié. until : dernier jour synchronisé. */
  const empty = () => ({
    url: "",
    code: "",
    until: "",
    at: 0,
    error: "",
    ignored: [],
  });
  let state = empty(),
    running = null,
    lastTry = 0;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    for (const k of ["url", "code", "until", "error"])
      if (typeof raw[k] === "string") state[k] = raw[k];
    if (Number.isFinite(raw.at)) state.at = raw.at;
    if (Array.isArray(raw.ignored))
      state.ignored = raw.ignored.filter((x) => /^garmin_[0-9]{1,30}$/.test(x));
  } catch {
    /* Réglage illisible : il suffit de relier Garmin à nouveau. */
  }
  function save(patch) {
    state = { ...state, ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }
  const addDays = (day, n) => {
    const d = new Date(day + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  };
  const message = (code) => (code ? ERRORS[code] || UNKNOWN : "");

  /** Une sortie supprimée ou déjà présente ne doit pas revenir. */
  const ignore = (ids) =>
    save({ ignored: [...new Set([...state.ignored, ...ids])] });

  async function request({ url, code }, from, to) {
    let response;
    try {
      response = await fetch(`${url}/activities?from=${from}&to=${to}`, {
        headers: { Authorization: "Bearer " + code },
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        redirect: "error",
        signal: AbortSignal.timeout(60000),
      });
    } catch {
      throw Error("offline");
    }
    const body = await response.json().catch(() => null);
    if (!response.ok) throw Error(body?.error || "unknown");
    return body;
  }
  async function pull() {
    const link = { url: state.url, code: state.code },
      today = Core.today();
    const last = state.until && state.until < today ? state.until : today;
    let from = addDays(last, state.until ? -OVERLAP_DAYS : -FIRST_DAYS),
      added = 0,
      error = "";
    try {
      while (from <= today) {
        const end = addDays(from, CHUNK_DAYS - 1),
          to = end < today ? end : today;
        const body = await request(link, from, to);
        // Relié ailleurs ou déconnecté pendant la demande.
        if (link.url !== state.url || link.code !== state.code)
          return { added, error: "" };
        let result;
        try {
          result = Planning.syncGarmin(body, new Set(state.ignored));
        } catch (e) {
          throw Error(/3 000/.test(e.message) ? "full" : "unknown");
        }
        added += result.added;
        if (!result.saved || !ignore(result.twins) || !save({ until: to }))
          throw Error("storage");
        from = addDays(to, 1);
      }
    } catch (e) {
      error = e.message;
    }
    save(error ? { error } : { error, at: Date.now() });
    return { added, error };
  }
  /** Une seule synchronisation à la fois. */
  function sync() {
    if (!state.url) return Promise.resolve({ added: 0, error: "" });
    lastTry = Date.now();
    running ||= pull().finally(() => (running = null));
    return running;
  }
  const summary = (added) =>
    added
      ? UI.plural(added, "sortie Garmin ajoutée", "sorties Garmin ajoutées") +
        "."
      : "Rien de nouveau.";
  /** À l’ouverture. Une erreur s’affiche dans Planning, sans interrompre. */
  async function auto() {
    if (
      !state.url ||
      running ||
      document.hidden ||
      !navigator.onLine ||
      Date.now() - lastTry < PAUSE_MS
    )
      return;
    const before = state.error;
    const { added, error } = await sync();
    if (added || error !== before) App.refreshCalendar();
    if (added && !document.querySelector("dialog[open]"))
      UI.toast(summary(added));
  }
  function start() {
    document.addEventListener("visibilitychange", auto);
    window.addEventListener("online", auto);
    auto();
  }

  function lastSync() {
    if (!state.at) return "Pas encore synchronisé";
    const d = new Date(state.at);
    return (
      "Dernière fois le " +
      d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) +
      " à " +
      d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    );
  }
  const status = () =>
    !state.url
      ? "Sans fichier, à chaque ouverture"
      : message(state.error) || lastSync();

  /** Accepte une adresse collée avec ou sans https:// */
  function readUrl(text) {
    try {
      const url = new URL(/^\w+:\/\//.test(text) ? text : "https://" + text);
      const local = ["localhost", "127.0.0.1"].includes(url.hostname);
      return url.protocol === "https:" || local ? url.origin : "";
    } catch {
      return "";
    }
  }
  function newCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  /** @param {() => void} done */
  function open(done) {
    state.url ? openLinked(done) : openSetup(done);
  }
  function openSetup(done) {
    // Gardé dès l’affichage : il doit survivre à l’aller-retour vers Cloudflare.
    if (!state.code) save({ code: newCode() });
    const url = UI.input("url", "", {
      placeholder: "tempo-garmin.nom.workers.dev",
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false",
    });
    const code = UI.input("text", state.code, {
      autocomplete: "off",
      autocapitalize: "none",
      spellcheck: "false",
    });
    const copy = async () => {
      try {
        await navigator.clipboard.writeText(code.value.trim());
        UI.toast("Code copié.");
      } catch {
        code.select();
        UI.toast("Copie impossible. Sélectionne le code à la main.");
      }
    };
    const note = h("p", { class: "note", role: "status", hidden: true });
    const connect = async () => {
      const link = { url: readUrl(url.value.trim()), code: code.value.trim() };
      if (!link.url) return UI.toast("Vérifie l’adresse du relais.");
      if (!/^[\x21-\x7e]{32,200}$/.test(link.code))
        return UI.toast("Le code doit faire au moins 32 caractères.");
      button.disabled = true;
      note.hidden = false;
      note.textContent = "Connexion en cours…";
      try {
        // Un seul jour suffit pour vérifier l’adresse, le code et la clé.
        const day = Core.today(),
          body = await request(link, day, day);
        if (body?.garminTempo !== 1) throw Error("unknown");
      } catch (e) {
        note.textContent = message(e.message);
        button.disabled = false;
        return;
      }
      if (!save({ ...link, until: "", at: 0, error: "" })) {
        state = { ...state, url: "" };
        note.textContent = message("storage");
        button.disabled = false;
        return;
      }
      note.textContent = "Récupération de tes sorties…";
      const { added, error } = await sync();
      s.close();
      done();
      UI.toast(error ? message(error) : "Garmin relié. " + summary(added));
    };
    const button = UI.button("Relier Garmin", connect, "primary");
    const s = UI.sheet({
      title: "Synchroniser Garmin",
      body: [
        h(
          "p",
          {},
          "Tempo récupère tes nouvelles sorties à chaque ouverture, grâce à un relais qui garde ta clé Garmin. À installer une seule fois.",
        ),
        h(
          "a",
          { href: GUIDE, target: "_blank", rel: "noopener noreferrer" },
          "Suivre le guide d’installation",
        ),
        UI.field(
          "Code d’accès",
          code,
          "À coller dans Cloudflare sous le nom TEMPO_CODE. Ce n’est pas ta clé Garmin.",
        ),
        UI.button("Copier le code", copy, "small"),
        UI.field(
          "Adresse du relais",
          url,
          "Affichée à la fin de l’installation.",
        ),
        note,
      ],
      footer: button,
    });
  }
  function openLinked(done) {
    const note = h("p", { class: "note", role: "status" }, status());
    const button = UI.button(
      "Synchroniser maintenant",
      async () => {
        button.disabled = true;
        note.textContent = "Synchronisation en cours…";
        const { added, error } = await sync();
        button.disabled = false;
        note.textContent = error ? message(error) : summary(added);
        done();
      },
      "primary",
    );
    const s = UI.sheet({
      title: "Synchroniser Garmin",
      body: [
        note,
        h(
          "p",
          { class: "muted" },
          "Tes sorties arrivent à l’ouverture de Tempo, pour information : elles ne changent pas tes séances d’abdos. Une sortie que tu retires ne revient pas.",
        ),
        h(
          "a",
          { href: GUIDE, target: "_blank", rel: "noopener noreferrer" },
          "Changer la clé Garmin",
        ),
      ],
      footer: [
        button,
        UI.button(
          "Déconnecter",
          async () => {
            if (
              !(await UI.confirm(
                "Déconnecter Garmin ?",
                "Tes sorties déjà récupérées restent dans le planning.",
                "Déconnecter",
                true,
              ))
            )
              return;
            save({ ...empty(), ignored: state.ignored });
            s.close();
            done();
          },
          "danger-text",
        ),
      ],
    });
  }
  return { start, status, open, ignore };
})();
