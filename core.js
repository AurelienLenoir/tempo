/* Données et règles du programme. Aucun affichage ici.
   Les clés localStorage et le format JSON exporté sont ceux des versions 8 à 13. */
const Core = (() => {
  const KEY = "tempo.2027";
  const PHASES = ["Les bases", "Endurance", "Contrôle", "Consolidation"];
  const TITLES = ["Gainage et contrôle", "Stabilité latérale"];
  const FEELINGS = ["Trop facile", "Adaptée", "Difficile", "Trop difficile"];
  const FEELING_SHIFT = [1, 0, -1, -2];
  // Troisième valeur : 1 maintien, 2 répétitions, 3 ballon, 4 roue. Sans valeur : par côté.
  const ROUTINES = [
    [
      [
        "Dead bug",
        "Sur le dos, hanches et genoux à 90°. Expire en abaissant un talon et le bras opposé. Alterne sans creuser le dos.",
      ],
      [
        "Planche",
        "Coudes sous les épaules, serre les fessiers, garde le corps aligné et respire. Pose les genoux si besoin.",
        1,
      ],
      [
        "Enroulement inversé",
        "Sur le dos, genoux fléchis, expire et décolle légèrement le bassin sans élan. Redescends doucement.",
        2,
      ],
      [
        "Pont fessier",
        "Sur le dos, pieds au sol, monte le bassin en serrant les fessiers sans cambrer.",
        2,
      ],
    ],
    [
      [
        "Bird dog",
        "À quatre pattes, tends une jambe et le bras opposé en gardant le bassin horizontal. Alterne.",
      ],
      [
        "Planche côté gauche",
        "Sur l’avant-bras gauche, coude sous l’épaule, soulève le bassin. Garde les genoux pliés au début.",
        1,
      ],
      [
        "Planche côté droit",
        "Sur l’avant-bras droit, coude sous l’épaule, soulève le bassin. Garde les genoux pliés au début.",
        1,
      ],
      [
        "Touches d’épaules",
        "En planche haute, pieds écartés ou genoux au sol, touche lentement l’épaule opposée. Alterne sans tourner le bassin.",
      ],
      [
        "Marche sur le dos",
        "Sur le dos, pieds au sol, monte un genou à 90° puis repose le pied en expirant. Alterne sans bouger le bassin.",
      ],
    ],
  ];
  const STRENGTHS = { light: "légère", medium: "moyenne", strong: "forte" };
  const DEFAULTS = {
    age: "",
    height: "",
    weight: "",
    run: "",
    bike: "",
    level: "regular",
    fatigue: false,
    pain: false,
    band: false,
    ball: false,
    wheel: false,
    mastered: false,
    dumbbell: false,
    bands: "",
    selected: "light",
  };
  const NUMERIC = {
    age: [1, 120, true],
    height: [50, 260],
    weight: [10, 500],
    run: [0, 500],
    bike: [0, 40, true],
  };
  const iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const today = () => iso(new Date());
  const weekDay = (week, i) => iso(new Date(2027, 0, 4 + week * 7 + i, 12));
  const weekOf = (d) =>
    Math.max(
      0,
      Math.min(
        51,
        Math.floor(
          (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) -
            Date.UTC(2027, 0, 4)) /
            604800000,
        ),
      ),
    );
  const sessionId = (week, a) => week + "-" + a;
  /** Type de séance (0 ou 1). La troisième de la semaine alterne. */
  const routine = (week, a) => (a === 2 ? week % 2 : a);
  const title = (week, a) => TITLES[routine(week, a)];

  const state = {
    log: {},
    plans: {},
    measures: {},
    profile: null,
    prefs: { voice: false, signal: true, auto: false },
    warning: "",
  };
  function validLog(o) {
    return (
      o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.entries(o).every(
        ([k, v]) =>
          /^(?:[0-9]|[1-4][0-9]|5[01])-[012]$/.test(k) &&
          typeof v === "string" &&
          /^2027-\d\d-\d\d$/.test(v) &&
          iso(new Date(v + "T12:00")) === v,
      )
    );
  }
  function parseBands(raw) {
    if (typeof raw !== "string" || raw.length > 150) throw Error();
    if (!raw.trim()) return [];
    const items = raw
      .trim()
      .split(/[ ;]+/)
      .map((x) => x.replace(",", "."));
    if (items.some((x) => !/^\d{1,3}(?:\.\d{1,2})?$/.test(x) || Number(x) <= 0))
      throw Error();
    return [...new Set(items.map(Number))].sort((a, b) => a - b);
  }
  function checkStrength(x) {
    if (
      typeof x !== "string" ||
      (!Object.hasOwn(STRENGTHS, x) &&
        (!/^\d{1,3}(?:\.\d{1,2})?$/.test(x) || +x <= 0))
    )
      throw Error();
    return x;
  }
  const bandName = (x) =>
    STRENGTHS[x] || Number(x).toLocaleString("fr-FR") + " kg";
  function cleanProfile(data) {
    const result = { ...DEFAULTS };
    for (const k in DEFAULTS) {
      const v = data[k] === undefined ? DEFAULTS[k] : data[k];
      if (k === "bands") parseBands(v);
      else if (k === "selected") checkStrength(v);
      else if (k in NUMERIC) {
        const [min, max, whole] = NUMERIC[k];
        if (
          typeof v !== "string" ||
          (v !== "" &&
            (!/^\d+(?:\.\d+)?$/.test(v) ||
              +v < min ||
              +v > max ||
              (whole && !Number.isInteger(+v))))
        )
          throw Error();
      } else if (
        k === "level"
          ? !["new", "regular", "trained"].includes(v)
          : typeof v !== "boolean"
      )
        throw Error();
      result[k] = v;
    }
    return result;
  }
  function checkMeasures(input = {}) {
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw Error();
    const result = {};
    for (const [m, row] of Object.entries(input)) {
      if (!/^(?:[0-9]|1[01])$/.test(m) || !row || typeof row !== "object")
        throw Error();
      const values = {};
      for (const name of ["kg", "cm"]) {
        const x = row[name];
        if (x === undefined) continue;
        if (
          !Number.isFinite(x) ||
          x <= 0 ||
          x > 500 ||
          !Number.isInteger(x * 10)
        )
          throw Error();
        values[name] = x;
      }
      if (!Object.keys(values).length) throw Error();
      result[m] = values;
    }
    return result;
  }
  function checkWorkout(raw) {
    if (!raw) return null;
    if (
      ![1, 2, 3].includes(raw.rounds) ||
      !Array.isArray(raw.moves) ||
      !raw.moves.length ||
      raw.moves.length > 40
    )
      throw Error();
    const moves = raw.moves.map(({ name, dose, tip, seconds }) => {
      if (
        [name, dose, tip].some(
          (x) => typeof x !== "string" || x.length > 1600,
        ) ||
        !Number.isInteger(seconds) ||
        seconds < 0 ||
        seconds > 600
      )
        throw Error();
      return { name, dose, tip, seconds };
    });
    return { rounds: raw.rounds, moves };
  }
  function checkPlans(data, entries) {
    const out = {};
    for (const k of Object.keys(entries)) {
      const v = data?.[k] ?? settings(...k.split("-").map(Number), DEFAULTS);
      const shift = v.shift ?? 0,
        rating = v.rating ?? null;
      if (
        !["new", "regular", "trained"].includes(v.level) ||
        ["easy", "band", "ball"].some((x) => typeof v[x] !== "boolean") ||
        ![-2, -1, 0, 1, 2].includes(shift) ||
        ![null, 0, 1, 2, 3].includes(rating) ||
        (v.wheel !== undefined && typeof v.wheel !== "boolean")
      )
        throw Error();
      out[k] = {
        workout: checkWorkout(v.workout),
        shift,
        rating,
        wheel: v.wheel ?? false,
        selected: checkStrength(v.selected ?? "light"),
        level: v.level,
        easy: v.easy,
        band: v.band,
        ball: v.ball,
      };
    }
    return out;
  }
  const profile = () => state.profile || DEFAULTS;

  /* ---------- Règles du programme ---------- */
  const scheduled = (week, a) =>
    Planning.date(sessionId(week, a), weekDay(week, Planning.dayOf(week, a)));
  const isDone = (week, a) => !!state.log[sessionId(week, a)];
  /** Séances d’une semaine : celles déjà faites, complétées par celles prévues. */
  function slots(week) {
    const count = Planning.days(week).length,
      done = [0, 1, 2].filter((a) => isDone(week, a));
    // Une seule séance par semaine : les deux types alternent.
    const open = (count === 1 ? [week % 2] : [0, 1, 2].slice(0, count)).filter(
      (a) => !done.includes(a),
    );
    return [...done, ...open.slice(0, Math.max(0, count - done.length))].sort();
  }
  const weekDone = (week) => slots(week).every((a) => isDone(week, a));
  /** Toutes les séances de l’année. */
  const sessions = () =>
    Array.from({ length: 52 }, (_, week) =>
      slots(week).map((a) => ({ week, a })),
    ).flat();
  function advice(week, a) {
    const now = Planning.advice(today());
    return now.easy ? now : Planning.advice(scheduled(week, a));
  }
  /** Cumul borné des ressentis, du plus ancien au plus récent. */
  function feedback() {
    let value = 0;
    for (const k of Object.keys(state.log).sort((a, b) =>
      state.log[a].localeCompare(state.log[b]),
    )) {
      const rating = state.plans[k]?.rating;
      if (Number.isInteger(rating))
        value = Math.max(-2, Math.min(2, value + FEELING_SHIFT[rating]));
    }
    return value;
  }
  function settings(week, a, d = profile()) {
    return {
      shift: feedback(),
      level: d.level,
      easy:
        advice(week, a).easy ||
        d.fatigue ||
        +d.run >= 40 ||
        +d.bike >= 4 ||
        (+d.run >= 25 && +d.bike >= 2),
      band: d.band,
      ball: d.ball,
      wheel: d.wheel && d.mastered,
      selected: d.selected,
    };
  }
  const config = (week, a) =>
    state.plans[sessionId(week, a)] || settings(week, a);
  const isLight = (week) => (week % 13) % 4 === 3 || week % 13 === 12;
  function dose(week, c) {
    const p = Math.floor(week / 13),
      light = isLight(week),
      t = Math.floor((week % 13) / 4);
    const offset = { new: -2, regular: 0, trained: 1 }[c.level];
    const rounds = light ? (p ? 2 : 1) : p ? 3 : 2;
    const shift = Math.min(light || c.easy ? 0 : 2, c.shift ?? 0);
    return {
      p,
      light,
      shift,
      rounds: Math.max(
        1,
        rounds - Number(c.easy) - Number(c.level === "new" && week < 4),
      ),
      reps: Math.max(
        3,
        (light ? 5 : 5 + p + t) + offset + shift - Number(c.easy),
      ),
      hold: Math.max(
        10,
        (light ? 15 : 15 + p * 5 + t * 5) +
          offset * 3 +
          shift * 3 -
          (c.easy ? 5 : 0),
      ),
    };
  }
  /** Séance prévue (ou enregistrée) : tours et exercices. */
  function workout(week, a) {
    const c = config(week, a);
    if (c.workout) return c.workout;
    const { reps, hold, p, light, shift, rounds } = dose(week, c);
    const r = routine(week, a),
      list = ROUTINES[r].slice();
    const wheel =
      c.wheel && c.level !== "new" && !light && !c.easy && shift >= 0;
    const band =
      light || c.easy || shift < 0 || c.level === "new" ? "light" : c.selected;
    if (!r && wheel)
      list[2] = [
        "Roue à genoux",
        "À genoux sur un tapis, roue sous les épaules, serre les fessiers. Avance très peu, puis reviens sans creuser le dos. Si tu perds le contrôle, remplace par un reverse crunch. Arrête en cas de douleur.",
        4,
      ];
    if (!r && c.band)
      list[3] = [
        "Pont avec mini-bande",
        "Résistance " +
          bandName(band) +
          ". Si elle est indisponible ou trop dure, fais le pont sans bande. Place la boucle au-dessus des genoux. Pieds au sol, maintiens les genoux alignés avec les pieds et lève le bassin sans cambrer.",
        2,
      ];
    if (r && c.ball)
      list[4] = [
        "Abdos sur ballon",
        "Assis sur un ballon de gym stable, pieds bien à plat et écartés, incline légèrement le buste en arrière. Respire trois fois puis redresse-toi. Reste près d’un appui stable.",
        3,
      ];
    if (c.level === "new") {
      if (!r)
        list[1] = [
          "Planche sur les genoux",
          "Sur les avant-bras et les genoux, aligne les épaules, les hanches et les genoux. Respire.",
          1,
        ];
      else
        list[3] = [
          "Touches à quatre pattes",
          "À quatre pattes, touche lentement l’épaule opposée sans pivoter le bassin. Alterne.",
        ];
    }
    const moves = list.map(([name, tip, type]) => ({
      name,
      tip:
        tip +
        (!type && p >= 2 && !light
          ? " Marque une pause de deux secondes à chaque répétition."
          : ""),
      seconds: type === 1 ? hold : 0,
      dose:
        type === 1
          ? hold + " s"
          : type === 4
            ? Math.min(5, Math.max(3, reps - 2)) + " répétitions"
            : type === 3
              ? Math.min(6, reps) + " répétitions"
              : type === 2
                ? reps + 3 + " répétitions"
                : reps + " par côté",
    }));
    // Une séance déjà faite garde les exercices de l’époque.
    return { rounds, moves: isDone(week, a) ? moves : moves.map(Tiers.apply) };
  }
  /** Exercices des deux prochaines séances différentes, avec leur dose. */
  function upcomingMoves() {
    const open = sessions().filter(
      (s) => s.week >= weekOf(new Date()) && !isDone(s.week, s.a),
    );
    return [0, 1].flatMap((type) => {
      const next = open.find((s) => routine(s.week, s.a) === type);
      return next ? workout(next.week, next.a).moves : [];
    });
  }
  const programMoves = () => upcomingMoves().map((m) => m.name);
  /** Motif de pause du programme, ou chaîne vide. */
  function blocked() {
    if (state.profile?.pain) return "pain";
    return +profile().age > 0 && +profile().age < 18 ? "age" : "";
  }
  /** Première séance non faite, de cette semaine ou à venir. */
  function nextSession() {
    const now = today(),
      current = weekOf(new Date());
    return sessions()
      .filter(
        (s) =>
          !isDone(s.week, s.a) &&
          (s.week === current || scheduled(s.week, s.a) >= now),
      )
      .sort((x, y) =>
        scheduled(x.week, x.a).localeCompare(scheduled(y.week, y.a)),
      )[0];
  }

  /* ---------- Enregistrement ---------- */
  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      UI.toast(
        "Enregistrement impossible. Le stockage du téléphone est plein ou bloqué.",
      );
      return false;
    }
  }
  const saveLog = () =>
    write(KEY, state.log) && write(KEY + ".plans", state.plans);
  function complete(week, a, date, rating, done) {
    const key = sessionId(week, a),
      c = config(week, a);
    state.plans[key] = {
      ...(done?.config || c),
      // Sans séance guidée, on fige ce qui était prévu : les paliers changeront.
      workout: done
        ? checkWorkout(done)
        : c.workout ||
          (isDone(week, a) ? null : checkWorkout(workout(week, a))),
      rating,
    };
    state.log[key] = date;
    return saveLog();
  }
  function uncomplete(week, a) {
    delete state.plans[sessionId(week, a)];
    delete state.log[sessionId(week, a)];
    return saveLog();
  }
  function setProfile(patch) {
    const next = cleanProfile({ ...profile(), ...patch });
    if (!write(KEY + ".profile", next)) return false;
    state.profile = next;
    return true;
  }
  function setPrefs(patch) {
    state.prefs = { ...state.prefs, ...patch };
    write(KEY + ".prefs", state.prefs);
  }
  function exportJson() {
    return JSON.stringify({
      tempo2027: state.log,
      plans: state.plans,
      training: Training.exportData(),
      tiers: Tiers.exportData(),
      progress: Progress.exportData(),
      planning: Planning.exportData(),
      measures: state.measures,
      profile: state.profile,
    });
  }
  /** Fusion : les données déjà présentes sur l’appareil sont prioritaires. */
  function importJson(text) {
    const file = JSON.parse(text),
      data = file.tempo2027;
    if (!validLog(data)) throw Error();
    const restored = file.profile ? cleanProfile(file.profile) : null;
    const plans = checkPlans(file.plans, data),
      months = checkMeasures(file.measures);
    for (const [m, row] of Object.entries(state.measures))
      months[m] = { ...months[m], ...row };
    if (file.tiers) Tiers.validate(file.tiers);
    if (file.training) Training.importData(file.training);
    if (file.tiers) Tiers.importData(file.tiers);
    if (file.progress) Progress.importData(file.progress);
    if (file.planning) Planning.importData(file.planning);
    if (!write(KEY + ".months", months)) return false;
    state.measures = months;
    if (restored && !state.profile) setProfile(restored);
    state.plans = { ...plans, ...state.plans };
    state.log = { ...data, ...state.log };
    return saveLog();
  }
  function load(key, apply) {
    let raw = null;
    try {
      raw = localStorage.getItem(key);
      if (raw) apply(JSON.parse(raw));
    } catch {
      state.warning =
        "Une partie de tes données n’a pas pu être lue. Restaure une sauvegarde depuis Profil.";
      // Copie de secours : un prochain enregistrement ne doit rien effacer.
      try {
        if (raw) localStorage.setItem(key + ".secours", raw);
      } catch {
        /* Stockage indisponible. */
      }
    }
  }
  load(KEY, (x) => {
    if (!validLog(x)) throw Error();
    state.log = x;
  });
  load(KEY + ".months", (x) => (state.measures = checkMeasures(x)));
  load(KEY + ".profile", (x) => (state.profile = cleanProfile(x)));
  load(KEY + ".plans", (x) => (state.plans = checkPlans(x, state.log)));
  load(KEY + ".prefs", (x) => {
    for (const k of Object.keys(state.prefs))
      if (typeof x?.[k] === "boolean") state.prefs[k] = x[k];
  });
  return {
    state,
    KEY,
    PHASES,
    title,
    FEELINGS,
    STRENGTHS,
    today,
    weekOf,
    weekDay,
    sessionId,
    scheduled,
    isDone,
    slots,
    weekDone,
    sessions,
    isLight,
    advice,
    config,
    workout,
    blocked,
    nextSession,
    upcomingMoves,
    programMoves,
    profile,
    parseBands,
    bandName,
    complete,
    uncomplete,
    setProfile,
    setPrefs,
    exportJson,
    importJson,
  };
})();
