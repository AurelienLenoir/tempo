const warn = document.getElementById("warn");
const main = document.querySelector("main"),
  modal = document.querySelector("dialog"),
  key = "tempo.2027";
const phases = ["Les bases", "Endurance", "Contrôle", "Consolidation"];
const routines = [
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
const date = (i) => new Date(2027, 0, 4 + i, 12),
  iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
const fmt = (d) =>
  d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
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
let w = weekOf(new Date()),
  tab = 0,
  log = {},
  timer;
function valid(o) {
  return (
    o &&
    typeof o === "object" &&
    !Array.isArray(o) &&
    Object.entries(o).every(
      ([k, v]) =>
        /^(?:[0-9]|[1-4][0-9]|5[01])-[01]$/.test(k) &&
        typeof v === "string" &&
        /^2027-\d\d-\d\d$/.test(v) &&
        iso(new Date(v + "T12:00")) === v,
    )
  );
}
try {
  let data = JSON.parse(localStorage.getItem(key) || "{}");
  if (valid(data)) log = data;
  else throw Error();
} catch {
  warn.textContent =
    "Historique inaccessible. Vérifie le stockage du navigateur.";
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(log));
    localStorage.setItem(key + ".plans", JSON.stringify(historyPlans));
    warn.textContent = "";
  } catch {
    warn.textContent =
      "Enregistrement impossible. Exporte ton historique avant de quitter.";
  }
  render();
}
const id = (a) => w + "-" + a,
  title = (a) => (a ? "Stabilité latérale" : "Gainage et contrôle");
const profileKey = key + ".profile";
let profile = null,
  historyPlans = {};
const defaults = {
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
  bands: "",
  selected: "light",
};
const numeric = {
  age: ["Âge (ans)", 1, 120, 1],
  height: ["Taille (cm)", 50, 260, 0.1],
  weight: ["Poids (kg)", 10, 500, 0.1],
  run: ["Course (km / semaine)", 0, 500, 0.1],
  bike: ["Sorties vélo / semaine", 0, 40, 1],
};
// Les champs number interprètent la virgule différemment selon le navigateur.
function decimalField(name, value, min, max) {
  return `<input type="text" inputmode="decimal" data-min="${min}" data-max="${max}" name="${name}" placeholder="${min === 0.1 ? "Ex. 72,5" : "Facultatif"}" value="${String(value).replace(".", ",")}">`;
}
function decimalData(form) {
  const values = new FormData(form);
  for (const field of form.querySelectorAll('input[inputmode="decimal"]')) {
    values.set(field.name, field.value.trim().replace(",", "."));
  }
  return values;
}
main.addEventListener("input", (event) => {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || field.inputMode !== "decimal")
    return;
  const text = field.value.trim(),
    value = Number(text.replace(",", "."));
  const min = Number(field.dataset.min),
    max = Number(field.dataset.max);
  field.setCustomValidity(
    !text ||
      (/^[0-9]+(?:[.,][0-9])?$/.test(text) && value >= min && value <= max)
      ? ""
      : `Saisis un nombre entre ${min.toLocaleString("fr-FR")} et ${max} avec une décimale au maximum (virgule ou point).`,
  );
});
function weights(raw) {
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
const strengths = { light: "légère", medium: "moyenne", strong: "forte" };
function checkStrength(x) {
  if (
    typeof x !== "string" ||
    (!Object.hasOwn(strengths, x) &&
      (!/^\d{1,3}(?:\.\d{1,2})?$/.test(x) || +x <= 0))
  )
    throw Error();
  return x;
}
function bandName(x) {
  return strengths[x] || Number(x).toLocaleString("fr-FR") + " kg";
}
function clean(data) {
  const result = { ...defaults };
  for (const k in defaults) {
    const v = data[k] === undefined ? defaults[k] : data[k];
    if (k === "bands") weights(v);
    else if (k === "selected") checkStrength(v);
    else if (k in numeric) {
      const [, min, max, step] = numeric[k];
      if (
        typeof v !== "string" ||
        (v !== "" &&
          (!/^\d+(?:\.\d+)?$/.test(v) ||
            +v < min ||
            +v > max ||
            (step === 1 && !Number.isInteger(+v))))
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
const feelings = ["Trop facile", "Adaptée", "Difficile", "Trop difficile"];
const changes = [1, 0, -1, -2];
let month = new Date().getMonth(),
  measures = {};
const monthName = (m) =>
  new Date(2027, m, 1).toLocaleString("fr-FR", { month: "long" });
function checkedMeasures(input = {}) {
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
      if (!Number.isFinite(x) || x <= 0 || x > 500 || !Number.isInteger(x * 10))
        throw Error();
      values[name] = x;
    }
    if (!Object.keys(values).length) throw Error();
    result[m] = values;
  }
  return result;
}
try {
  measures = checkedMeasures(
    JSON.parse(localStorage.getItem(key + ".months") || "{}"),
  );
} catch {
  warn.textContent = "Mesures illisibles. Vérifie ta sauvegarde.";
}
function feedback() {
  let value = 0,
    last;
  for (const k of Object.keys(log).sort((a, b) =>
    log[a].localeCompare(log[b]),
  )) {
    const rating = historyPlans[k]?.rating;
    if (!Number.isInteger(rating)) continue;
    value = Math.max(-2, Math.min(2, value + changes[rating]));
    last = rating;
  }
  return { value, last };
}
function coach() {
  const { last } = feedback();
  if (last === undefined || blocked()) return "";
  const { shift, reps, hold } = plan();
  return `<section class="coach"><small>Dernier ressenti · ${feelings[last]}</small><h3>${reps} par côté · ${hold} s de gainage</h3><p>${shift === 0 ? "Volume de base pour cette semaine." : shift > 0 ? "Séries renforcées selon tes retours." : "Séries réduites selon tes retours."} Les séances validées restent inchangées.</p></section>`;
}
function metric(name, label) {
  const points = [];
  for (let i = 0; i <= month; i++)
    if (measures[i]?.[name] != null) points.push([i, measures[i][name]]);
  const current = measures[month]?.[name],
    previous = points.filter(([m]) => m < month).at(-1);
  const format = (x) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  let caption = previous
    ? "Dernière mesure en " +
      monthName(previous[0]) +
      " · " +
      format(previous[1]) +
      " " +
      name
    : "Aucune mesure";
  if (current != null) {
    const diff = previous ? Math.round((current - previous[1]) * 10) / 10 : 0;
    caption = previous
      ? (diff > 0 ? "+" : "") +
        format(diff) +
        " " +
        name +
        " depuis " +
        monthName(previous[0])
      : "Première mesure";
  }
  let chart = "";
  if (points.length >= 2) {
    const values = points.map((p) => p[1]),
      min = Math.min(...values),
      range = Math.max(...values) - min;
    const xy = points.map(([m, v]) => [
      6 + (268 * (m - points[0][0])) / (points.at(-1)[0] - points[0][0]),
      range ? 48 - (40 * (v - min)) / range : 28,
    ]);
    chart = `<svg viewBox="0 0 280 56" role="img" aria-label="Évolution du ${label.toLowerCase()}"><polyline fill="none" stroke="#d64c20" stroke-width="3" points="${xy.join(" ")}"/>${xy.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#202720"/>`).join("")}</svg><div class="ends"><small>${monthName(points[0][0])}</small><small>${monthName(points.at(-1)[0])}</small></div>`;
  }
  return `<div class="metric"><small>${label}</small><h2>${current == null ? "—" : format(current) + " " + name}</h2><p>${caption}</p>${chart}</div>`;
}
function report() {
  const entries = Object.keys(log).filter(
    (k) => +log[k].slice(5, 7) === month + 1,
  );
  const scheduled = Array.from(
    { length: 104 },
    (_, i) => new Date(scheduledDay(Math.floor(i / 2), i % 2) + "T12:00"),
  ).filter((d) => d.getMonth() === month).length;
  const counts = feelings.map(
    (_, r) => entries.filter((k) => historyPlans[k]?.rating === r).length,
  );
  const rated = counts.reduce((a, b) => a + b, 0);
  const future =
    iso(new Date()).slice(0, 7) < iso(new Date(2027, month, 1)).slice(0, 7);
  main.innerHTML = `<div class="row"><h2>Bilan mensuel</h2><button onclick="go(2)">Retour</button></div>
 <div class="row"><button aria-label="Mois précédent" ${!month ? "disabled" : ""} onclick="month--;report()">‹</button><select aria-label="Mois du bilan" onchange="month=+this.value;report()">${Array.from({ length: 12 }, (_, i) => `<option value="${i}" ${i === month ? "selected" : ""}>${monthName(i)} 2027</option>`).join("")}</select><button aria-label="Mois suivant" ${month === 11 ? "disabled" : ""} onclick="month++;report()">›</button></div>
 <section class="score"><small>Assiduité</small><h2>${entries.length} ${entries.length === 1 ? "séance réalisée" : "séances réalisées"}</h2><progress max="${scheduled}" value="${entries.length}"></progress>${scheduled} prévues au calendrier · ${rated} avis</section>
 <section><h3>Ressenti</h3>${feelings.map((f, i) => `<div class="bar"><span>${f}</span><progress max="${rated || 1}" value="${counts[i]}"></progress><b>${counts[i]}</b></div>`).join("")}${rated < entries.length ? "<p>Sans avis · " + (entries.length - rated) + "</p>" : ""}</section>
 <section><h3>Mesures du mois</h3>${metric("kg", "Poids")}${metric("cm", "Tour de taille")}
 ${future ? "<p>Saisie disponible en " + monthName(month) + ".</p>" : `<form id="measure"><p>Une valeur par mois, idéalement dans les mêmes conditions. Tu peux renseigner une seule mesure.</p><div class="fields">${["kg", "cm"].map((name, i) => `<label>${i ? "Tour de taille (cm)" : "Poids (kg)"}${decimalField(name, measures[month]?.[name] ?? "", 0.1, 500)}</label>`).join("")}</div><button class="primary">Enregistrer les mesures</button><p role="status" id="status"></p></form>`}</section>`;
  const form = /** @type {HTMLFormElement} */ (
    document.querySelector("#measure")
  );
  if (form)
    form.onsubmit = (e) => {
      e.preventDefault();
      const row = { ...measures[month] };
      for (const [k, v] of decimalData(form)) if (v !== "") row[k] = +v;
      if (!Object.keys(row).length) {
        document.querySelector("#status").textContent =
          "Renseigne au moins une mesure.";
        return;
      }
      try {
        const next = checkedMeasures({ ...measures, [month]: row });
        localStorage.setItem(key + ".months", JSON.stringify(next));
        measures = next;
        report();
        document.querySelector("#status").textContent =
          "Mesures enregistrées pour " + monthName(month) + ".";
      } catch {
        document.querySelector("#status").textContent =
          "Échec de la sauvegarde. Vérifie les valeurs et le stockage local.";
      }
    };
}
function scheduledDay(i, a) {
  return Planning.date(i + "-" + a, iso(date(i * 7 + (a ? 4 : 1))));
}
function sportAdvice(a) {
  const today = iso(new Date()),
    planned = scheduledDay(w, a);
  const current = Planning.advice(today);
  return current.easy ? current : Planning.advice(planned);
}
function showPlan() {
  Planning.open({ log: { ...log }, onChange: render });
}
function settings(
  d = profile || defaults,
  a = log[id(0)] && !log[id(1)] ? 1 : 0,
) {
  return {
    shift: feedback().value,
    level: d.level,
    easy:
      sportAdvice(a).easy ||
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
function checkPlans(data, entries) {
  const out = {};
  for (const k of Object.keys(entries)) {
    const v = data?.[k] ?? settings(defaults);
    if (
      !["new", "regular", "trained"].includes(v.level) ||
      ["easy", "band", "ball"].some((x) => typeof v[x] !== "boolean")
    )
      throw Error();
    const shift = v.shift ?? 0,
      rating = v.rating ?? null;
    if (
      ![-2, -1, 0, 1, 2].includes(shift) ||
      ![null, 0, 1, 2, 3].includes(rating)
    )
      throw Error();
    if (v.wheel !== undefined && typeof v.wheel !== "boolean") throw Error();
    out[k] = {
      workout: checkedWorkout(v.workout),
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
try {
  const raw = localStorage.getItem(profileKey);
  if (raw) profile = clean(JSON.parse(raw));
  historyPlans = checkPlans(
    JSON.parse(localStorage.getItem(key + ".plans") || "{}"),
    log,
  );
} catch {
  warn.textContent =
    "Profil ou détails des séances illisibles. Vérifie ton profil.";
}
const blocked = () => profile?.pain || (+profile?.age > 0 && +profile.age < 18);
function plan(i = w, c = settings()) {
  const p = Math.floor(i / 13),
    light = (i % 13) % 4 === 3 || i % 13 === 12,
    t = Math.floor((i % 13) / 4);
  const offset = { new: -2, regular: 0, trained: 1 }[c.level];
  const rounds = light ? (p ? 2 : 1) : p ? 3 : 2;
  const shift = Math.min(light || c.easy ? 0 : 2, c.shift ?? 0);
  return {
    p,
    light,
    shift,
    rounds: Math.max(
      1,
      rounds - Number(c.easy) - Number(c.level === "new" && i < 4),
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
function config(a) {
  return historyPlans[id(a)] || settings(profile || defaults, a);
}
function useWheel(c) {
  const { light, shift } = plan(w, c);
  return c.wheel && c.level !== "new" && !light && !c.easy && shift >= 0;
}
function resistance(c) {
  const { light, shift } = plan(w, c);
  return light || c.easy || shift < 0 || c.level === "new"
    ? "light"
    : c.selected;
}
function equipment(a, c) {
  if (a) return c.ball ? "Ballon" : "Sans matériel";
  return (
    [
      useWheel(c) ? "Roue" : "",
      c.band ? "Bande " + bandName(resistance(c)) : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Sans matériel"
  );
}
function moves(a) {
  if (config(a).workout) return config(a).workout.moves;
  const c = config(a),
    { reps, hold, p, light } = plan(w, c);
  const list = routines[a].slice();
  if (!a && useWheel(c))
    list[2] = [
      "Roue à genoux",
      "À genoux sur un tapis, roue sous les épaules, serre les fessiers. Avance très peu, puis reviens sans creuser le dos. Si tu perds le contrôle, remplace par un enroulement inversé au sol. Arrête en cas de douleur.",
      4,
    ];
  if (!a && c.band)
    list[3] = [
      "Pont avec mini-bande",
      "Résistance " +
        bandName(resistance(c)) +
        ". Si elle est indisponible ou trop dure, fais le pont sans bande. Place la boucle au-dessus des genoux. Pieds au sol, maintiens les genoux alignés avec les pieds et lève le bassin sans cambrer.",
      2,
    ];
  if (a && c.ball)
    list[4] = [
      "Abdos sur ballon",
      "Assis sur un ballon de gym stable, pieds bien à plat et écartés, incline légèrement le buste en arrière. Respire trois fois puis redresse-toi. Reste près d’un appui stable.",
      3,
    ];
  if (c.level === "new") {
    if (!a)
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
  return list.map(([name, tip, type]) => ({
    name: String(name),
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
}
function summary(d) {
  if (d.pain || (+d.age > 0 && +d.age < 18))
    return (
      "Séances en pause. " +
      (d.pain
        ? "En cas de douleur ou de blessure, demande un avis médical avant de reprendre."
        : "Ce programme est conçu pour les adultes.")
    );
  const c = settings(d),
    { rounds, reps, hold } = plan(w, c);
  return (
    "S" +
    (w + 1) +
    " · " +
    rounds +
    (rounds > 1 ? " tours · " : " tour · ") +
    "" +
    reps +
    " par côté · gainage " +
    hold +
    " s. " +
    (c.easy
      ? "Volume réduit pour tenir compte des sorties ou de la fatigue. "
      : "") +
    "A · " +
    equipment(0, c) +
    " / B · " +
    equipment(1, c)
  );
}
function edit() {
  const d = profile || defaults;
  const fields = (keys) =>
    '<div class="fields">' +
    keys
      .map((k) => {
        const [label, min, max, step] = numeric[k];
        if (step !== 1)
          return `<label>${label}${decimalField(k, d[k], min, max)}</label>`;
        return `<label>${label}<input type="number" inputmode="numeric" min="${min}" max="${max}" step="${step}" name="${k}" value="${d[k]}" placeholder="Facultatif"></label>`;
      })
      .join("") +
    "</div>";
  const box = (k, label) =>
    `<label class="check"><input type="checkbox" name="${k}" ${d[k] ? "checked" : ""}>${label}</label>`;
  main.innerHTML = `<form id="profile"><div class="row"><h2>Mon profil</h2><small>Sur cet appareil</small></div>
 <p>Pour adultes. Tes réponses restent dans ce navigateur. Tu peux les modifier à tout moment.</p>
 <section><h3>Ta pratique</h3><label>Abdos et renforcement<select name="level"><option value="new">Je débute ou je reprends</option><option value="regular">Je pratique régulièrement</option><option value="trained">Je suis expérimenté</option></select></label>
 ${fields(["run", "bike"])}${box("fatigue", "Je ressens de la fatigue ou ma semaine est chargée")}${box("pain", "J’ai une douleur ou une blessure qui gêne les exercices")}
 <details><summary>Comment le volume est-il ajusté ?</summary><p>Un tour de moins (minimum un) et des séries plus courtes en cas de fatigue, dès 40 km de course, 4 sorties vélo ou 25 km et 2 sorties par semaine. Ce sont des repères indicatifs. La durée et l’intensité des sorties varient. Décoche la fatigue quand tu as récupéré.</p></details></section>
 <section><h3>Matériel disponible</h3><p>Ne coche rien pour travailler au poids du corps. Un tapis est facultatif.</p>${box("band", "Bandes élastiques en boucle · séance A")}
 <div id="elastic"><label>Résistances disponibles en kg<input type="text" name="bands" maxlength="150" value="${d.bands}" placeholder="Ex. 2,5 5 10 15"></label><p>Sépare les valeurs par des espaces. Les kg indiqués sont des repères. Si tes bandes sont classées par couleur, choisis simplement un niveau.</p>
 <label>Résistance choisie<select name="selected"></select></label><p>En reprise, en semaine allégée ou en cas de réduction de charge, utilise une bande légère ou fais le pont sans bande.</p></div>
 ${box("wheel", "Roue à abdos · séance A")}
 <div id="skill">${box("mastered", "Je maîtrise déjà la roue à genoux sans cambrer")}<p>La roue remplace l’enroulement inversé si tu pratiques régulièrement et maîtrises le geste. Elle reste de côté si le volume est réduit ou en semaine allégée.</p></div>${box("ball", "Grand ballon de gym · séance B")}</section>
 <section><h3>Repères personnels</h3><p>L’âge sert à vérifier que le programme s’adresse à toi. Taille et poids ne changent pas les exercices.</p>${fields(["age", "height", "weight"])}</section>
 <section><h3>Aperçu des séances à venir</h3><p aria-live="polite" id="effect"></p><button class="primary">Enregistrer mon profil</button></section></form>`;
  const form = /** @type {HTMLFormElement} */ (
    document.querySelector("#profile")
  );
  form.querySelector("select").value = d.level;
  const parts =
    /** @type {{wheel:HTMLInputElement,band:HTMLInputElement,bands:HTMLInputElement,selected:HTMLSelectElement}} */ ({
      wheel: form.querySelector("input[name=wheel]"),
      band: form.querySelector("input[name=band]"),
      bands: form.querySelector("input[name=bands]"),
      selected: form.querySelector("select[name=selected]"),
    });
  function gearFields() {
    document.getElementById("skill").hidden = !parts.wheel.checked;
    document.getElementById("elastic").hidden = !parts.band.checked;
    const input = parts.bands;
    input.setCustomValidity("");
    let values;
    try {
      values = weights(input.value);
    } catch {
      input.setCustomValidity(
        "Indique des kg positifs séparés par des espaces, par exemple 2,5 5 10.",
      );
      throw Error();
    }
    const current = parts.selected.value || d.selected;
    const options = [...Object.keys(strengths), ...values.map(String)];
    parts.selected.innerHTML = options
      .map((x) => `<option value="${x}">${bandName(x)}</option>`)
      .join("");
    parts.selected.value = options.includes(current) ? current : "light";
  }
  function read() {
    const values = decimalData(form);
    return clean(
      Object.fromEntries(
        Object.keys(defaults).map((k) => [
          k,
          typeof defaults[k] === "boolean" ? values.has(k) : values.get(k),
        ]),
      ),
    );
  }
  const refresh = () => {
    try {
      gearFields();
      document.querySelector("#effect").textContent = summary(read());
    } catch {
      document.querySelector("#effect").textContent =
        "Vérifie les valeurs saisies.";
    }
  };
  form.oninput = refresh;
  refresh();
  form.onsubmit = (e) => {
    e.preventDefault();
    try {
      const next = read();
      localStorage.setItem(profileKey, JSON.stringify(next));
      profile = next;
      go(0);
    } catch {
      warn.textContent =
        "Profil non enregistré. Vérifie les champs et le stockage local.";
      scrollTo(0, 0);
    }
  };
}
function go(t, i = w) {
  tab = t;
  w = i;
  render();
  scrollTo(0, 0);
}
function render() {
  document.querySelector("nav").innerHTML = [
    "Semaine",
    "Programme",
    "Suivi",
    "Profil",
  ]
    .map(
      (x, i) =>
        `<button class="${i === (tab === 4 ? 2 : tab) ? "on" : ""}" onclick="go(${i})">${x}</button>`,
    )
    .join("");
  if (tab === 4) return report();
  if (tab === 3) return edit();
  const { p, rounds, reps, hold, light } = plan(),
    n = Object.keys(log).length,
    a = log[id(0)] ? 1 : 0,
    finished = !!log[id(a)];
  if (tab === 0)
    main.innerHTML = `
 ${Session.banner()}<article class="intro"><div>${profile ? summary(profile) : "Personnalise tes séances selon ton niveau, tes sorties et ton matériel."}</div><button onclick="go(3)">${profile ? "Modifier" : "Créer mon profil"}</button></article>
 <div class="row"><button aria-label="Semaine précédente" onclick="go(0,w-1)" ${w ? "" : "disabled"}>‹</button><center><small>Semaine ${w + 1} / 52</small><h2>${fmt(date(w * 7))} – ${fmt(date(w * 7 + 6))}</h2></center><button aria-label="Semaine suivante" onclick="go(0,w+1)" ${w < 51 ? "" : "disabled"}>›</button></div>
 <div class="hero"><small>${finished ? "2 sur 2" : light ? "Semaine allégée" : "Séance " + (a ? "B" : "A")}</small><h1>${finished ? "Bravo, semaine validée !" : title(a)}</h1><div>${finished ? "Place à la récupération" : rounds + " tour" + (rounds > 1 ? "s" : "") + " · " + routines[a].length + " exercices"}</div><button class="primary" onclick="${finished ? "go(2)" : blocked() ? "go(3)" : "preview(" + a + ")"}">${finished ? "Voir mon suivi" : blocked() ? "Séances en pause" : "Voir la séance"} →</button></div>
 ${!finished ? coach() : ""}
 <div class="week">${Array.from({ length: 7 }, (_, i) => {
   let d = date(w * 7 + i),
     done = Object.values(log).includes(iso(d)),
     label = [0, 1]
       .filter((j) => scheduledDay(w, j) === iso(d))
       .map((j) => (j ? "B" : "A"))
       .join("+");
   return (
     '<div class="day ' +
     (done ? "done" : label ? "planned" : "") +
     (iso(d) === iso(new Date()) ? " today" : "") +
     '"><small>' +
     ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"][i] +
     "</small><b>" +
     d.getDate() +
     "</b><i>" +
     (done ? "✓" : label || "·") +
     "</i></div>"
   );
 }).join("")}</div>
 <div class="actions quick"><button onclick="showPlan()">Calendrier sportif</button><button onclick="Training.openLibrary()">Bibliothèque · 40 exercices</button></div>${sportAdvice(a).easy && !finished ? '<section class="coach">' + escapeMove(sportAdvice(a).reason) + "</section>" : ""}<div class="row"><h2>${phases[p]}</h2><small>Bloc 0${p + 1}</small></div>
 ${[0, 1].map((j) => `<article><div><small>${fmt(new Date(scheduledDay(w, j) + "T12:00"))} · ${j ? "B" : "A"}</small><h3>${title(j)}</h3><p>${log[id(j)] ? "✓ Réalisée le " + fmt(new Date(log[id(j)] + "T12:00")) : moves(j).length + " exercices · " + equipment(j, config(j))}</p></div><button onclick="preview(${j})">Détails</button></article>`).join("")}
 <p>Jours indicatifs. Garde au moins un jour complet entre A et B. Privilégie les jours de sortie facile.</p><button onclick="go(0,weekOf(new Date()))">Cette semaine</button>`;
  if (tab === 1)
    main.innerHTML = `<div class="row"><h2>Ton année 2027</h2></div><button class="primary" onclick="showPlan()">Ouvrir le calendrier sportif</button><p>Du 4 janvier au 31 décembre, deux séances par semaine. Les 1ᵉʳ, 2 et 3 janvier, découvre les mouvements à ton rythme. La dernière séance tombe le vendredi 31 décembre.</p>
 ${phases.map((name, i) => `<article class="${i === p ? "active" : ""}"><div><small>Sem. ${13 * i + 1} – ${13 * i + 13}</small><h3>${name}</h3><p>${["Apprends à respirer sous tension.", "Progresse jusqu’à trois tours si tu gardes une bonne technique.", "Ralentis les mouvements alternés. Marque une pause de 2 s.", "Garde le contrôle sur des séries plus longues."][i]}</p></div><button onclick="go(0,${i * 13})">Bloc ${i + 1}</button></article>`).join("")}
 <section><h3>Choisir une semaine</h3><br><select onchange="go(0,+this.value)">${Array.from({ length: 52 }, (_, i) => `<option value="${i}" ${w === i ? "selected" : ""}>S${i + 1} · ${fmt(date(i * 7))} ${plan(i).light ? "· Allégée" : ""}</option>`).join("")}</select><p>Dans chaque bloc, les semaines 4, 8, 12 et 13 sont allégées pour récupérer et faire le bilan. Si deux répétitions de plus semblent impossibles, reprends la dose précédente. En semaine de compétition, retire un tour ou repose-toi. Ne double pas une séance manquée.</p></section>
 <section><h3>Pour des abdos plus visibles</h3><p>Ces exercices renforcent le tronc. Ils ne permettent pas de choisir où tu perds du gras. Conserve tes sorties, complète si possible par du renforcement du corps entier et veille à la récupération. Privilégie des repas équilibrés et suffisamment d’énergie pour tes sorties longues.</p><p>Chaque mois, compare ta technique, ton aisance et, si tu le souhaites, ton tour de taille dans les mêmes conditions.</p><a href="https://pubmed.ncbi.nlm.nih.gov/21804427/">Étude sur les exercices abdominaux</a></section>`;
  if (tab === 2)
    main.innerHTML = `<div class="row"><h2>Mon suivi</h2><button class="primary" onclick="go(4)">Bilan mensuel</button></div><section><h2>Ta progression</h2><p>Courbes, mesures, objectifs, tests et photos</p><button class="primary" onclick="Progress.open({log,measures,stats:Training.stats()})">Ouvrir le tableau de bord</button></section><section><h2>${n} / 104 séances</h2><progress max="104" value="${n}"></progress><p>${n ? "Historique par date de réalisation" : "Valide ta première séance pour la retrouver ici."}</p></section>
 <section><h3>Mes données</h3><button onclick="Planning.open({log:{...log},onChange:render,importer:true})">Importer depuis Garmin</button><p>L’export contient tes mesures mensuelles, tes ressentis, les dates et les réglages des séances réalisées. Le profil, le calendrier, les objectifs, les tests et les repères par exercice sont inclus. Sauvegarde les photos séparément depuis le journal. Un profil déjà présent est conservé à l’import. Les visiteurs ont leur propre historique. Sur un appareil partagé, toute personne utilisant le même navigateur peut voir tes données. Le JSON est un fichier lisible sans mot de passe. Ne le dépose pas sur GitHub. Exporte régulièrement une copie privée, notamment avant de changer de téléphone ou de vider les données du site. L’import ajoute les séances manquantes et garde les dates déjà présentes.</p><div class="actions"><button class="primary" onclick="downloadLog()">Exporter JSON</button><label class="btn">Importer JSON<input hidden type="file" accept=".json,application/json" onchange="restore(this)"></label></div><small id="offline"></small></section>
 ${Object.entries(log)
   .sort((a, b) => b[1].localeCompare(a[1]))
   .map(([k, v]) => {
     let [i, j] = k.split("-").map(Number);
     return `<article><div><small>${fmt(new Date(v + "T12:00"))} · S${i + 1}</small><h3>${title(j)}</h3><p>${feelings[historyPlans[k]?.rating] || "Sans avis"}</p></div><button onclick="w=${i};modal.showModal();finish(${j})">Modifier</button></article>`;
   })
   .join("")}`;
  if (tab === 2 && navigator.serviceWorker)
    navigator.serviceWorker.ready.then(() => {
      let el = document.querySelector("#offline");
      if (el) el.textContent = "Mode hors ligne prêt";
    });
}
function escapeMove(value) {
  const el = document.createElement("span");
  el.textContent = String(value);
  return el.innerHTML.replaceAll('"', "&quot;");
}
function illustration(name) {
  return (
    Training.demo(name) ||
    `<tempo-demo move="${escapeMove(name)}"></tempo-demo>`
  );
}
function checkedWorkout(raw) {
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
      [name, dose, tip].some((x) => typeof x !== "string" || x.length > 1600) ||
      !Number.isInteger(seconds) ||
      seconds < 0 ||
      seconds > 600
    )
      throw Error();
    return { name, dose, tip, seconds };
  });
  return { rounds: raw.rounds, moves };
}
function preview(a) {
  if (blocked() && !log[id(a)]) return go(3);
  modal.innerHTML = `<small>S${w + 1} · ${config(a).workout?.rounds ?? plan(w, config(a)).rounds} tour(s)</small><h2>${title(a)}</h2><p>2 min de marche sur place et de mobilisations douces. Repos de 30 s entre exercices, 60 s entre tours. Respire et arrête si tu ressens une douleur. Ouvre un exercice pour voir le geste.</p>${moves(
    a,
  )
    .map(
      (m) =>
        `<details><summary>${escapeMove(m.name)} <span>${escapeMove(m.dose)}</span></summary>${illustration(m.name)}<p>${escapeMove(m.tip)}</p></details>`,
    )
    .join(
      "",
    )}<div class="actions">${log[id(a)] ? "" : `<details class="guide" style="width:100%"><summary>Guidage et mode mains libres</summary><label><input id="voice" type="checkbox"> Annonces vocales</label><label><input id="signal" type="checkbox"> Bips de fin</label><label><input id="auto" type="checkbox"> Enchaîner les répétitions au temps</label><p>Durée indicative de 4 secondes par répétition. Garde ton rythme. En quittant l’écran, la séance se met en pause.</p></details><button class="primary" onclick="adapt(${a})">Adapter ma séance</button><button onclick="start(${a})">Démarrer</button>`}<button onclick="finish(${a})">${log[id(a)] ? "Date et ressenti" : "Déjà faite"}</button><button onclick="modal.close()">Fermer</button></div>`;
  modal.showModal();
  modal.scrollTop = 0;
}
function adapt(a) {
  modal.close();
  Training.prepare(moves(a), plan(w, config(a)).rounds, (chosen) =>
    Session.start(a, chosen.moves, chosen.rounds),
  );
}
function start(a) {
  Session.start(a, moves(a), plan(w, config(a)).rounds);
}
function finish(a, completed = null) {
  const today = iso(new Date());
  modal.innerHTML = `<h2>${title(a)}</h2><p>Date de réalisation · semaine ${w + 1}</p><form><input aria-label="Date de réalisation" type="date" required min="2027-01-01" max="${today < "2028" ? today : "2027-12-31"}" value="${log[id(a)] || today}">
 <fieldset><legend>Ton ressenti sur cette séance&nbsp;?</legend>
 ${feelings.map((label, i) => `<label class="choice"><input type="radio" name="rating" value="${i}" ${historyPlans[id(a)]?.rating === i ? "checked" : ""}>${label}</label>`).join("")}</fieldset>
 <p id="impact" aria-live="polite">Avis facultatif. Sans réponse, le réglage est conservé.</p>
 <details><summary>Comment ça marche ?</summary><p>Un cran modifie les séries de 1 répétition et le gainage de 3 secondes. Les avis se cumulent dans une limite de deux crans de chaque côté. Le minimum est de 3 répétitions et 10 secondes. Les hausses sont suspendues en semaine allégée ou chargée.</p></details><div class="actions"><button class="primary">Enregistrer</button><button type="button" onclick="modal.close()">Annuler</button>${log[id(a)] ? '<button type="button" id="undo">Décocher la séance</button>' : ""}</div></form>`;
  modal.scrollTop = 0;
  const form = modal.querySelector("form");
  function impact() {
    const v = String(new FormData(form).get("rating") ?? "");
    if (v !== "")
      modal.querySelector("#impact").textContent =
        [
          "Un cran de plus",
          "Même réglage",
          "Un cran de moins",
          "Deux crans de moins",
        ][+v] + " pour la suite, dans les limites du programme.";
  }
  form.onchange = impact;
  impact();
  if (log[id(a)])
    document.getElementById("undo").onclick = () => {
      if (confirm("Retirer cette séance de ton historique ?")) {
        delete historyPlans[id(a)];
        delete log[id(a)];
        save();
        modal.close();
      }
    };
  modal.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const value = String(new FormData(form).get("rating") ?? "");
    historyPlans[id(a)] = {
      ...(completed?.config || config(a)),
      workout: completed ? checkedWorkout(completed) : config(a).workout,
      rating: value === "" ? null : +value,
    };
    log[id(a)] = modal.querySelector("input").value;
    Session.complete(a);
    save();
    modal.close();
    if (completed) Training.review(completed.moves);
  };
}
function downloadLog() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify({
          tempo2027: log,
          plans: historyPlans,
          training: Training.exportData(),
          progress: Progress.exportData(),
          planning: Planning.exportData(),
          measures,
          profile,
        }),
      ],
      { type: "application/json" },
    ),
  );
  link.download = "tempo-" + iso(new Date()) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
async function restore(input) {
  try {
    let file = JSON.parse(await input.files[0].text()),
      data = file.tempo2027;
    if (!valid(data)) throw Error();
    const restoredProfile = file.profile ? clean(file.profile) : null;
    const plans = checkPlans(file.plans, data),
      next = checkedMeasures(file.measures);
    for (const [m, row] of Object.entries(measures))
      next[m] = { ...next[m], ...row };
    if (file.training) Training.importData(file.training);
    if (file.progress) Progress.importData(file.progress);
    if (file.planning) Planning.importData(file.planning);
    localStorage.setItem(key + ".months", JSON.stringify(next));
    measures = next;
    if (restoredProfile && !profile) {
      localStorage.setItem(profileKey, JSON.stringify(restoredProfile));
      profile = restoredProfile;
    }
    historyPlans = { ...plans, ...historyPlans };
    log = { ...data, ...log };
    save();
    alert("Import terminé.");
  } catch {
    alert("Fichier Tempo invalide.");
  }
}
render();
if (navigator.serviceWorker && location.protocol !== "file:") {
  const sw = navigator.serviceWorker;
  const checkButton = /** @type {HTMLButtonElement} */ (
    document.getElementById("checkUpdate")
  );
  const info = document.getElementById("updateInfo");
  const refreshButton = document.getElementById("applyUpdate");
  const version = document.getElementById("version").dataset.version;
  function compareVersion() {
    if (!sw.controller) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      channel.port1.close();
      if (event.data === version) {
        if (info.textContent === "Installation en cours…")
          info.textContent = "Tempo est à jour.";
        return;
      }
      info.textContent =
        "Une mise à jour est prête. Termine ta séance avant de recharger.";
      refreshButton.hidden = false;
      checkButton.hidden = true;
    };
    sw.controller.postMessage("tempo-version", [channel.port2]);
  }
  refreshButton.onclick = () => location.reload();
  sw.addEventListener("controllerchange", compareVersion);
  const registration = sw.register("./sw.js", { updateViaCache: "none" });
  registration
    .then(compareVersion)
    .catch(() => (warn.textContent = "Mode hors ligne indisponible."));
  async function check(manual) {
    if (checkButton.disabled || checkButton.hidden) return;
    checkButton.disabled = true;
    if (manual) info.textContent = "Vérification en cours…";
    try {
      const reg = await registration;
      if (!reg.installing) await reg.update();
      const candidate = reg.installing || reg.waiting;
      if (candidate) {
        if (manual) info.textContent = "Installation en cours…";
        candidate.addEventListener("statechange", () => {
          if (candidate.state === "redundant" && manual)
            info.textContent = "Échec de la mise à jour. Réessaie en ligne.";
          if (candidate.state === "activated") compareVersion();
        });
      } else if (manual) info.textContent = "Tempo est à jour.";
      compareVersion();
    } catch {
      if (manual)
        info.textContent = "Vérification impossible. Réessaie en ligne.";
    } finally {
      checkButton.disabled = false;
    }
  }
  checkButton.onclick = () => check(true);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check(false);
  });
  window.addEventListener("online", () => check(false));
}
