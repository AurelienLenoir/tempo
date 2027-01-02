/* Annonces : la liste des mots, à écouter ou à remplacer par ses propres enregistrements. */
const Studio = (() => {
  const numbers = (moves) =>
    moves.flatMap((m) =>
      Voice.dose(m.dose)
        .map((p) => p.id)
        .filter((id) => id.startsWith("number:")),
    );
  const unique = (list) => [...new Set(list)];
  /** Ce que l’annonce peut dire. all : toute l’année et toute la bibliothèque. */
  function groups(all) {
    const next = Core.upcomingMoves();
    const moves = all
      ? Core.sessions()
          .filter((s) => !Core.isDone(s.week, s.a))
          .flatMap((s) => Core.workout(s.week, s.a).moves)
      : next;
    const kept = all ? Voice.ids() : [];
    const doses = moves.flatMap((m) => Voice.dose(m.dose));
    return [
      [
        "Annonces",
        [
          ...Object.keys(Voice.PHRASES),
          ...Object.keys(Voice.UNITS).filter(
            (id) => all || doses.some((p) => p.id === id),
          ),
        ],
      ],
      [
        "Exercices",
        unique([
          ...next.map((m) => "move:" + m.name),
          ...(all ? Training.names().map((n) => "move:" + n) : []),
        ]),
      ],
      [
        "Nombres",
        unique([
          ...numbers(moves),
          ...kept.filter((id) => id.startsWith("number:")),
        ]).sort((a, b) => a.slice(7) - b.slice(7)),
      ],
    ];
  }
  const textOf = (id) =>
    Voice.PHRASES[id] ||
    Voice.UNITS[id] ||
    (id.startsWith("move:") ? Names.of(id.slice(5)) : id.slice(7));
  const own = (id) => !!Voice.clip(id);
  const has = (id) => own(id) || Voice.inPack(id);
  const attempt = async (action) => {
    try {
      await action();
    } catch (e) {
      UI.toast(
        e instanceof SyntaxError ? "Ce fichier est illisible." : e.message,
      );
    }
  };
  const filePicker = (accept, run) => {
    const input = UI.input("file", undefined, { accept, hidden: true });
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) attempt(() => run(file));
      input.value = "";
    };
    return input;
  };

  /* ---------- Enregistrement, un mot par écran ---------- */
  function micError(e) {
    return e?.name === "NotAllowedError"
      ? "Le micro est refusé. Autorise-le pour Tempo dans les réglages du téléphone, puis réessaie."
      : "Le micro ne répond pas. Ferme complètement Tempo, rouvre-le, puis réessaie.";
  }
  /** queue : identifiants à dire, dans l’ordre. */
  function record(queue, onclose) {
    let index = 0,
      attemptId = 0,
      /** @type {MediaStream|null} */ stream = null,
      /** @type {MediaRecorder|null} */ recorder = null,
      timer;
    const progress = h("p", { class: "muted" }),
      word = h("p", { class: "voice-word" }),
      meter = UI.slashes(["on", "on", "on"]),
      status = h("p", { class: "muted", role: "status" });
    const picker = filePicker("audio/*", async (file) =>
      review(await Voice.toClip(queue[index], file)),
    );
    /** Abandonne la prise en cours : ce qu’elle contient est ignoré. */
    function cancel() {
      attemptId++;
      clearTimeout(timer);
      if (recorder?.state === "recording") recorder.stop();
      recorder = null;
      Voice.stop();
    }
    function release() {
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      Voice.route("playback");
    }
    function show(text, foot, listening = false) {
      progress.textContent =
        queue.length > 1 ? `${index + 1} sur ${queue.length}` : "";
      word.textContent = textOf(queue[index]);
      status.textContent = text;
      box.classList.toggle("listening", listening);
      s.setFoot(foot);
    }
    function idle(text = "Touche Enregistrer, puis dis ce mot.", failed) {
      cancel();
      show(text, [
        UI.button("Enregistrer", listen, "primary"),
        failed &&
          UI.button("Utiliser un fichier audio", () => picker.click(), "small"),
        queue.length > 1 && UI.button("Passer", next, "small"),
      ]);
    }
    async function listen() {
      cancel();
      Voice.unlock();
      const mine = attemptId;
      show("Ouverture du micro…", []);
      try {
        if (!stream?.getAudioTracks().some((t) => t.readyState === "live")) {
          Voice.route("play-and-record");
          const opened = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: false,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          // Fermé ou quitté pendant la demande d’autorisation : le micro ne reste pas ouvert.
          if (mine !== attemptId)
            return opened.getTracks().forEach((t) => t.stop());
          stream = opened;
        }
        /** @type {Blob[]} */ const chunks = [];
        const take = new MediaRecorder(stream);
        recorder = take;
        take.ondataavailable = (e) => chunks.push(e.data);
        take.onerror = () => mine === attemptId && idle(micError(), true);
        take.onstop = async () => {
          if (mine !== attemptId) return;
          clearTimeout(timer);
          show("Un instant…", []);
          try {
            const clip = await Voice.toClip(
              queue[index],
              new Blob(chunks, { type: take.mimeType }),
            );
            if (mine === attemptId) review(clip);
          } catch (e) {
            if (mine === attemptId) idle(e.message, true);
          }
        };
        take.start();
        timer = setTimeout(
          () => take.state === "recording" && take.stop(),
          Voice.MAX_SECONDS * 1000,
        );
        show(
          "Je t’écoute.",
          UI.button("J’ai fini", () => take.stop(), "primary"),
          true,
        );
      } catch (e) {
        if (mine !== attemptId) return;
        release();
        idle(micError(e), true);
      }
    }
    function review(clip) {
      cancel();
      Voice.preview(clip);
      show("Voilà ce que tu entendras.", [
        UI.button(
          "Garder",
          () =>
            attempt(async () => {
              await Voice.save([clip]);
              next();
              if (!Core.state.prefs.voice) {
                Core.setPrefs({ voice: true });
                UI.toast("La voix est activée pour tes séances.");
              }
            }),
          "primary",
        ),
        h(
          "div",
          { class: "two" },
          UI.button("Réécouter", () => Voice.preview(clip), "small"),
          UI.button("Refaire", listen, "small"),
        ),
      ]);
    }
    /** Mot déjà enregistré. */
    function existing() {
      const id = queue[index];
      Voice.preview(Voice.clip(id));
      show("Déjà enregistré avec ta voix.", [
        UI.button("Refaire", listen, "primary"),
        h(
          "div",
          { class: "two" },
          UI.button("Réécouter", () => Voice.preview(Voice.clip(id)), "small"),
          UI.button(
            "Supprimer",
            () =>
              attempt(async () => {
                await Voice.remove(id);
                s.close();
              }),
            "small danger-text",
          ),
        ),
      ]);
    }
    function next() {
      cancel();
      if (++index < queue.length) idle();
      else s.close();
    }
    const box = h(
      "div",
      { class: "voice-take" },
      progress,
      word,
      meter,
      status,
    );
    // Un appel ou un changement d’application coupe le micro : on repart proprement.
    const hidden = () => {
      if (!document.hidden) return;
      const busy = box.classList.contains("listening");
      if (busy) idle("Enregistrement interrompu. Recommence ce mot.");
      release();
    };
    document.addEventListener("visibilitychange", hidden);
    const s = UI.sheet({
      title: "Enregistrer",
      body: [box, picker],
      onclose: () => {
        document.removeEventListener("visibilitychange", hidden);
        cancel();
        release();
        onclose();
      },
    });
    if (queue.length === 1 && own(queue[0])) existing();
    else idle();
  }

  /* ---------- Liste ---------- */
  function open(onclose) {
    let all = false;
    Voice.route("playback");
    const list = h("div", { class: "stack" });
    const play = (action) => () => {
      Voice.unlock();
      action();
    };
    const row = (id) =>
      h(
        "div",
        { class: "row" },
        h(
          "button",
          {
            type: "button",
            class: "row-text voice-row",
            onclick: play(() => record([id], draw)),
          },
          h("b", {}, textOf(id)),
          h(
            "small",
            {},
            own(id)
              ? "Ton enregistrement"
              : has(id)
                ? "Voix de Tempo"
                : "Voix du téléphone",
          ),
        ),
        has(id)
          ? UI.iconButton(
              "play",
              "Écouter " + textOf(id),
              play(() => Voice.say([{ id, text: textOf(id) }])),
            )
          : UI.iconButton(
              "plus",
              "Enregistrer " + textOf(id),
              play(() => record([id], draw)),
            ),
      );
    function draw() {
      const shown = groups(all),
        missing = shown.flatMap(([, ids]) => ids).filter((id) => !has(id));
      list.replaceChildren(
        ...shown.map(([title, ids]) => {
          const left = ids.filter((id) => !has(id)).length;
          return h(
            "section",
            { class: "group" },
            h(
              "div",
              { class: "split" },
              h("h3", {}, title),
              h(
                "span",
                { class: "muted small" },
                `${left ? `${ids.length - left} sur ` : ""}${ids.length}`,
              ),
            ),
            h("div", { class: "card rows" }, ids.map(row)),
          );
        }),
      );
      s.setFoot(
        missing.length
          ? UI.button(
              missing.length > 1
                ? `Enregistrer les ${missing.length} mots restants`
                : "Enregistrer le dernier mot",
              play(() => record(missing, draw)),
              "primary",
            )
          : null,
      );
    }
    /** La même annonce qu’en séance, sur le premier exercice prévu. */
    function example() {
      const m = Core.upcomingMoves()[0];
      if (!m) return UI.toast("Aucune séance à venir.");
      Voice.say(
        [Voice.phrase("repos")],
        [Voice.phrase("ensuite")],
        [Voice.move(m.name)],
        Voice.dose(m.dose),
      );
    }
    const restore = filePicker("application/json,.json", async (file) => {
      const n = await Voice.importJson(await file.text());
      draw();
      UI.toast(
        n
          ? UI.plural(n, "audio restauré", "audios restaurés") + "."
          : "Rien à ajouter : tes audios sont déjà là.",
      );
    });
    const s = UI.sheet({
      title: "Annonces",
      kind: "tall",
      body: [
        h(
          "p",
          { class: "muted" },
          "Touche un mot pour le remplacer par ta propre voix, sur ce téléphone seulement. Pour entendre les annonces en séance, désactive le mode silencieux.",
        ),
        UI.segmented(
          "Mots affichés",
          [
            [false, "Prochaines séances"],
            [true, "Toute l’année"],
          ],
          all,
          (v) => ((all = v), draw()),
        ),
        list,
        restore,
        UI.group(
          "",
          UI.row(
            "Écouter une annonce",
            "Comme pendant la séance",
            play(example),
          ),
          UI.row(
            "Sauvegarder mes enregistrements",
            "À faire avant de changer de téléphone",
            () =>
              attempt(async () => {
                if (!Voice.ids().length)
                  throw Error("Aucun audio à sauvegarder.");
                UI.download(
                  Voice.exportJson(),
                  `tempo-voix-${Core.today()}.json`,
                  "application/json",
                );
              }),
          ),
          UI.row(
            "Restaurer mes enregistrements",
            "Depuis un fichier de sauvegarde",
            () => restore.click(),
          ),
        ),
        h(
          "p",
          { class: "muted small" },
          "Tes enregistrements restent sur ce téléphone. Ils ne font pas partie de la sauvegarde générale.",
        ),
      ],
      onclose: () => {
        Voice.stop();
        Voice.route("auto");
        onclose?.();
      },
    });
    draw();
    // Les audios peuvent encore se charger juste après l’ouverture de Tempo.
    Voice.ready.then(draw);
  }
  return { open };
})();
