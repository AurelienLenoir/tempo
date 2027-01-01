// @ts-check
/**
 * Tempo V10. Script classique autonome. Seul global déclaré : const Training.
 * Dépendances natives : DOM, HTMLDialogElement, localStorage, Intl, JSON.
 * Aucun accès aux globals de app.js ou motion.js. Charger training.css séparément.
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
  /** @param {unknown} s */
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c] || c,
    );
  /** @param {string} name */
  const find = (name) => library.find((e) => e.name === name);
  /** @param {string} tag @param {string} content */
  const fieldset = (tag, content) =>
    `<fieldset><legend>${tag}</legend>${content}</fieldset>`;
  /** @param {HTMLDialogElement} d @param {string} msg */
  function status(d, msg) {
    const el = d.querySelector("[data-status]");
    if (el) el.textContent = msg;
  }
  /** @param {string} title @param {string} content */
  function dialog(title, content) {
    const d = document.createElement("dialog");
    d.className = "training-dialog";
    d.setAttribute("aria-label", title);
    d.innerHTML = `<div class="tr-heading"><div><small>TEMPO · À TON RYTHME</small><h2>${esc(title)}</h2></div><button type="button" class="tr-close" aria-label="Fermer">×</button></div>${content}<p data-status role="status" class="tr-status">${esc(loadError)}</p>`;
    document.body.append(d);
    d.querySelector(".tr-close")?.addEventListener("click", () => d.close());
    d.addEventListener("close", () => d.remove(), { once: true });
    d.showModal();
    return d;
  }
  /** @param {TrainingResistance} r */
  function resistanceLabel(r) {
    return (
      r.label +
      (r.kgMin !== null
        ? ` · ${r.kgMin}${r.kgMax !== null && r.kgMax !== r.kgMin ? "–" + r.kgMax : ""} kg ${r.kind === "band" ? "(fabricant)" : ""}`
        : "")
    );
  }
  function resistanceOptions() {
    return (
      '<option value="Poids du corps">Poids du corps / aucune</option>' +
      data.resistances
        .map(
          (r) =>
            `<option value="${esc(resistanceLabel(r))}">${esc(resistanceLabel(r))}</option>`,
        )
        .join("")
    );
  }
  /** @param {string} name @param {string=} resistance @param {string=} unit */
  function history(name, resistance, unit) {
    return data.sessions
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
  /** @param {string} name */
  function demo(name) {
    if (initial.has(name)) return "";
    const e = find(name);
    if (!e) return "";
    return `<div class="tr-demo" role="group" aria-label="Repères pour ${esc(name)}"><small>3 REPÈRES · SANS PRÉCIPITATION</small><ol>${e.steps.map((s) => `<li>${esc(s.trim())}</li>`).join("")}</ol><p>Amplitude confortable, respiration libre. Arrête en cas de douleur.</p></div>`;
  }
  /** @param {TrainingExercise} e */
  function card(e) {
    const p = progression(e.name);
    return `<details class="tr-exercise"><summary><span><b>${esc(e.name)}</b><small>${esc(e.group)} · ${esc(e.gear)}</small></span><span class="tr-level">${esc(e.level)}</span></summary>${initial.has(e.name) ? `<tempo-demo move="${esc(e.name)}"></tempo-demo>` : demo(e.name)}<p>${esc(e.tip.replaceAll(" / ", " "))}</p><p class="tr-progress">${esc(p.message)}</p></details>`;
  }
  function openLibrary() {
    const groups = [...new Set(library.map((e) => e.group))];
    const gears = [...new Set(library.map((e) => e.gear))];
    const d = dialog(
      "La bibliothèque",
      `<p>40 mouvements, pour trouver une option qui te convient. Les repères ne remplacent pas un apprentissage accompagné.</p><div class="tr-tabs"><button type="button" data-library class="tr-selected">Exercices</button><button type="button" data-stock>Mes résistances</button></div><div data-library-panel><label class="tr-search">Rechercher<input type="search" placeholder="Exercice, groupe…" maxlength="100" data-search></label><div class="tr-grid"><label>Zone<select data-group><option value="">Toutes</option>${groups.map((x) => `<option>${esc(x)}</option>`).join("")}</select></label><label>Matériel<select data-gear><option value="">Tout</option>${gears.map((x) => `<option>${esc(x)}</option>`).join("")}</select></label><label>Niveau<select data-level><option value="">Tous</option><option>Accessible</option><option>Intermédiaire</option><option>Confirmé</option></select></label></div><p data-count role="status"></p><div data-results></div></div><div data-stock-panel hidden></div>`,
    );
    const render = () => {
      const val = (sel) =>
        /** @type {HTMLInputElement} */ (d.querySelector(sel)).value;
      const q = val("[data-search]").toLocaleLowerCase("fr");
      const list = library.filter(
        (e) =>
          (!val("[data-group]") || e.group === val("[data-group]")) &&
          (!val("[data-gear]") || e.gear === val("[data-gear]")) &&
          (!val("[data-level]") || e.level === val("[data-level]")) &&
          (e.name + " " + e.group).toLocaleLowerCase("fr").includes(q),
      );
      const result = d.querySelector("[data-results]");
      if (result)
        result.innerHTML =
          list.map(card).join("") || "<p>Aucun mouvement avec ces filtres.</p>";
      const count = d.querySelector("[data-count]");
      if (count)
        count.textContent = `${list.length} mouvement${list.length > 1 ? "s" : ""} sur 40`;
    };
    d.querySelector("[data-library-panel]")?.addEventListener("input", render);
    d.querySelector("[data-library]")?.addEventListener("click", () =>
      toggle(false),
    );
    d.querySelector("[data-stock]")?.addEventListener("click", () => {
      toggle(true);
      renderStock(d);
    });
    /** @param {boolean} stock */
    function toggle(stock) {
      const a = /** @type {HTMLElement} */ (
          d.querySelector("[data-library-panel]")
        ),
        b = /** @type {HTMLElement} */ (d.querySelector("[data-stock-panel]"));
      a.hidden = stock;
      b.hidden = !stock;
      d.querySelector("[data-library]")?.classList.toggle(
        "tr-selected",
        !stock,
      );
      d.querySelector("[data-stock]")?.classList.toggle("tr-selected", stock);
    }
    render();
  }
  /** @param {HTMLDialogElement} d */
  function renderStock(d) {
    const panel = d.querySelector("[data-stock-panel]");
    if (!panel) return;
    panel.innerHTML = `<p>Nomme chaque bande ou charge pour retrouver exactement le même matériel. Les kg d’une bande varient avec l’étirement et ne sont pas comparables aux haltères ou à une autre marque.</p><div class="tr-stock">${data.resistances.map((r) => `<div><span class="tr-dot tr-${r.color}"></span><span><b>${esc(r.label)}</b><small>${esc(r.kind === "band" ? "Bande élastique" : "Charge libre")} · ${esc(resistanceLabel(r))}</small></span><button type="button" data-remove="${esc(r.id)}" aria-label="Retirer ${esc(r.label)}">Retirer</button></div>`).join("") || "<p>Aucune résistance enregistrée.</p>"}</div><form data-resistance-form><h3>Ajouter un repère</h3><div class="tr-grid"><label>Nom / marque<input name="label" required maxlength="60" placeholder="Mini-bande verte"></label><label>Type<select name="kind"><option value="band">Bande</option><option value="weight">Charge libre</option></select></label><label>Charge mini (kg, facultatif)<input name="min" type="number" min="0.01" max="500" step="0.01" inputmode="decimal"></label><label>Charge maxi (kg, facultatif)<input name="max" type="number" min="0.01" max="500" step="0.01" inputmode="decimal"></label><label>Couleur du repère<select name="color"><option value="green">Vert</option><option value="orange">Orange</option><option value="blue">Bleu</option><option value="gray">Gris</option><option value="red">Rouge</option><option value="purple">Violet</option></select></label></div><p>Inspecte les bandes avant usage et respecte leur notice. Garde-les loin du visage ; pas d’ancrage improvisé.</p><button class="tr-primary" ${data.resistances.length >= 24 ? "disabled" : ""}>Ajouter</button></form>`;
    panel.querySelectorAll("[data-remove]").forEach((button) =>
      button.addEventListener("click", () => {
        const id = /** @type {HTMLElement} */ (button).dataset.remove;
        try {
          persist({
            ...data,
            resistances: data.resistances.filter((r) => r.id !== id),
          });
          renderStock(d);
          status(
            d,
            "Repère retiré du stock. Les anciens résultats sont conservés.",
          );
        } catch {
          status(d, "Enregistrement impossible. Le stock est inchangé.");
        }
      }),
    );
    const f = /** @type {HTMLFormElement} */ (panel.querySelector("form"));
    f.onsubmit = (ev) => {
      ev.preventDefault();
      const v = new FormData(f),
        min = String(v.get("min") || ""),
        max = String(v.get("max") || "");
      const r = {
        id: "r-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        label: String(v.get("label")).trim(),
        kind: String(v.get("kind")),
        kgMin: min ? Number(min) : null,
        kgMax: max ? Number(max) : null,
        color: String(v.get("color")),
      };
      try {
        persist({ ...data, resistances: [...data.resistances, r] });
        renderStock(d);
        status(d, "Résistance ajoutée.");
      } catch {
        status(
          d,
          "Vérifie le nom, les charges (mini ≤ maxi) et le stockage disponible.",
        );
      }
    };
  }
  /** @param {TrainingMove[]} moves */
  function copyMoves(moves) {
    return moves
      .slice(0, 40)
      .map((m) => ({
        name: String(m.name).slice(0, 100),
        tip: String(m.tip).slice(0, 1500),
        seconds: Math.max(0, Math.min(600, Number(m.seconds) || 0)),
        dose: String(m.dose).slice(0, 120),
      }));
  }
  /** @param {TrainingMove[]} moves @param {number} rounds @param {(plan:{moves:TrainingMove[],rounds:number})=>void} onReady */
  function prepare(moves, rounds, onReady) {
    let chosen = copyMoves(moves);
    const originalRounds = Math.max(1, Math.min(6, Math.floor(rounds) || 1));
    const d = dialog(
      "Ta séance du jour",
      `<form data-prepare><p class="tr-lead">Une séance à la mesure de ta journée.</p><div class="tr-grid"><label>Temps disponible<select name="time"><option value="0">Sans limite particulière</option><option value="8">8 minutes</option><option value="12">12 minutes</option><option value="20">20 minutes</option><option value="30">30 minutes</option></select></label><label>Forme du jour<select name="energy"><option value="normal">Bien</option><option value="low">Fatigué·e</option><option value="verylow">Très fatigué·e</option></select></label></div>${fieldset("Depuis 48 h", `<div class="tr-grid"><label>Course<select name="run"><option value="none">Aucune</option><option value="easy">Facile</option><option value="hard">Longue ou intense</option></select></label><label>Vélo / autre sport<select name="sport"><option value="none">Aucun</option><option value="easy">Facile</option><option value="hard">Long ou intense</option></select></label></div>`)}${fieldset("Matériel disponible aujourd’hui", `<div class="tr-checks">${["Bande", "Ballon", "Roue", "Mur", "Chaise", "Coussin", "Haltères"].map((g) => `<label><input type="checkbox" name="gear" value="${g}" ${["Mur", "Chaise"].includes(g) || moves.some((m) => find(m.name)?.gear === g) ? "checked" : ""}>${g}</label>`).join("")}</div>`)}<label class="tr-check"><input type="checkbox" name="pain">Douleur, blessure ou symptôme inhabituel aujourd’hui</label><p class="tr-note">En cas de douleur, interromps l’exercice. Une fatigue très marquée peut justifier de reporter la séance.</p><div data-chosen></div><div class="tr-estimate" data-estimate role="status"></div><button class="tr-primary" data-ready>Valider et démarrer</button></form>`,
    );
    const form = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    let adjustedRounds = originalRounds;
    /** @type {Map<string,number>} */ const adjustments = new Map();
    const refresh = () => {
      const v = new FormData(form),
        gear = v.getAll("gear").map(String);
      let adjusted = copyMoves(chosen);
      const reduced =
        v.get("energy") !== "normal" ||
        v.get("run") === "hard" ||
        v.get("sport") === "hard";
      adjusted = adjusted.map((m) => {
        const e = find(m.name);
        if (e && e.gear !== "Aucun" && !gear.includes(e.gear)) {
          const substitute =
            e.group === "Hanches"
              ? find("Pont fessier")
              : find("Marche sur le dos");
          if (substitute)
            return {
              name: substitute.name,
              tip: substitute.tip.replaceAll(" / ", " "),
              seconds: 0,
              dose: "5 répétitions lentes",
            };
        }
        return m;
      });
      if (reduced)
        adjusted = adjusted.map((m) => ({
          ...m,
          seconds: m.seconds ? Math.max(5, Math.round(m.seconds * 0.75)) : 0,
          dose: m.seconds
            ? Math.max(5, Math.round(m.seconds * 0.75)) + " s"
            : m.dose.replace(/\d+/, (n) =>
                String(Math.max(1, Math.floor(Number(n) * 0.75))),
              ),
        }));
      adjusted = adjusted.map((m) => {
        const delta = adjustments.get(m.name) || 0;
        if (!delta || (delta > 0 && reduced)) return m;
        if (m.seconds) {
          const seconds = Math.max(5, Math.min(600, m.seconds + delta * 3));
          return { ...m, seconds, dose: seconds + " s" };
        }
        return {
          ...m,
          dose: m.dose.replace(/\d+/, (n) =>
            String(Math.max(1, Math.min(100, Number(n) + delta))),
          ),
        };
      });
      adjustedRounds = Math.max(1, originalRounds - (reduced ? 1 : 0));
      const budget = Number(v.get("time")) * 60;
      const estimate = () =>
        120 +
        adjustedRounds *
          adjusted.reduce(
            (n, m) =>
              n +
              (m.seconds ||
                Math.max(
                  20,
                  (parseInt(m.dose) || 5) * (m.dose.includes("côté") ? 8 : 4),
                )) +
              30,
            0,
          ) +
        Math.max(0, adjustedRounds - 1) * 60;
      while (budget && adjustedRounds > 1 && estimate() > budget)
        adjustedRounds--;
      while (budget && adjusted.length > 1 && estimate() > budget)
        adjusted.pop();
      const blocked = v.has("pain"),
        tooShort = budget > 0 && estimate() > budget;
      const el = d.querySelector("[data-estimate]");
      if (el)
        el.textContent = blocked
          ? "Séance en pause : demande un avis adapté avant de reprendre."
          : `${adjustedRounds} tour${adjustedRounds > 1 ? "s" : ""} · ${adjusted.length} exercices · environ ${Math.ceil(estimate() / 60)} min, échauffement et repos inclus.${reduced ? " Volume allégé." : ""}${tooShort ? " Prévois davantage de temps ou reporte la séance." : ""}`;
      const button = /** @type {HTMLButtonElement} */ (
        d.querySelector("[data-ready]")
      );
      button.disabled = blocked || tooShort || !adjusted.length;
      const out = d.querySelector("[data-chosen]");
      if (out)
        out.innerHTML = `<h3>Ton parcours du jour</h3>${adjusted
          .map((m, i) => {
            const p = progression(m.name),
              applied = adjustments.has(m.name);
            const canApply =
              (p.trend === "reduce" &&
                history(m.name)[0]?.feeling !== "Douleur") ||
              (p.trend === "increase" && !reduced);
            return `<div class="tr-plan-block"><div class="tr-plan"><div><b>${esc(m.name)}</b><small>${esc(m.dose)}</small></div><button type="button" data-swap="${i}">Remplacer</button></div>${p.last !== null ? `<p class="tr-progress">${esc(p.message)}</p>` : ""}${canApply ? `<button type="button" class="tr-adjust" data-progress="${esc(m.name)}" data-delta="${p.trend === "increase" ? 1 : -1}">${applied ? "Annuler l’adaptation" : p.trend === "increase" ? `Essayer +${m.seconds ? "3 secondes" : "1 répétition"}` : `Alléger de ${m.seconds ? "3 secondes" : "1 répétition"}`}</button>` : ""}</div>`;
          })
          .join("")}`;
      return adjusted;
    };
    form.addEventListener("change", refresh);
    form.addEventListener("click", (ev) => {
      const target = ev.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.progress) {
        const name = target.dataset.progress;
        if (adjustments.has(name)) adjustments.delete(name);
        else adjustments.set(name, Number(target.dataset.delta));
        refresh();
        return;
      }
      if (!target.dataset.swap) return;
      const i = Number(target.dataset.swap);
      const current = refresh();
      const m = current[i];
      if (!m) return;
      const gear = new FormData(form).getAll("gear").map(String);
      const group = find(m.name)?.group;
      const alternatives = library
        .filter(
          (e) =>
            e.name !== m.name &&
            e.level === "Accessible" &&
            (e.gear === "Aucun" || gear.includes(e.gear)),
        )
        .sort((a, b) => Number(b.group === group) - Number(a.group === group));
      const picker = dialog(
        "Choisir un remplacement",
        `<p>Choisis un geste connu et confortable. Le remplacement repart sur une dose douce.</p><div class="tr-alternatives">${alternatives.map((e) => `<button type="button" data-pick="${esc(e.name)}"><b>${esc(e.name)}</b><small>${esc(e.group)} · ${esc(e.gear)}</small></button>`).join("")}</div>`,
      );
      picker.addEventListener("click", (e) => {
        if (!(e.target instanceof Element)) return;
        const b = /** @type {HTMLElement|null} */ (
          e.target.closest("[data-pick]")
        );
        if (!b) return;
        const ex = find(b.dataset.pick || "");
        if (!ex) return;
        chosen = chosen.map((x, j) =>
          j === i
            ? {
                name: ex.name,
                tip: ex.tip.replaceAll(" / ", " "),
                seconds: 0,
                dose: "5 répétitions lentes",
              }
            : x,
        );
        picker.close();
        refresh();
      });
    });
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const next = refresh();
      const b = /** @type {HTMLButtonElement} */ (
        d.querySelector("[data-ready]")
      );
      if (b.disabled) return;
      d.close();
      onReady({ moves: next, rounds: adjustedRounds });
    };
    refresh();
  }
  /** @param {TrainingMove[]} moves */
  function review(moves) {
    const list = copyMoves(moves).filter(
      (m, i, a) => a.findIndex((x) => x.name === m.name) === i,
    );
    const d = dialog(
      "Garder une trace",
      `<p>Facultatif. Note le total réellement réalisé sur la séance pour comparer des séances semblables. Un record personnel est un repère, pas un objectif à dépasser.</p><form data-review>${list.map((m, i) => `<fieldset class="tr-review"><legend>${esc(m.name)}</legend><p class="tr-progress">${esc(progression(m.name).message)}</p><div class="tr-grid"><label>Total réalisé<input name="actual-${i}" type="number" min="0" max="3600" step="1" inputmode="numeric" placeholder="Facultatif"></label><label>Unité<select name="unit-${i}"><option value="reps" ${m.seconds ? "" : "selected"}>Répétitions</option><option value="seconds" ${m.seconds ? "selected" : ""}>Secondes</option></select></label><label>Résistance<select name="resistance-${i}">${resistanceOptions()}</select></label><label>Ressenti<select name="feeling-${i}">${feelings.map((f) => `<option ${f === "Adapté" ? "selected" : ""}>${f}</option>`).join("")}</select></label></div><p data-record="${i}" class="tr-record"></p></fieldset>`).join("")}<p class="tr-note">Pour une bande, garde la même longueur et la même amplitude. Compare seulement à matériel et conditions semblables. Aucun ajout de charge n’est proposé automatiquement.</p><div class="tr-actions"><button class="tr-primary">Enregistrer les repères</button><button type="button" data-skip>Passer</button></div></form>`,
    );
    const form = /** @type {HTMLFormElement} */ (d.querySelector("form"));
    const updateRecords = () => {
      const v = new FormData(form);
      list.forEach((m, i) => {
        const prev = history(
          m.name,
          String(v.get("resistance-" + i)),
          String(v.get("unit-" + i)),
        );
        const best = prev.length
          ? Math.max(...prev.map((e) => e.actual))
          : null;
        const p = d.querySelector(`[data-record="${i}"]`);
        if (p)
          p.textContent =
            best === null
              ? "Aucun repère pour cette combinaison."
              : `Meilleur total déclaré : ${best} ${v.get("unit-" + i) === "seconds" ? "s" : "répétitions"} · même résistance.`;
      });
    };
    form.addEventListener("change", updateRecords);
    updateRecords();
    d.querySelector("[data-skip]")?.addEventListener("click", () => d.close());
    form.onsubmit = (ev) => {
      ev.preventDefault();
      const v = new FormData(form);
      /** @type {TrainingEntry[]} */ const entries = [];
      list.forEach((m, i) => {
        const raw = String(v.get("actual-" + i) || "").trim();
        if (raw)
          entries.push({
            name: m.name,
            actual: Number(raw),
            unit: String(v.get("unit-" + i)),
            resistance: String(v.get("resistance-" + i)),
            feeling: String(v.get("feeling-" + i)),
          });
      });
      if (!entries.length) {
        status(d, "Renseigne au moins un total, ou choisis Passer.");
        return;
      }
      const newRecords = entries
        .filter((e) => {
          const old = history(e.name, e.resistance, e.unit);
          return (
            old.length > 0 &&
            e.actual > Math.max(...old.map((x) => x.actual)) &&
            e.feeling !== "Douleur"
          );
        })
        .map((e) => e.name);
      const session = {
        id: "s-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
        date: new Date().toISOString(),
        entries,
      };
      try {
        persist({ ...data, sessions: [...data.sessions, session] });
        form.innerHTML = `<div class="tr-success"><span>✓</span><h3>Tes repères sont enregistrés</h3><p>${entries.length} exercice${entries.length > 1 ? "s" : ""} renseigné${entries.length > 1 ? "s" : ""}. Chaque résistance garde sa propre comparaison.</p>${entries.map((e) => `<p><b>${esc(e.name)}</b>${newRecords.includes(e.name) ? " · Nouveau meilleur total déclaré" : ""}<br>${esc(progression(e.name).message)}</p>`).join("")}<button type="button" data-done>Terminer</button></div>`;
        form
          .querySelector("[data-done]")
          ?.addEventListener("click", () => d.close());
        status(d, "Enregistrement local effectué.");
      } catch {
        status(
          d,
          "Enregistrement impossible. Vérifie les valeurs et le stockage ; les résultats précédents sont conservés.",
        );
      }
    };
  }
  return {
    openLibrary,
    prepare,
    review,
    stats,
    demo,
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
