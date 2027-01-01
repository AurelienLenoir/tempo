/**
 * Exercices, adaptation du jour et performances. Seul global déclaré : const Training.
 * Utilise h, UI (ui.js) et Core (core.js) à l’exécution.
 * @typedef {{name:string,tip:string,seconds:number,dose:string}} TrainingMove
 * @typedef {{name:string,tip:string,group:string,gear:string,level:string,steps:string[]}} TrainingExercise
 * @typedef {{id:string,label:string,kind:string,kgMin:number|null,kgMax:number|null,color:string}} TrainingResistance
 * @typedef {{name:string,actual:number,unit:string,resistance:string,feeling:string}} TrainingEntry
 * @typedef {{id:string,date:string,entries:TrainingEntry[]}} TrainingSession
 * @typedef {{version:number,resistances:TrainingResistance[],sessions:TrainingSession[]}} TrainingData
 */
const Training = (() => {
  const storageKey = "tempo.2027.training.v10";
  const initial = new Set([
    "Dead bug",
    "Planche",
    "Enroulement inversé",
    "Pont fessier",
    "Bird dog",
    "Planche côté gauche",
    "Planche côté droit",
    "Touches d’épaules",
    "Marche sur le dos",
    "Roue à genoux",
    "Pont avec mini-bande",
    "Abdos sur ballon",
    "Planche sur les genoux",
    "Touches à quatre pattes",
  ]);
  /** @type {TrainingExercise[]} */
  const library = [];
  /** @param {string} name @param {string} group @param {string} gear @param {string} level @param {string} tip */
  function add(name, group, gear, level, tip) {
    library.push({ name, group, gear, level, tip, steps: tip.split(" / ") });
  }
  add(
    "Dead bug",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Allonge-toi, genoux fléchis et bras vers le plafond. / Abaisse lentement un talon et le bras opposé, sans creuser le dos. / Reviens, expire et alterne dans une petite amplitude.",
  );
  add(
    "Planche",
    "Gainage",
    "Aucun",
    "Intermédiaire",
    "Place les avant-bras au sol, coudes sous les épaules. / Aligne le corps sans bloquer la respiration. / Pose les genoux avant de perdre le contrôle.",
  );
  add(
    "Enroulement inversé",
    "Contrôle",
    "Aucun",
    "Intermédiaire",
    "Allonge-toi, genoux fléchis. / Expire et décolle très légèrement le bassin, sans élan. / Repose doucement, sans tirer sur la nuque.",
  );
  add(
    "Pont fessier",
    "Hanches",
    "Aucun",
    "Accessible",
    "Allonge-toi, pieds au sol et genoux fléchis. / Serre doucement les fessiers et lève le bassin sans cambrer. / Redescends lentement.",
  );
  add(
    "Bird dog",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Place-toi à quatre pattes, dos confortable. / Allonge un bras et la jambe opposée sans tourner le bassin. / Reviens puis alterne, avec une petite amplitude.",
  );
  add(
    "Planche côté gauche",
    "Gainage",
    "Aucun",
    "Intermédiaire",
    "Sur le côté gauche, coude sous l’épaule, genoux pliés. / Soulève le bassin si la position reste confortable. / Respire puis repose-toi avant de perdre l’alignement.",
  );
  add(
    "Planche côté droit",
    "Gainage",
    "Aucun",
    "Intermédiaire",
    "Sur le côté droit, coude sous l’épaule, genoux pliés. / Soulève le bassin si la position reste confortable. / Respire puis repose-toi avant de perdre l’alignement.",
  );
  add(
    "Touches d’épaules",
    "Contrôle",
    "Aucun",
    "Intermédiaire",
    "En appui sur les mains, écarte les pieds ou pose les genoux. / Touche lentement l’épaule opposée sans tourner le bassin. / Repose la main et alterne.",
  );
  add(
    "Marche sur le dos",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Sur le dos, pose les deux pieds au sol. / Soulève un pied sans bouger le bassin. / Repose-le en expirant puis alterne.",
  );
  add(
    "Roue à genoux",
    "Gainage",
    "Roue",
    "Confirmé",
    "Réservé au geste déjà maîtrisé, à genoux sur un tapis. / Avance très peu sans creuser le dos puis reviens. / Remplace par un exercice au sol si le contrôle se perd ; arrête en cas de douleur.",
  );
  add(
    "Pont avec mini-bande",
    "Hanches",
    "Bande",
    "Accessible",
    "Place une mini-bande intacte au-dessus des genoux, pieds au sol. / Lève le bassin sans cambrer ni laisser les genoux rentrer. / Redescends lentement ; retire la bande si le geste se dégrade.",
  );
  add(
    "Abdos sur ballon",
    "Contrôle",
    "Ballon",
    "Intermédiaire",
    "Assieds-toi sur un ballon stable, pieds écartés au sol, près d’un appui. / Incline très légèrement le buste en arrière et respire. / Redresse-toi sans élan ; préfère le sol en cas d’instabilité.",
  );
  add(
    "Planche sur les genoux",
    "Gainage",
    "Aucun",
    "Accessible",
    "Pose les avant-bras et les genoux sur un tapis. / Aligne épaules, hanches et genoux sans cambrer. / Respire et repose-toi dès que le maintien devient difficile.",
  );
  add(
    "Touches à quatre pattes",
    "Contrôle",
    "Aucun",
    "Accessible",
    "À quatre pattes, répartis confortablement les appuis. / Touche doucement l’épaule opposée sans pivoter. / Repose la main puis alterne.",
  );
  add(
    "Respiration allongée",
    "Mobilité",
    "Aucun",
    "Accessible",
    "Allonge-toi, genoux fléchis, mains sur les côtes. / Inspire doucement sans forcer. / Expire lentement, épaules relâchées, sans retenir l’air.",
  );
  add(
    "Bascule du bassin",
    "Mobilité",
    "Aucun",
    "Accessible",
    "Allonge-toi, pieds au sol. / Fais une petite bascule du bassin sans pousser dans la douleur. / Reviens au milieu en respirant.",
  );
  add(
    "Glissé du talon",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Sur le dos, genoux fléchis, pieds au sol. / Glisse un talon vers l’avant sans creuser le dos. / Ramène-le puis change de côté.",
  );
  add(
    "Ouverture du genou",
    "Hanches",
    "Aucun",
    "Accessible",
    "Sur le dos, genoux fléchis, pieds au sol. / Ouvre légèrement un genou sans tourner le bassin. / Reviens puis alterne lentement.",
  );
  add(
    "Pression mains-cuisses",
    "Gainage",
    "Aucun",
    "Accessible",
    "Sur le dos, lève un genou à une hauteur confortable. / Presse doucement la main contre la cuisse, sans bouger. / Respire, relâche puis alterne.",
  );
  add(
    "Dead bug bras seuls",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Sur le dos, garde les pieds au sol et les bras levés. / Descends un bras vers l’arrière sans creuser le dos. / Reviens avant la gêne puis alterne.",
  );
  add(
    "Dead bug talons alternés",
    "Contrôle",
    "Aucun",
    "Accessible",
    "Sur le dos, relève les genoux seulement si c’est confortable. / Approche un talon du sol sans cambrer. / Reviens puis change de côté ; réduis l’amplitude si besoin.",
  );
  add(
    "Bird dog bras seuls",
    "Contrôle",
    "Aucun",
    "Accessible",
    "À quatre pattes, dos confortable. / Avance un bras sans déplacer le bassin. / Repose la main puis alterne.",
  );
  add(
    "Bird dog jambes seules",
    "Contrôle",
    "Aucun",
    "Accessible",
    "À quatre pattes, répartis les appuis. / Glisse puis allonge une jambe vers l’arrière sans cambrer. / Reviens puis alterne, sans chercher la hauteur.",
  );
  add(
    "Recul à quatre pattes",
    "Mobilité",
    "Aucun",
    "Accessible",
    "À quatre pattes sur un tapis, garde les mains posées. / Recule doucement les hanches dans une amplitude confortable. / Reviens sans arrondir ou creuser volontairement le dos.",
  );
  add(
    "Dos rond doux",
    "Mobilité",
    "Aucun",
    "Accessible",
    "À quatre pattes, garde la tête dans le prolongement du dos. / Arrondis légèrement le dos en expirant. / Reviens au milieu sans chercher une cambrure profonde.",
  );
  add(
    "Planche au mur",
    "Gainage",
    "Mur",
    "Accessible",
    "Pose les avant-bras contre un mur solide, coudes sous les épaules. / Recule un peu les pieds et garde le corps aligné. / Respire ; rapproche les pieds pour alléger.",
  );
  add(
    "Pompes au mur",
    "Haut du corps",
    "Mur",
    "Accessible",
    "Place les mains sur un mur solide à hauteur des épaules. / Plie légèrement les coudes en gardant le corps aligné. / Repousse doucement, sans bloquer la respiration.",
  );
  add(
    "Assis-debout",
    "Jambes",
    "Chaise",
    "Accessible",
    "Assieds-toi sur une chaise stable sans roulettes, calée contre un mur. / Penche légèrement le buste et relève-toi, mains en appui si nécessaire. / Rassieds-toi lentement sans te laisser tomber.",
  );
  add(
    "Demi-squat avec appui",
    "Jambes",
    "Chaise",
    "Accessible",
    "Tiens un support fixe et stable, pieds confortablement écartés. / Fléchis légèrement hanches et genoux, genoux dans l’axe des pieds. / Remonte sans élan ni douleur.",
  );
  add(
    "Montée sur pointes",
    "Jambes",
    "Chaise",
    "Accessible",
    "Debout, tiens un support fixe et stable. / Soulève lentement les talons en gardant les chevilles alignées. / Repose les talons avec contrôle.",
  );
  add(
    "Marche sur place",
    "Mobilité",
    "Aucun",
    "Accessible",
    "Tiens-toi debout près d’un appui stable si nécessaire. / Soulève alternativement les pieds à faible hauteur. / Garde un rythme facile et une respiration confortable.",
  );
  add(
    "Abduction debout",
    "Hanches",
    "Chaise",
    "Accessible",
    "Tiens un support fixe et garde le buste vertical. / Écarte un peu une jambe sans pencher le bassin. / Reviens puis change de côté.",
  );
  add(
    "Extension de hanche debout",
    "Hanches",
    "Chaise",
    "Accessible",
    "Tiens un support fixe, genoux souples. / Recule légèrement une jambe sans cambrer. / Reviens puis alterne.",
  );
  add(
    "Coquillage sans bande",
    "Hanches",
    "Aucun",
    "Accessible",
    "Allonge-toi sur le côté, hanches et genoux légèrement fléchis. / Garde les pieds ensemble et ouvre un peu le genou du dessus. / Referme sans rouler le bassin.",
  );
  add(
    "Coquillage avec mini-bande",
    "Hanches",
    "Bande",
    "Accessible",
    "Sur le côté, place une mini-bande légère au-dessus des genoux. / Ouvre un peu le genou du dessus sans tourner le bassin. / Referme lentement ; retire la bande si nécessaire.",
  );
  add(
    "Serrage de coussin",
    "Hanches",
    "Coussin",
    "Accessible",
    "Sur le dos, genoux fléchis, place un coussin entre les genoux. / Serre très doucement en continuant à respirer. / Relâche complètement, sans effort maximal.",
  );
  add(
    "Pont maintien court",
    "Hanches",
    "Aucun",
    "Accessible",
    "Sur le dos, pieds au sol, lève doucement le bassin sans cambrer. / Reste quelques respirations dans une position confortable. / Repose avant que le contrôle se perde.",
  );
  add(
    "Ouverture des bras debout",
    "Mobilité",
    "Aucun",
    "Accessible",
    "Debout ou assis, garde les épaules relâchées. / Ouvre doucement les bras dans une amplitude confortable. / Reviens sans tirer la tête en arrière.",
  );
  add(
    "Tirage bande sous les pieds",
    "Haut du corps",
    "Bande",
    "Intermédiaire",
    "Assieds-toi sur une chaise stable, bande intacte sous les deux pieds chaussés à plat. / Tire doucement les extrémités vers les hanches, loin du visage, sans arrondir le dos. / Relâche lentement ; respecte la notice et renonce si la bande peut glisser.",
  );
  add(
    "Flexion de coude légère",
    "Haut du corps",
    "Haltères",
    "Accessible",
    "Debout ou assis, tiens une charge légère et confortable, bras le long du corps. / Plie les coudes sans balancer le buste ni lever les épaules. / Redescends avec contrôle et respire.",
  );
  for (const [name, from, tip] of Tiers.extras()) {
    const base = library.find((e) => e.name === from);
    add(name, base.group, base.gear, "Confirmé", tip);
    initial.add(name);
  }
  const feelings = ["Facile", "Adapté", "Difficile", "Douleur"];
  /** @type {TrainingData} */
  let data = { version: 10, resistances: [], sessions: [] };
  let loadError = "";
  /** @param {unknown} x @param {number} max */
  const textOK = (x, max) =>
    typeof x === "string" &&
    x.length > 0 &&
    x.length <= max &&
    [...x].every((c) => c.charCodeAt(0) >= 32);
  /** @param {unknown} source @returns {TrainingData} */
  function validate(source) {
    if (!source || typeof source !== "object" || Array.isArray(source))
      throw Error("Format V10 invalide.");
    const s = /** @type {TrainingData} */ (source);
    if (
      s.version !== 10 ||
      !Array.isArray(s.resistances) ||
      s.resistances.length > 24 ||
      !Array.isArray(s.sessions) ||
      s.sessions.length > 1000
    )
      throw Error("Sauvegarde V10 invalide ou trop volumineuse.");
    const ids = new Set();
    const resistances = s.resistances.map((r) => {
      if (
        !r ||
        !textOK(r.id, 80) ||
        ids.has(r.id) ||
        !textOK(r.label, 60) ||
        !["band", "weight"].includes(r.kind) ||
        !["orange", "green", "blue", "gray", "red", "purple"].includes(r.color)
      )
        throw Error("Résistance invalide.");
      ids.add(r.id);
      if (
        [r.kgMin, r.kgMax].some(
          (n) => n !== null && (!Number.isFinite(n) || n <= 0 || n > 500),
        ) ||
        (r.kgMin !== null && r.kgMax !== null && r.kgMax < r.kgMin)
      )
        throw Error("Charge invalide.");
      return {
        id: r.id,
        label: r.label,
        kind: r.kind,
        kgMin: r.kgMin,
        kgMax: r.kgMax,
        color: r.color,
      };
    });
    ids.clear();
    const sessions = s.sessions.map((session) => {
      if (
        !session ||
        !textOK(session.id, 80) ||
        ids.has(session.id) ||
        typeof session.date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T/.test(session.date) ||
        !Number.isFinite(Date.parse(session.date)) ||
        !Array.isArray(session.entries) ||
        session.entries.length < 1 ||
        session.entries.length > 40
      )
        throw Error("Bilan invalide.");
      ids.add(session.id);
      return {
        id: session.id,
        date: new Date(session.date).toISOString(),
        entries: session.entries.map((e) => {
          if (
            !e ||
            !textOK(e.name, 100) ||
            !textOK(e.resistance, 180) ||
            !feelings.includes(e.feeling) ||
            !["reps", "seconds"].includes(e.unit) ||
            !Number.isInteger(e.actual) ||
            e.actual < 0 ||
            e.actual > 3600
          )
            throw Error("Résultat invalide.");
          return {
            name: e.name,
            actual: e.actual,
            unit: e.unit,
            resistance: e.resistance,
            feeling: e.feeling,
          };
        }),
      };
    });
    return { version: 10, resistances, sessions };
  }
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) data = validate(JSON.parse(raw));
  } catch {
    loadError =
      "Le suivi détaillé n’a pas pu être lu. Les nouvelles données ne remplaceront rien sans enregistrement explicite.";
  }
  /** @param {TrainingData} next */
  function persist(next) {
    const clean = validate(next);
    localStorage.setItem(storageKey, JSON.stringify(clean));
    data = clean;
    loadError = "";
  }
  /** @param {string} name */
  const find = (name) => library.find((e) => e.name === name);
  /** @param {string} name @param {string=} resistance @param {string=} unit @param {string=} except */
  function history(name, resistance, unit, except) {
    return data.sessions
      .filter((s) => s.id !== except)
      .flatMap((s) =>
        s.entries
          .filter(
            (e) =>
              e.name === name &&
              (!resistance || e.resistance === resistance) &&
              (!unit || e.unit === unit),
          )
          .map((e) => ({ ...e, date: s.date })),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  /** @param {string} name */
  function progression(name) {
    const rows = history(name),
      last = rows[0];
    if (!last)
      return {
        name,
        trend: "maintain",
        message:
          "Première trace : cherche un mouvement confortable et régulier.",
        last: null,
      };
    if (last.feeling === "Douleur")
      return {
        name,
        trend: "reduce",
        message:
          "Douleur signalée : mets cet exercice en pause et demande un avis adapté avant de le reprendre.",
        last: last.actual,
      };
    if (last.feeling === "Difficile")
      return {
        name,
        trend: "reduce",
        message:
          "Garde une version plus simple ou réduis le volume ; la qualité du geste passe d’abord.",
        last: last.actual,
      };
    const easy =
      rows.length > 1 &&
      rows
        .slice(0, 2)
        .every(
          (r) =>
            r.feeling === "Facile" &&
            r.resistance === last.resistance &&
            r.unit === last.unit,
        );
    return {
      name,
      trend: easy ? "increase" : "maintain",
      message: easy
        ? "Deux retours faciles : tu peux envisager une petite progression, sur un seul paramètre, si le geste reste maîtrisé. Aucune hausse automatique."
        : "Conserve ce repère tant que le geste et la respiration restent confortables.",
      last: last.actual,
    };
  }
  function stats() {
    const recent = data.sessions
      .flatMap((s) => s.entries.map((e) => ({ ...e, date: s.date })))
      .sort((a, b) => b.date.localeCompare(a.date));
    /** @type {Map<string,{name:string,unit:string,best:number,resistance:string,date:string}>} */
    const records = new Map();
    for (const e of recent) {
      const k = JSON.stringify([e.name, e.unit, e.resistance]);
      const old = records.get(k);
      if (!old || e.actual > old.best)
        records.set(k, {
          name: e.name,
          unit: e.unit,
          best: e.actual,
          resistance: e.resistance,
          date: e.date,
        });
    }
    const names = [...new Set(recent.map((e) => e.name))];
    return {
      version: 10,
      sessions: data.sessions.length,
      exerciseCount: names.length,
      records: [...records.values()],
      recent,
      progression: names.map(progression),
    };
  }
  /** @param {TrainingMove[]} moves */
  function copyMoves(moves) {
    return moves.slice(0, 40).map((m) => ({
      name: String(m.name).slice(0, 100),
      tip: String(m.tip).slice(0, 1500),
      seconds: Math.max(0, Math.min(600, Number(m.seconds) || 0)),
      dose: String(m.dose).slice(0, 120),
    }));
  }
  const ALWAYS = ["Aucun", "Mur", "Chaise", "Coussin"];
  /** Matériel déclaré dans le profil, plus le mobilier courant. */
  function ownedGear(bodyweight = false) {
    const p = Core.profile();
    return [
      ...ALWAYS,
      ...(bodyweight
        ? []
        : [
            p.band && "Bande",
            p.ball && "Ballon",
            p.wheel && "Roue",
            p.dumbbell && "Haltères",
          ].filter(Boolean)),
    ];
  }
  const gentle = (e) => ({
    name: e.name,
    tip: e.tip.replaceAll(" / ", " "),
    seconds: 0,
    dose: "5 répétitions lentes",
  });
  /** Durée en secondes, échauffement et repos inclus. */
  function estimate(moves, rounds) {
    const round = moves.reduce(
      (n, m) =>
        n +
        30 +
        (m.seconds ||
          Math.max(
            20,
            (parseInt(m.dose) || 5) * (m.dose.includes("côté") ? 8 : 4),
          )),
      0,
    );
    return 120 + rounds * round + (rounds - 1) * 60;
  }
  /** Ajuste une séance à la forme, au temps et au matériel du jour.
   * options : { tired, minutes (0 = libre), bodyweight, deltas: Map(nom → ±1) } */
  function adapt(
    moves,
    rounds,
    { tired = false, minutes = 0, bodyweight = false, deltas = new Map() } = {},
  ) {
    const gear = ownedGear(bodyweight);
    const scale = (m, seconds, reps) =>
      m.seconds
        ? { ...m, seconds: seconds(m.seconds), dose: seconds(m.seconds) + " s" }
        : { ...m, dose: m.dose.replace(/\d+/, (n) => String(reps(Number(n)))) };
    let list = copyMoves(moves).map((m) => {
      const e = find(m.name);
      if (bodyweight && e && !gear.includes(e.gear))
        m = gentle(
          find(e.group === "Hanches" ? "Pont fessier" : "Marche sur le dos"),
        );
      if (tired)
        m = scale(
          m,
          (s) => Math.max(5, Math.round(s * 0.75)),
          (n) => Math.max(1, Math.floor(n * 0.75)),
        );
      const delta = deltas.get(m.name) || 0;
      if (delta && !(delta > 0 && tired))
        m = scale(
          m,
          (s) => Math.max(5, Math.min(600, s + delta * 3)),
          (n) => Math.max(1, Math.min(100, n + delta)),
        );
      return m;
    });
    let turns = Math.max(1, rounds - (tired ? 1 : 0));
    const budget = minutes * 60;
    while (budget && turns > 1 && estimate(list, turns) > budget) turns--;
    while (budget && list.length > 1 && estimate(list, turns) > budget)
      list = list.slice(0, -1);
    return {
      moves: list,
      rounds: turns,
      tired,
      minutes: Math.ceil(estimate(list, turns) / 60),
    };
  }
  /** @param {string} name @param {boolean} bodyweight */
  function alternatives(name, bodyweight) {
    const gear = ownedGear(bodyweight),
      group = find(name)?.group;
    return library
      .filter(
        (e) =>
          e.name !== name && e.level === "Accessible" && gear.includes(e.gear),
      )
      .sort((a, b) => Number(b.group === group) - Number(a.group === group))
      .map((e) => ({ ...gentle(e), group: e.group }));
  }
  /** Contenu d’une fiche : animation ou repères numérotés. */
  function guide(name, tip) {
    const e = find(name);
    if (initial.has(name) || !e)
      return [
        initial.has(name) && h("tempo-demo", { move: name }),
        h("p", {}, tip || e?.tip.replaceAll(" / ", " ")),
      ];
    return [
      h(
        "ol",
        { class: "steps" },
        e.steps.map((s) => h("li", {}, s.trim())),
      ),
    ];
  }
  function openLibrary() {
    let group = "",
      query = "";
    const list = h("div", { class: "card rows" }),
      count = h("p", { class: "muted small", role: "status" });
    const draw = () => {
      const found = library.filter(
        (e) =>
          (!group || e.group === group) &&
          (e.name + " " + e.group + " " + e.gear)
            .toLocaleLowerCase("fr")
            .includes(query),
      );
      count.textContent = UI.plural(found.length, "exercice");
      list.replaceChildren(
        ...found.map((e) =>
          UI.row(
            e.name,
            e.gear === "Aucun" ? e.group : `${e.group} · ${e.gear}`,
            () => {
              const p = progression(e.name);
              UI.sheet({
                title: e.name,
                body: [
                  h(
                    "p",
                    { class: "muted" },
                    [
                      e.group,
                      e.gear === "Aucun" ? "Sans matériel" : e.gear,
                      e.level,
                    ].join(" · "),
                  ),
                  guide(e.name),
                  p.last !== null && h("p", { class: "note" }, p.message),
                ],
              });
            },
          ),
        ),
      );
    };
    const chips = h("div", { class: "chips" });
    const drawChips = () =>
      chips.replaceChildren(
        ...["", ...new Set(library.map((e) => e.group))].map((g) =>
          h(
            "button",
            {
              type: "button",
              class: "chip",
              "aria-pressed": String(g === group),
              onclick: () => ((group = g), drawChips(), draw()),
            },
            g || "Tous",
          ),
        ),
      );
    drawChips();
    draw();
    UI.sheet({
      title: "Exercices",
      kind: "tall",
      body: [
        UI.input("search", "", {
          placeholder: "Rechercher",
          "aria-label": "Rechercher un exercice",
          oninput: (e) => (
            (query = e.target.value.toLocaleLowerCase("fr")),
            draw()
          ),
        }),
        chips,
        count,
        list,
      ],
    });
  }
  const unitName = (unit) => (unit === "seconds" ? "s" : "rép.");
  /** Résistances proposées : bandes du profil et repères saisis avant la v14. */
  function resistances() {
    const p = Core.profile();
    return [
      "Poids du corps",
      ...new Set([
        ...(p.band
          ? Core.parseBands(p.bands).map(
              (kg) => "Bande " + Core.bandName(String(kg)),
            )
          : []),
        ...data.resistances.map(
          (r) => r.label + (r.kgMin !== null ? ` · ${r.kgMin} kg` : ""),
        ),
      ]),
    ];
  }
  /** Une ligne par mouvement, totaux préremplis avec ce qui était prévu. */
  function planned(workout) {
    /** @type {Map<string, any>} */ const rows = new Map();
    for (const m of copyMoves(workout.moves)) {
      const total =
        (m.seconds ||
          (parseInt(m.dose) || 5) * (m.dose.includes("côté") ? 2 : 1)) *
        workout.rounds;
      const row = rows.get(m.name);
      if (row) row.actual += total;
      else
        rows.set(m.name, {
          name: m.name,
          actual: total,
          unit: m.seconds ? "seconds" : "reps",
          resistance: "Poids du corps",
          feeling: workout.ratings?.[m.name] || "Adapté",
        });
    }
    return [...rows.values()];
  }
  /** Enregistre le détail d’une séance et renvoie son identifiant. replaces : saisie corrigée. */
  function addSession(entries, replaces) {
    const id = "s-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
    persist({
      ...data,
      sessions: [
        ...data.sessions.filter((s) => s.id !== replaces),
        { id, date: new Date().toISOString(), entries },
      ],
    });
    return id;
  }
  /** Garde les notes données pendant les repos. Renvoie l’identifiant, ou undefined. */
  function saveRatings(workout) {
    const entries = planned(workout).filter((r) => workout.ratings?.[r.name]);
    if (!entries.length) return;
    try {
      return addSession(entries);
    } catch {
      UI.toast(
        "Tes notes par exercice n’ont pas pu être enregistrées. Le stockage est plein ou bloqué.",
      );
    }
  }
  /** Détail facultatif par exercice, après une séance. replaces : notes déjà enregistrées. */
  function review(workout, replaces, onsave) {
    const rows = planned(workout);
    const stock = resistances();
    const s = UI.sheet({
      title: "Détail par exercice",
      kind: "tall",
      body: [
        h(
          "p",
          { class: "muted" },
          "Les totaux sont préremplis avec ce qui était prévu. Corrige seulement ce qui a changé.",
        ),
        rows.map((row) => {
          const out = h("output", {}, `${row.actual} ${unitName(row.unit)}`);
          const step = (n) => () => {
            row.actual = Math.max(0, Math.min(3600, row.actual + n));
            out.textContent = `${row.actual} ${unitName(row.unit)}`;
          };
          const by = row.unit === "seconds" ? 5 : 1;
          const gear = find(row.name)?.gear;
          return h(
            "section",
            { class: "card pad" },
            h(
              "div",
              { class: "split" },
              h("h3", {}, row.name),
              h(
                "div",
                { class: "stepper" },
                h(
                  "button",
                  {
                    type: "button",
                    "aria-label": "Moins, " + row.name,
                    onclick: step(-by),
                  },
                  "−",
                ),
                out,
                h(
                  "button",
                  {
                    type: "button",
                    "aria-label": "Plus, " + row.name,
                    onclick: step(by),
                  },
                  "+",
                ),
              ),
            ),
            (gear === "Bande" || gear === "Haltères") &&
              stock.length > 1 &&
              h(
                "select",
                {
                  "aria-label": "Résistance, " + row.name,
                  onchange: (e) => (row.resistance = e.target.value),
                },
                stock.map((x) => h("option", {}, x)),
              ),
            UI.segmented(
              "Ressenti, " + row.name,
              feelings.map((f) => [f, f]),
              row.feeling,
              (v) => (row.feeling = v),
            ),
          );
        }),
      ],
      footer: UI.button(
        "Enregistrer",
        () => {
          const entries = rows;
          const records = entries.filter((e) => {
            const old = history(e.name, e.resistance, e.unit, replaces);
            return (
              old.length &&
              e.feeling !== "Douleur" &&
              e.actual > Math.max(...old.map((x) => x.actual))
            );
          });
          try {
            addSession(entries, replaces);
            onsave?.(Object.fromEntries(rows.map((r) => [r.name, r.feeling])));
            s.close();
            setTimeout(
              () =>
                UI.toast(
                  records.length
                    ? "Nouveau record : " +
                        records.map((r) => r.name).join(", ")
                    : "Détail enregistré.",
                ),
              200,
            );
          } catch {
            UI.toast(
              "Enregistrement impossible. Le stockage du téléphone est plein ou bloqué.",
            );
          }
        },
        "primary",
      ),
    });
  }
  return {
    openLibrary,
    adapt,
    estimate,
    alternatives,
    guide,
    review,
    saveRatings,
    tip: (name) => find(name).tip.replaceAll(" / ", " "),
    stats,
    progression,
    gearOf: (name) => find(name)?.gear || "Aucun",
    steps: (name) => find(name)?.steps || [],
    animated: (name) => initial.has(name),
    exportData: () => JSON.parse(JSON.stringify(data)),
    /** Fusion additive ; une collision d’identifiants contradictoire est refusée sans mutation.
     * @param {unknown} source */ importData(source) {
      const incoming = validate(source);
      /** @template {{id:string}} T @param {T[]} current @param {T[]} added @returns {T[]} */
      function merge(current, added) {
        const byId = new Map(current.map((item) => [item.id, item]));
        for (const item of added) {
          const existing = byId.get(item.id);
          if (existing && JSON.stringify(existing) !== JSON.stringify(item))
            throw Error(
              "Un identifiant importé correspond à des données différentes. Aucune donnée remplacée.",
            );
          if (!existing) byId.set(item.id, item);
        }
        return [...byId.values()];
      }
      persist({
        version: 10,
        resistances: merge(data.resistances, incoming.resistances),
        sessions: merge(data.sessions, incoming.sessions),
      });
      return true;
    },
  };
})();
