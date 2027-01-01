/* Lecteur de séance plein écran. La progression est mémorisée à chaque étape. */
const Session = (() => {
  const SAVED = Core.KEY + ".resume";
  /** @type {any} */ let current = null;
  let player = null,
    lock = null,
    audio = null,
    ticker,
    paused = false,
    position = 0,
    seconds = 0,
    lastTick = 0;
  /** Séance en pause, si elle est encore valable. */
  function saved() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVED));
      if (
        d &&
        Number.isInteger(d.week) &&
        d.week >= 0 &&
        d.week < 52 &&
        [0, 1].includes(d.a) &&
        [1, 2, 3].includes(d.rounds) &&
        Array.isArray(d.moves) &&
        d.moves.length &&
        Number.isInteger(d.index) &&
        d.index >= 0 &&
        d.index < 2 * d.moves.length * d.rounds &&
        !Core.isDone(d.week, d.a)
      )
        return d;
    } catch {
      /* Aucune séance exploitable. */
    }
    return null;
  }
  function persist() {
    if (!current) return;
    try {
      localStorage.setItem(
        SAVED,
        JSON.stringify({ ...current, index: position, remaining: seconds }),
      );
    } catch {
      /* La séance continue, seule la reprise est perdue. */
    }
  }
  function forget() {
    try {
      localStorage.removeItem(SAVED);
    } catch {
      /* Stockage indisponible. */
    }
  }
  function say(text) {
    if (!Core.state.prefs.voice || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const message = new SpeechSynthesisUtterance(text);
    message.lang = "fr-FR";
    speechSynthesis.speak(message);
  }
  function beep(long = false) {
    if (!Core.state.prefs.signal || !audio) return;
    const tone = audio.createOscillator(),
      gain = audio.createGain();
    gain.gain.value = 0.07;
    tone.frequency.value = long ? 880 : 587;
    tone.connect(gain);
    gain.connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + (long ? 0.35 : 0.12));
  }
  /** À appeler depuis un toucher : Safari n’autorise le son qu’à ce moment. */
  function unlockAudio() {
    try {
      if (window.AudioContext) {
        audio ??= new AudioContext();
        audio.resume().catch(() => {});
      }
    } catch {
      /* Son indisponible. */
    }
  }
  async function keepAwake() {
    if (!navigator.wakeLock || !current || (lock && !lock.released)) return;
    try {
      lock = await navigator.wakeLock.request("screen");
      if (!current) await lock.release();
    } catch {
      /* Fonction facultative. */
    }
  }
  function stop() {
    clearInterval(ticker);
    window.speechSynthesis?.cancel();
    lock?.release().catch(() => {});
    lock = null;
    current = null;
    player?.close();
    player?.remove();
    player = null;
  }
  function leave() {
    persist();
    stop();
    App.refresh();
  }
  /** Échauffement, puis chaque exercice précédé d’un repos. */
  function buildSteps(d) {
    const auto = d.auto ?? Core.state.prefs.auto;
    const list = [
      {
        kind: "warmup",
        name: "Échauffement",
        tip: "Marche sur place, puis mobilise doucement les épaules et le bassin.",
        seconds: 120,
        dose: "",
        round: 1,
      },
    ];
    for (let round = 1; round <= d.rounds; round++)
      d.moves.forEach((m, j) => {
        if (j || round > 1)
          list.push({
            kind: "rest",
            name: "Repos",
            tip: "",
            seconds: j ? 30 : 60,
            dose: "",
            round,
            next: m,
          });
        const reps = parseInt(m.dose) || 5;
        list.push({
          ...m,
          kind: "move",
          round,
          seconds:
            m.seconds ||
            (auto ? Math.max(15, reps * (m.dose.includes("côté") ? 8 : 4)) : 0),
          timed: !!m.seconds,
        });
      });
    return list;
  }
  /** Note d’un exercice, gardée avec la séance en cours. */
  const rate = (d, name, onchange) =>
    UI.segmented(
      name + ", c’était comment ?",
      ["Facile", "Adapté", "Difficile"].map((x) => [x, x]),
      d.ratings?.[name],
      (v) => {
        d.ratings = { ...d.ratings, [name]: v };
        onchange?.();
      },
    );
  async function start(week, a, workout) {
    unlockAudio();
    if (
      saved() &&
      !(await UI.confirm(
        "Recommencer à zéro ?",
        "Une séance est déjà en pause. Elle sera remplacée par celle-ci.",
        "Remplacer",
      ))
    )
      return;
    run({
      week,
      a,
      moves: workout.moves,
      rounds: workout.rounds,
      auto: Core.state.prefs.auto,
      config: Core.config(week, a),
      ratings: {},
      light:
        Core.isLight(week) ||
        Core.config(week, a).easy ||
        !!workout.tired ||
        workout.rounds < Core.workout(week, a).rounds,
    });
  }
  function resume() {
    const d = saved();
    if (!d || Core.blocked()) return;
    unlockAudio();
    run(d);
  }
  function run(d) {
    current = d;
    const steps = buildSteps(d),
      works = steps.filter((s) => s.kind === "move").length;
    player = h("dialog", { class: "player", "aria-label": "Séance en cours" });
    player.addEventListener("cancel", (e) => {
      e.preventDefault();
      leave();
    });
    document.body.append(player);
    player.showModal();
    keepAwake();
    function setPaused(value) {
      paused = value;
      lastTick = Date.now();
      player.classList.toggle("is-paused", value);
      player.querySelector("tempo-demo")?.setPaused?.(value);
      if (value) window.speechSynthesis?.cancel();
      const b = player.querySelector("[data-pause]");
      if (b) {
        b.replaceChildren(
          UI.icon(value ? "play" : "pause"),
          ...(b.classList.contains("btn")
            ? [value ? "Reprendre" : "Pause"]
            : []),
        );
        b.setAttribute("aria-label", value ? "Reprendre" : "Pause");
      }
      persist();
    }
    run.setPaused = setPaused;
    function step(i, left = null) {
      clearInterval(ticker);
      if (i >= steps.length) {
        const finished = current;
        stop();
        App.finish(finished.week, finished.a, finished);
        return;
      }
      const s = steps[i],
        after = steps.slice(i + 1).find((x) => x.kind === "move");
      position = i;
      seconds = left ?? s.seconds;
      paused = false;
      lastTick = Date.now();
      persist();
      const shown = s.kind === "rest" ? s.next : s;
      const passed = steps.slice(0, i).filter((x) => x.kind === "move").length;
      const clock = h("div", { class: "clock" }),
        bar = h("i");
      const sound = UI.iconButton(
        Core.state.prefs.signal || Core.state.prefs.voice ? "sound" : "mute",
        "Son",
        () => {
          const on = !(Core.state.prefs.signal || Core.state.prefs.voice);
          Core.setPrefs({ signal: on, voice: on });
          if (!on) window.speechSynthesis?.cancel();
          sound.replaceChildren(UI.icon(on ? "sound" : "mute"));
          sound.setAttribute("aria-pressed", String(on));
        },
      );
      const pauseProps = {
        "data-pause": true,
        onclick: () => setPaused(!paused),
      };
      // Une seule question par exercice, pendant le repos qui suit sa dernière série.
      const rated =
        s.kind === "rest" && steps[i - 1].round === d.rounds && steps[i - 1];
      const main =
        s.kind !== "move"
          ? UI.button(
              s.kind === "rest" ? "Passer le repos" : "Je suis prêt",
              () => step(i + 1),
              "primary",
            )
          : s.seconds
            ? UI.button(
                [UI.icon("pause"), "Pause"],
                pauseProps.onclick,
                "primary",
                { "data-pause": true },
              )
            : UI.button(
                [UI.icon("check"), "Fait"],
                () => step(i + 1),
                "primary",
              );
      const side =
        s.kind !== "move"
          ? h(
              "button",
              {
                type: "button",
                class: "icon-btn",
                "aria-label": "Pause",
                ...pauseProps,
              },
              UI.icon("pause"),
            )
          : s.seconds
            ? UI.iconButton("skip", "Exercice suivant", () => step(i + 1))
            : "";
      player.className = "player is-" + s.kind;
      player.replaceChildren(
        h(
          "header",
          {},
          UI.iconButton("close", "Quitter, la séance reste en pause", leave),
          h(
            "span",
            {},
            s.kind === "warmup"
              ? UI.plural(d.rounds, "tour")
              : `Tour ${s.round} sur ${d.rounds}`,
          ),
          sound,
        ),
        h(
          "div",
          {
            class: "beats",
            role: "img",
            "aria-label": `${passed} exercices faits sur ${works}`,
          },
          Array.from({ length: works }, (_, n) =>
            h("i", {
              class:
                n < passed
                  ? "on"
                  : n === passed && s.kind === "move"
                    ? "now"
                    : "",
            }),
          ),
        ),
        h(
          "div",
          { class: "stage" },
          Training.animated(shown.name)
            ? h("tempo-demo", { move: shown.name })
            : s.kind === "warmup"
              ? UI.slashes(["on", "on", "on"])
              : Training.steps(shown.name).length > 0 &&
                h(
                  "ol",
                  { class: "steps" },
                  Training.steps(shown.name).map((x) => h("li", {}, x.trim())),
                ),
        ),
        h(
          "div",
          { class: "cue" },
          h("h2", {}, s.kind === "rest" ? "Repos" : s.name),
          s.kind === "rest"
            ? h(
                "p",
                {},
                "Ensuite : ",
                h("b", {}, s.next.name),
                ", " + s.next.dose,
              )
            : h(
                "p",
                {},
                Training.animated(s.name) || s.kind === "warmup" ? s.tip : "",
              ),
        ),
        clock,
        h("div", { class: "timebar" + (s.seconds ? "" : " empty") }, bar),
        rated
          ? h(
              "div",
              { class: "rate" },
              h("p", {}, h("b", {}, rated.name), ", c’était comment ?"),
              rate(current, rated.name, persist),
            )
          : h(
              "p",
              { class: "upcoming" },
              s.kind === "rest"
                ? ""
                : after
                  ? "Ensuite : " + after.name
                  : "Dernier exercice",
            ),
        h(
          "footer",
          {},
          i ? UI.iconButton("back", "Étape précédente", () => step(i - 1)) : "",
          main,
          side,
        ),
      );
      const paint = () => {
        const n = Math.max(0, Math.ceil(seconds));
        const time = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
        if (s.seconds && !(s.kind === "move" && !s.timed))
          clock.replaceChildren(h("b", {}, time));
        else {
          const [, count, unit] = s.dose.match(/^(\d+)\s*(.*)$/) || [
            0,
            s.dose,
            "",
          ];
          clock.replaceChildren(
            h("b", {}, count),
            h("span", {}, unit + (s.seconds ? " · " + time : "")),
          );
        }
      };
      paint();
      bar.style.transform = `scaleX(${s.seconds ? seconds / s.seconds : 0})`;
      say(
        s.kind === "rest"
          ? "Repos. Ensuite, " + s.next.name
          : s.name + ". " + (s.dose || ""),
      );
      if (s.seconds)
        ticker = setInterval(() => {
          if (paused || !current) return;
          const now = Date.now(),
            before = Math.ceil(seconds);
          seconds -= (now - lastTick) / 1000;
          lastTick = now;
          bar.style.transform = `scaleX(${Math.max(0, seconds / s.seconds)})`;
          if (seconds <= 0) {
            beep(true);
            return step(i + 1);
          }
          const n = Math.ceil(seconds);
          if (n === before) return;
          paint();
          persist();
          if (n <= 3) beep();
          if (
            s.kind === "move" &&
            s.seconds >= 20 &&
            n === Math.floor(s.seconds / 2)
          )
            say("À mi-parcours");
        }, 150);
    }
    step(d.index ?? 0, d.remaining ?? null);
  }
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    if (document.hidden) {
      if (!paused) run.setPaused(true);
    } else keepAwake();
  });
  return { start, resume, rate, saved, forget };
})();
