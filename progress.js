/* Onglet Progrès : mesures, objectifs, tests, photos. Les photos restent dans IndexedDB, hors exportData(). */
const Progress = (() => {
  /** @typedef {{id:string,date:string,kg?:number,cm?:number}} Measure */
  /** @typedef {{id:string,name:string,unit:string,start:number,target:number,current:number}} Goal */
  /** @typedef {{id:string,date:string,plank:number,pushups:number,balance:number}} Test */
  /** @typedef {{version:1,entries:Measure[],goals:Goal[],tests:Test[]}} Data */
  /** @type {Data} */
  let data = { version: 1, entries: [], goals: [], tests: [] };
  const key = "tempo.progress.v11";
  let storageWarning = "";
  const day = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const uid = () =>
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const validDate = (x) =>
    typeof x === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    !Number.isNaN(Date.parse(x + "T12:00:00")) &&
    new Date(x + "T12:00:00").toISOString().slice(0, 10) === x;
  const finite = (x, min = 0, max = 100000) =>
    typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
  const short = (x) => typeof x === "string" && x.length > 0 && x.length <= 100;
  /** @returns {Data} */
  function validate(raw) {
    if (
      !raw ||
      typeof raw !== "object" ||
      raw.version !== 1 ||
      !Array.isArray(raw.entries) ||
      !Array.isArray(raw.goals) ||
      !Array.isArray(raw.tests) ||
      raw.entries.length > 20000 ||
      raw.goals.length > 100 ||
      raw.tests.length > 2000
    )
      throw Error("Sauvegarde de progression invalide.");
    const entries = raw.entries.map((x) => {
      if (
        !x ||
        !short(x.id) ||
        !validDate(x.date) ||
        (x.kg === undefined && x.cm === undefined) ||
        (x.kg !== undefined && !finite(x.kg, 0.1, 500)) ||
        (x.cm !== undefined && !finite(x.cm, 0.1, 500))
      )
        throw Error("Mesure invalide.");
      return {
        id: x.id,
        date: x.date,
        ...(x.kg === undefined ? {} : { kg: x.kg }),
        ...(x.cm === undefined ? {} : { cm: x.cm }),
      };
    });
    const goals = raw.goals.map((x) => {
      if (
        !x ||
        !short(x.id) ||
        !short(x.name) ||
        typeof x.unit !== "string" ||
        x.unit.length > 20 ||
        !finite(x.start) ||
        !finite(x.target) ||
        !finite(x.current) ||
        x.start === x.target
      )
        throw Error("Objectif invalide.");
      return {
        id: x.id,
        name: x.name,
        unit: x.unit,
        start: x.start,
        target: x.target,
        current: x.current,
      };
    });
    const tests = raw.tests.map((x) => {
      if (
        !x ||
        !short(x.id) ||
        !validDate(x.date) ||
        !finite(x.plank, 0, 7200) ||
        !finite(x.pushups, 0, 1000) ||
        !Number.isInteger(x.pushups) ||
        !finite(x.balance, 0, 7200)
      )
        throw Error("Test invalide.");
      return {
        id: x.id,
        date: x.date,
        plank: x.plank,
        pushups: x.pushups,
        balance: x.balance,
      };
    });
    for (const list of [entries, goals, tests])
      if (new Set(list.map((x) => x.id)).size !== list.length)
        throw Error("Identifiants en double.");
    return { version: 1, entries, goals, tests };
  }
  try {
    const saved = localStorage.getItem(key);
    if (saved) data = validate(JSON.parse(saved));
  } catch {
    storageWarning =
      "Progression locale inaccessible ou invalide. Tu peux importer une sauvegarde.";
  }
  function persist(next) {
    const checked = validate(next);
    localStorage.setItem(key, JSON.stringify(checked));
    data = checked;
    storageWarning = "";
  }
  function allEntries() {
    const legacy = Object.entries(Core.state.measures)
      .filter(
        ([m, v]) => /^([0-9]|1[01])$/.test(m) && v && typeof v === "object",
      )
      .map(([m, v]) => ({
        id: "legacy-" + m,
        date: `2027-${String(+m + 1).padStart(2, "0")}-01`,
        ...(finite(v.kg, 0.1, 500) ? { kg: v.kg } : {}),
        ...(finite(v.cm, 0.1, 500) ? { cm: v.cm } : {}),
      }));
    return [...legacy, ...data.entries].sort((a, b) =>
      a.date.localeCompare(b.date),
    );
  }
  /** @returns {Promise<IDBDatabase>} */
  function db() {
    return new Promise((resolve, reject) => {
      if (!globalThis.indexedDB) {
        reject(Error("Le stockage photo est indisponible sur ce navigateur."));
        return;
      }
      const r = indexedDB.open("tempo-private-photos", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("photos", { keyPath: "id" });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () =>
        reject(Error("Impossible d’ouvrir le journal photo privé."));
      r.onblocked = () =>
        reject(
          Error("Ferme les autres onglets Tempo pour ouvrir le journal photo."),
        );
    });
  }
  async function photoRead() {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction("photos", "readonly"),
        r = tx.objectStore("photos").getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(Error("Lecture des photos impossible."));
      tx.oncomplete = () => database.close();
    });
  }
  async function photoWrite(rows) {
    const database = await db();
    return new Promise((resolve, reject) => {
      const tx = database.transaction("photos", "readwrite");
      rows.forEach((x) => {
        const store = tx.objectStore("photos"),
          existing = store.get(x.id);
        existing.onsuccess = () => {
          if (!existing.result) store.add(x);
        };
      });
      tx.oncomplete = () => {
        database.close();
        resolve(undefined);
      };
      tx.onerror = () => {
        database.close();
        reject(
          Error(
            "Enregistrement photo impossible. Vérifie l’espace disponible.",
          ),
        );
      };
      tx.onabort = () => reject(Error("Enregistrement photo interrompu."));
    });
  }
  function blobData(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(Error("Lecture photo impossible."));
      r.readAsDataURL(blob);
    });
  }
  const METRICS = { kg: "Poids", cm: "Tour de taille" };
  const RANGES = [
    [30, "1 mois"],
    [90, "3 mois"],
    [365, "1 an"],
  ];
  let metric = "kg",
    range = 90;
  const store = (next) => {
    try {
      persist(next);
      return true;
    } catch {
      UI.toast(
        "Enregistrement impossible. Vérifie les valeurs et l’espace disponible.",
      );
      return false;
    }
  };
  const series = (name) => {
    /** @type {Map<string, number[]>} */ const days = new Map();
    for (const x of allEntries())
      if (x[name] !== undefined)
        days.set(x.date, [...(days.get(x.date) || []), x[name]]);
    return [...days].map(([date, v]) => ({
      date,
      value: v.reduce((a, b) => a + b, 0) / v.length,
    }));
  };
  const time = (p) => Date.parse(p.date + "T12:00:00Z") / 864e5;
  /** Moyenne où une mesure pèse deux fois moins chaque semaine : un jour isolé bouge peu la courbe. */
  function trend(points) {
    let sum = 0,
      weight = 0;
    return points.map((p, i) => {
      const keep = i ? 0.5 ** ((time(p) - time(points[i - 1])) / 7) : 0;
      sum = sum * keep + p.value;
      weight = weight * keep + 1;
      return { date: p.date, value: sum / weight };
    });
  }
  /** Rythme par semaine : pente des mesures brutes sur 4 semaines, car la courbe lissée a du retard.
      null sous 4 mesures ou 3 semaines d’écart. */
  function pace(points) {
    const today = time({ date: day() });
    const recent = points.filter(
      (p) => time(p) > today - 29 && time(p) <= today,
    );
    if (recent.length < 4 || time(recent.at(-1)) - time(recent[0]) < 20)
      return null;
    const mean = (f) => recent.reduce((a, p) => a + f(p), 0) / recent.length;
    const t = mean(time),
      v = mean((p) => p.value);
    return (
      (7 * mean((p) => (time(p) - t) * (p.value - v))) /
      mean((p) => (time(p) - t) ** 2)
    );
  }
  const latest = (name) => series(name).at(-1)?.value;
  const signed = (x, unit) =>
    (x > 0 ? "+" : x < 0 ? "−" : "±") +
    UI.number(Math.abs(Math.round(x * 10) / 10)) +
    " " +
    unit;
  /** @param {HTMLElement} root */
  function page(root) {
    const redraw = () => page(root);
    const done = Object.keys(Core.state.log).length,
      total = Core.sessions().length;
    root.replaceChildren(
      h("header", { class: "page-head" }, h("h1", {}, "Progrès")),
      h(
        "section",
        { class: "card pad" },
        h(
          "div",
          { class: "figure" },
          h("b", {}, String(done)),
          h(
            "span",
            {},
            (done > 1 ? "séances faites sur " : "séance faite sur ") + total,
          ),
        ),
        year(),
      ),
      chartCard(redraw),
      goalsCard(redraw),
      UI.group(
        "",
        UI.row("Historique", "Toutes tes séances", openHistory),
        UI.row("Records et badges", "", openRecords),
        UI.row("Test du mois", "Planche, pompes, équilibre", () => openTests()),
        UI.row("Photos", "Gardées sur ce téléphone", openPhotos),
      ),
    );
  }
  function year() {
    const current = Core.weekOf(new Date());
    return h(
      "div",
      {
        class: "year",
        role: "img",
        "aria-label": "Séances faites, semaine par semaine",
      },
      Core.PHASES.map((name, p) =>
        h(
          "div",
          {},
          h("span", {}, name),
          h(
            "div",
            { class: "year-row" },
            Array.from({ length: 13 }, (_, i) => {
              const week = p * 13 + i,
                box = UI.slashes(
                  Core.slots(week).map((a) =>
                    Core.isDone(week, a) ? "on" : "",
                  ),
                );
              if (week === current) box.classList.add("now");
              return box;
            }),
          ),
        ),
      ),
    );
  }
  function chartCard(redraw) {
    const all = series(metric),
      last = all.at(-1);
    const since = new Date();
    since.setDate(since.getDate() - range + 1);
    const from = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, "0")}-${String(since.getDate()).padStart(2, "0")}`;
    const visible = (p) => p.date >= from && p.date <= day();
    const shown = all.filter(visible),
      rate = pace(all);
    return h(
      "section",
      { class: "card pad" },
      UI.segmented(
        "Mesure",
        Object.entries(METRICS),
        metric,
        (v) => ((metric = v), redraw()),
      ),
      last
        ? h(
            "div",
            { class: "figure" },
            h("b", {}, UI.number(last.value)),
            h(
              "span",
              {},
              metric,
              all.length > 1 &&
                h(
                  "small",
                  {},
                  `${signed(last.value - all[0].value, metric)} depuis le ${UI.shortDay(all[0].date)}`,
                ),
            ),
          )
        : h(
            "p",
            { class: "muted" },
            metric === "kg"
              ? "Ajoute ton poids pour suivre son évolution."
              : "Le tour de taille est le meilleur repère pour le ventre. Mesure-le au niveau du nombril.",
          ),
      all.length > 1 &&
        h(
          "p",
          { class: "pace" },
          rate === null
            ? h(
                "span",
                { class: "muted" },
                "Ton rythme s’affichera avec 4 mesures étalées sur les 4 dernières semaines.",
              )
            : [
                h(
                  "b",
                  {},
                  Math.abs(rate) < 0.05
                    ? "Stable"
                    : `${signed(rate, metric)} par semaine`,
                ),
                h("span", { class: "muted" }, " depuis 4 semaines"),
              ],
        ),
      shown.length > 1 && chart(shown, trend(all).filter(visible)),
      all.length > 1 &&
        shown.length < 2 &&
        h("p", { class: "muted" }, "Pas assez de mesures sur cette période."),
      all.length > 1 &&
        UI.segmented("Période", RANGES, range, (v) => ((range = v), redraw())),
      h(
        "div",
        { class: "actions" },
        UI.button("Ajouter une mesure", () => addMeasure(redraw), "primary"),
        all.length > 0 &&
          UI.button("Voir les mesures", () => openMeasures(redraw)),
      ),
    );
  }
  /** Points : les mesures. Ligne : leur tendance. */
  function chart(points, smooth) {
    const W = 320,
      H = 130,
      values = points.map((p) => p.value);
    const lo = Math.min(...values),
      hi = Math.max(...values),
      // Au moins 2 kg ou 2 cm de haut : une petite variation ne remplit pas le graphique.
      all = [...values, ...smooth.map((p) => p.value)],
      bottom = Math.min(...all),
      top = Math.max(...all),
      span = Math.max(2, top - bottom),
      ceiling = (top + bottom + span) / 2;
    const first = time(points[0]),
      end = points.at(-1);
    const x = (p) => 6 + ((time(p) - first) / (time(end) - first)) * (W - 12);
    const y = (p) => 10 + ((ceiling - p.value) / span) * (H - 20);
    const line = smooth
      .map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`)
      .join(" ");
    const radius = points.length > 60 ? 1.6 : 2.6;
    const dots = points
      .map(
        (p) =>
          `<circle cx="${x(p).toFixed(1)}" cy="${y(p).toFixed(1)}" r="${radius}"/>`,
      )
      .join("");
    const box = h("figure", { class: "chart" });
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tendance : de ${UI.number(smooth[0].value)} à ${UI.number(smooth.at(-1).value)} ${metric}"><polygon points="6,${H} ${line} ${W - 6},${H}"/>${dots}<polyline points="${line}"/></svg>`;
    box.append(
      h(
        "figcaption",
        {},
        h("span", {}, UI.shortDay(points[0].date)),
        h("span", {}, `${UI.number(lo)} à ${UI.number(hi)} ${metric}`),
        h("span", {}, UI.shortDay(end.date)),
      ),
      h(
        "div",
        { class: "legend" },
        h("span", {}, h("i", { class: "key-line" }), "Tendance"),
        h("span", {}, h("i", { class: "key-dot" }), "Mesures"),
      ),
    );
    return box;
  }
  function addMeasure(done) {
    const date = UI.input("date", day(), { max: day(), required: true });
    const kg = UI.decimal("", {
      placeholder: latest("kg") ? UI.number(latest("kg")) : "72,5",
    });
    const cm = UI.decimal("", {
      placeholder: latest("cm") ? UI.number(latest("cm")) : "85",
    });
    const s = UI.sheet({
      title: "Nouvelle mesure",
      body: [
        h(
          "div",
          { class: "two" },
          UI.field("Poids (kg)", kg),
          UI.field("Tour de taille (cm)", cm),
        ),
        UI.field("Date", date),
        h(
          "p",
          { class: "muted" },
          "Remplis une seule case si tu veux. Mesure-toi le matin, dans les mêmes conditions.",
        ),
      ],
      footer: UI.button(
        "Enregistrer",
        () => {
          const a = UI.readDecimal(kg, 0.1, 500),
            b = UI.readDecimal(cm, 0.1, 500);
          if (Number.isNaN(a) || Number.isNaN(b))
            return UI.toast(
              "Vérifie les valeurs, avec une décimale au maximum.",
            );
          if (a === null && b === null)
            return UI.toast("Remplis au moins une mesure.");
          if (!validDate(date.value) || date.value > day())
            return UI.toast("Choisis une date passée ou aujourd’hui.");
          if (
            !store({
              ...data,
              entries: [
                ...data.entries,
                {
                  id: uid(),
                  date: date.value,
                  ...(a === null ? {} : { kg: a }),
                  ...(b === null ? {} : { cm: b }),
                },
              ],
            })
          )
            return;
          if (b === null) metric = "kg";
          if (a === null) metric = "cm";
          s.close();
          done();
        },
        "primary",
      ),
    });
  }
  const removable = (label, sub, remove) =>
    h(
      "div",
      { class: "row" },
      h("span", { class: "row-text" }, h("b", {}, label), h("small", {}, sub)),
      remove && UI.iconButton("close", "Supprimer, " + label, remove),
    );
  function openMeasures(done) {
    const list = h("div", { class: "card rows" });
    const draw = () =>
      list.replaceChildren(
        ...allEntries()
          .reverse()
          .map((x) => {
            const label = [
              x.kg !== undefined && UI.number(x.kg) + " kg",
              x.cm !== undefined && UI.number(x.cm) + " cm",
            ]
              .filter(Boolean)
              .join(" · ");
            const legacy = x.id.startsWith("legacy-");
            return removable(
              label,
              legacy
                ? "Bilan de " + UI.day(x.date, { month: "long" }).toLowerCase()
                : UI.day(x.date),
              legacy
                ? null
                : async () => {
                    if (
                      !(await UI.confirm(
                        "Supprimer cette mesure ?",
                        label,
                        "Supprimer",
                        true,
                      ))
                    )
                      return;
                    if (
                      store({
                        ...data,
                        entries: data.entries.filter((e) => e.id !== x.id),
                      })
                    )
                      draw();
                  },
            );
          }),
      );
    draw();
    UI.sheet({ title: "Mesures", kind: "tall", body: list, onclose: done });
  }
  /** Un objectif de poids ou de tour de taille suit la dernière mesure. */
  const goalMetric = (g) =>
    Object.keys(METRICS).find((k) => METRICS[k] === g.name && k === g.unit);
  function goalsCard(redraw) {
    return h(
      "section",
      { class: "group" },
      h(
        "div",
        { class: "split" },
        h("h2", {}, "Objectifs"),
        UI.button(
          [UI.icon("plus"), "Ajouter"],
          () => editGoal(null, redraw),
          "small",
        ),
      ),
      data.goals.length
        ? h(
            "div",
            { class: "card rows" },
            data.goals.map((g) => {
              const current = latest(goalMetric(g)) ?? g.current;
              const ratio = Math.max(
                0,
                Math.min(1, (current - g.start) / (g.target - g.start)),
              );
              const row = UI.row(
                g.name,
                `${UI.number(current)} → ${UI.number(g.target)} ${g.unit}`,
                () => editGoal(g, redraw),
                Math.round(ratio * 100) + " %",
              );
              row
                .querySelector(".row-text")
                .append(
                  h(
                    "span",
                    { class: "meter" },
                    h("i", { style: `width:${ratio * 100}%` }),
                  ),
                );
              return row;
            }),
          )
        : h(
            "p",
            { class: "muted" },
            "Fixe une cible, par exemple un tour de taille.",
          ),
    );
  }
  function editGoal(goal, done) {
    let type = goal ? goalMetric(goal) || "other" : "cm";
    const fields = h("div", { class: "stack" });
    const name = UI.input("text", goal?.name || "", { maxlength: 100 }),
      unit = UI.input("text", goal?.unit || "", {
        maxlength: 20,
        placeholder: "s, rép., km",
      });
    const start = UI.decimal(goal?.start ?? ""),
      target = UI.decimal(goal?.target ?? ""),
      current = UI.decimal(goal?.current ?? "");
    const draw = () => {
      const auto = type !== "other";
      if (auto && !goal)
        start.value = latest(type) == null ? "" : UI.number(latest(type));
      fields.replaceChildren(
        ...(auto
          ? []
          : [
              h(
                "div",
                { class: "two" },
                UI.field("Nom", name),
                UI.field("Unité", unit),
              ),
            ]),
        h(
          "div",
          { class: "two" },
          UI.field(auto ? `Départ (${type})` : "Départ", start),
          UI.field(auto ? `Cible (${type})` : "Cible", target),
        ),
        ...(auto
          ? [
              h(
                "p",
                { class: "muted" },
                "L’avancement suit ta dernière mesure.",
              ),
            ]
          : goal
            ? [UI.field("Valeur actuelle", current)]
            : []),
      );
    };
    draw();
    const s = UI.sheet({
      title: goal ? goal.name : "Nouvel objectif",
      body: [
        !goal &&
          UI.segmented(
            "Objectif",
            [
              ["cm", "Tour de taille"],
              ["kg", "Poids"],
              ["other", "Autre"],
            ],
            type,
            (v) => ((type = v), draw()),
          ),
        fields,
      ],
      footer: [
        UI.button(
          "Enregistrer",
          () => {
            const a = UI.readDecimal(start, 0, 100000, 3),
              b = UI.readDecimal(target, 0, 100000, 3);
            const c =
              type === "other" && goal
                ? UI.readDecimal(current, 0, 100000, 3)
                : (goal?.current ?? a);
            if ([a, b, c].some((v) => v === null || Number.isNaN(v)))
              return UI.toast("Vérifie le départ et la cible.");
            if (a === b)
              return UI.toast("La cible doit être différente du départ.");
            const label = type === "other" ? name.value.trim() : METRICS[type];
            if (!label) return UI.toast("Donne un nom à ton objectif.");
            const next = {
              id: goal?.id || uid(),
              name: label,
              unit: type === "other" ? unit.value.trim() : type,
              start: a,
              target: b,
              current: c,
            };
            if (
              !store({
                ...data,
                goals: goal
                  ? data.goals.map((g) => (g.id === goal.id ? next : g))
                  : [...data.goals, next],
              })
            )
              return;
            s.close();
            done();
          },
          "primary",
        ),
        goal &&
          UI.button(
            "Supprimer",
            () => {
              if (
                !store({
                  ...data,
                  goals: data.goals.filter((g) => g.id !== goal.id),
                })
              )
                return;
              s.close();
              done();
            },
            "danger-text",
          ),
      ],
    });
  }
  function openHistory() {
    const rows = Object.entries(Core.state.log)
      .sort((a, b) => b[1].localeCompare(a[1]))
      .map(([id, date]) => {
        const [week, a] = id.split("-").map(Number);
        return UI.row(
          Core.title(week, a),
          UI.day(date),
          () => (s.close(), App.openSession(week, a)),
          Core.FEELINGS[Core.state.plans[id]?.rating] || "",
        );
      });
    const s = UI.sheet({
      title: "Historique",
      kind: "tall",
      body: rows.length
        ? h("div", { class: "card rows" }, rows)
        : h("p", { class: "muted" }, "Ta première séance apparaîtra ici."),
    });
  }
  function openRecords() {
    const dates = Object.values(Core.state.log),
      months = new Set(dates.map((d) => d.slice(0, 7))).size,
      stats = Training.stats();
    const badges = [
      ["Premier pas", dates.length >= 1, "1 séance"],
      ["Prendre le rythme", dates.length >= 10, "10 séances"],
      ["La régularité", dates.length >= 50, "50 séances"],
      ["Au fil des mois", months >= 3, "3 mois actifs"],
      ["À ton écoute", allEntries().length >= 5, "5 mesures"],
      ["Repère mensuel", data.tests.length >= 1, "1 test"],
    ];
    const best = [
      ["plank", "Planche", "s"],
      ["pushups", "Pompes", "rép."],
      ["balance", "Équilibre", "s"],
    ]
      .map(([k, label, unit]) => {
        const top = data.tests.reduce(
          (a, b) => (!a || b[k] > a[k] ? b : a),
          null,
        );
        return (
          top &&
          removable(
            `${label} · ${UI.number(top[k])} ${unit}`,
            "Test du " + UI.shortDay(top.date),
          )
        );
      })
      .filter(Boolean);
    const tiers = [
      ...new Map(
        Core.programMoves()
          .map((name) => Tiers.info(name))
          .filter(Boolean)
          .map((t) => [t.id, t]),
      ).values(),
    ].map((t) =>
      h(
        "div",
        { class: "row" },
        h("span", { class: "row-text" }, h("b", {}, t.title)),
        h("span", { class: "row-value" }, `${t.rank} sur ${t.size}`),
      ),
    );
    const moves = stats.records.map((r) =>
      removable(
        `${Names.of(r.name)} · ${r.best} ${r.unit === "seconds" ? "s" : "rép."}`,
        `Total sur une séance · ${r.resistance} · ${UI.shortDay(r.date.slice(0, 10))}`,
      ),
    );
    UI.sheet({
      title: "Records et badges",
      kind: "tall",
      body: [
        h(
          "div",
          { class: "badges" },
          badges.map(([name, won, how]) =>
            h(
              "div",
              { class: won ? "won" : "" },
              UI.slashes(won ? ["on", "on", "on"] : ["", "", ""]),
              h("b", {}, name),
              h("small", {}, how),
            ),
          ),
        ),
        tiers.length > 0 && UI.group("Paliers", tiers),
        best.length || moves.length
          ? UI.group("Records", best, moves)
          : h(
              "p",
              { class: "muted" },
              "Tes records viendront des tests du mois et du détail noté après une séance.",
            ),
      ],
    });
  }
  function openTests() {
    const date = UI.input("date", day(), { max: day() });
    const f = Object.fromEntries(
      ["plank", "pushups", "balance"].map((k) => [k, UI.decimal("")]),
    );
    const past = data.tests
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date));
    const s = UI.sheet({
      title: "Test du mois",
      kind: "tall",
      body: [
        h(
          "p",
          { class: "muted" },
          "Garde les mêmes variantes chaque mois et arrête avant que la posture se dégrade.",
        ),
        UI.field("Planche (secondes)", f.plank),
        UI.field("Pompes (répétitions)", f.pushups),
        UI.field("Équilibre sur un pied (secondes)", f.balance),
        UI.field("Date", date),
        past.length > 0 &&
          UI.group(
            "Tests précédents",
            past.map((t) =>
              removable(
                UI.day(t.date),
                `Planche ${UI.number(t.plank)} s · Pompes ${t.pushups} · Équilibre ${UI.number(t.balance)} s`,
              ),
            ),
          ),
      ],
      footer: UI.button(
        "Enregistrer le test",
        () => {
          const v = {
            plank: UI.readDecimal(f.plank, 0, 7200),
            pushups: UI.readDecimal(f.pushups, 0, 1000),
            balance: UI.readDecimal(f.balance, 0, 7200),
          };
          if (
            Object.values(v).some((x) => x === null || Number.isNaN(x)) ||
            !Number.isInteger(v.pushups)
          )
            return UI.toast("Remplis les trois résultats.");
          if (!validDate(date.value) || date.value > day())
            return UI.toast("Choisis une date passée ou aujourd’hui.");
          if (
            !store({
              ...data,
              tests: [...data.tests, { id: uid(), date: date.value, ...v }],
            })
          )
            return;
          s.close();
          setTimeout(() => UI.toast("Test enregistré."), 200);
        },
        "primary",
      ),
    });
  }
  async function readBackup(file) {
    if (file.size > 150 * 1024 * 1024)
      throw Error("Sauvegarde trop volumineuse (150 Mo maximum).");
    const raw = JSON.parse(await file.text());
    if (
      raw.tempoPhotos !== 1 ||
      !Array.isArray(raw.photos) ||
      raw.photos.length > 500
    )
      throw Error("Ce fichier n’est pas une sauvegarde photo.");
    return raw.photos.map((x) => {
      if (
        !short(x.id) ||
        !validDate(x.date) ||
        typeof x.image !== "string" ||
        x.image.length > 14 * 1024 * 1024 ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.image)
      )
        throw Error("Une photo de la sauvegarde est invalide.");
      const [meta, base64] = x.image.split(",");
      return {
        id: x.id,
        date: x.date,
        blob: new Blob(
          [Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))],
          { type: meta.slice(5, meta.indexOf(";")) },
        ),
      };
    });
  }
  function openPhotos() {
    /** @type {string[]} */ let urls = [];
    const free = () => (
      urls.forEach((u) => URL.revokeObjectURL(u)),
      (urls = [])
    );
    const gallery = h("div", { class: "stack" });
    const attempt = async (action, message) => {
      try {
        await action();
        if (message) UI.toast(message);
      } catch (e) {
        UI.toast(e instanceof SyntaxError ? "Fichier illisible." : e.message);
      }
    };
    const picture = (row) => {
      const url = URL.createObjectURL(row.blob);
      urls.push(url);
      return h("img", { src: url, alt: "Photo du " + UI.day(row.date) });
    };
    const draw = async () => {
      const rows = (await photoRead()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );
      free();
      if (!rows.length)
        return gallery.replaceChildren(
          h(
            "p",
            { class: "muted" },
            "Prends une première photo de face, puis une par mois avec la même lumière.",
          ),
        );
      gallery.replaceChildren(
        h(
          "div",
          { class: "compare" },
          [0, rows.length - 1]
            .slice(0, rows.length > 1 ? 2 : 1)
            .map((start, side) => {
              const frame = h("div", { class: "frame" }, picture(rows[start]));
              const pick = h(
                "select",
                {
                  "aria-label": side ? "Photo après" : "Photo avant",
                  onchange: () =>
                    frame.replaceChildren(picture(rows[+pick.value])),
                },
                rows.map((r, i) =>
                  h(
                    "option",
                    { value: i },
                    UI.shortDay(r.date) +
                      (rows.filter((q) => q.date === r.date).length > 1
                        ? ` (${i + 1})`
                        : ""),
                  ),
                ),
              );
              pick.value = String(start);
              return h("div", {}, pick, frame);
            }),
        ),
      );
    };
    const filePicker = (accept, run) => {
      const input = UI.input("file", undefined, { accept, hidden: true });
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) run(file);
        input.value = "";
      };
      return input;
    };
    const add = filePicker("image/jpeg,image/png,image/webp", (file) =>
      attempt(async () => {
        if (
          !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
          file.size > 10 * 1024 * 1024
        )
          throw Error("Choisis une photo JPEG, PNG ou WebP de moins de 10 Mo.");
        const taken = new Date(file.lastModified),
          date = `${taken.getFullYear()}-${String(taken.getMonth() + 1).padStart(2, "0")}-${String(taken.getDate()).padStart(2, "0")}`;
        await photoWrite([
          {
            id: uid(),
            date: validDate(date) && date <= day() ? date : day(),
            blob: file,
          },
        ]);
        await draw();
      }, "Photo ajoutée."),
    );
    const restore = filePicker("application/json,.json", (file) =>
      attempt(
        async () => (await photoWrite(await readBackup(file)), await draw()),
        "Photos restaurées.",
      ),
    );
    UI.sheet({
      title: "Photos",
      kind: "tall",
      onclose: free,
      body: [
        gallery,
        add,
        restore,
        UI.group(
          "",
          UI.row(
            "Sauvegarder les photos",
            "À faire avant de changer de téléphone",
            () =>
              attempt(async () => {
                const photos = await Promise.all(
                  (await photoRead()).map(async (x) => ({
                    id: x.id,
                    date: x.date,
                    image: await blobData(x.blob),
                  })),
                );
                if (!photos.length) throw Error("Aucune photo à sauvegarder.");
                UI.download(
                  JSON.stringify({ tempoPhotos: 1, photos }),
                  `tempo-photos-${day()}.json`,
                  "application/json",
                );
              }),
          ),
          UI.row(
            "Restaurer les photos",
            "Depuis un fichier de sauvegarde",
            () => restore.click(),
          ),
        ),
        h(
          "p",
          { class: "muted small" },
          "Les photos restent sur ce téléphone. Elles ne font pas partie de la sauvegarde générale.",
        ),
      ],
      footer: UI.button("Ajouter une photo", () => add.click(), "primary"),
    });
    void attempt(draw);
  }
  return {
    page,
    exportData() {
      return JSON.parse(JSON.stringify(data));
    },
    importData(raw) {
      const incoming = validate(raw);
      // Fusion additive : une sauvegarde plus ancienne ne retire aucune saisie locale.
      const merge = (existing, added) => {
        const result = existing.slice();
        const signature = (row) =>
          JSON.stringify(
            Object.fromEntries(Object.entries(row).filter(([k]) => k !== "id")),
          );
        for (const row of added) {
          if (result.some((x) => signature(x) === signature(row))) continue;
          result.push(
            result.some((x) => x.id === row.id) ? { ...row, id: uid() } : row,
          );
        }
        return result;
      };
      persist({
        version: 1,
        entries: merge(data.entries, incoming.entries),
        goals: merge(data.goals, incoming.goals),
        tests: merge(data.tests, incoming.tests),
      });
      return true;
    },
  };
})();
