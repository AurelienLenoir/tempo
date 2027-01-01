// @ts-check
/* Tableau de bord autonome Tempo. Les photos restent dans IndexedDB, hors exportData(). */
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
  /** @type {HTMLDialogElement|null} */ let dialog = null;
  /** @type {{log:Record<string,string>,measures:Record<string,{kg?:number,cm?:number}>,stats:any}} */
  let context = { log: {}, measures: {}, stats: {} };
  let range = 30,
    metric = "kg",
    tab = "overview";
  /** @type {HTMLElement|null} */ let status = null;
  let photoGeneration = 0;
  /** @type {string[]} */ let photoURLs = [];
  function el(tag, text = "", cls = "") {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function button(text, action, cls = "") {
    const n = document.createElement("button");
    n.type = "button";
    n.textContent = text;
    n.className = cls;
    n.onclick = action;
    return n;
  }
  function say(text) {
    if (status) status.textContent = text;
  }
  const number = (x) =>
    Number(x).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const dateLabel = (x) =>
    new Date(x + "T12:00:00").toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  function section(title) {
    const n = el("section", "", "pg-card");
    n.append(el("h3", title));
    return n;
  }
  function input(label, type = "text", value = "", min = "", max = "") {
    const wrap = el("label", label, "pg-field"),
      field = document.createElement("input");
    field.type = type;
    field.value = String(value);
    field.required = true;
    if (type === "number") {
      field.type = "text";
      field.pattern = "[0-9]+([.,][0-9]+)?";
      field.min = min;
      field.max = max;
      field.step = "any";
      field.inputMode = "decimal";
    }
    if (type === "date") field.max = day();
    if (type === "text") field.maxLength = 100;
    wrap.append(field);
    return { wrap, field };
  }
  function fieldRow(fields) {
    const r = el("div", "", "pg-fields");
    fields.forEach((x) => r.append(x.wrap));
    return r;
  }
  function submit(form, label, action) {
    const b = document.createElement("button");
    b.type = "submit";
    b.textContent = label;
    b.className = "pg-primary";
    form.append(b);
    form.onsubmit = (e) => {
      e.preventDefault();
      try {
        for (const field of form.querySelectorAll("input[inputmode=decimal]")) {
          if (!field.value) continue;
          field.value = field.value.replace(",", ".");
          const x = Number(field.value);
          if (
            !Number.isFinite(x) ||
            x < Number(field.min) ||
            x > Number(field.max) ||
            (field.step === "1" && !Number.isInteger(x)) ||
            (field.step === "0.1" && !Number.isInteger(x * 10))
          )
            throw Error("Vérifie les valeurs et la précision des mesures.");
        }
        action();
      } catch (err) {
        say(err instanceof Error ? err.message : "Enregistrement impossible.");
      }
    };
  }
  function allEntries() {
    const legacy = Object.entries(context.measures)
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
  function sessionDates() {
    return Object.values(context.log).filter(validDate);
  }
  function latest(name) {
    return allEntries()
      .filter((x) => finite(x[name], 0.1, 500))
      .at(-1)?.[name];
  }
  function sessionsStats() {
    const raw = context.stats;
    const sessions = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.sessions)
        ? raw.sessions
        : [];
    return sessions.filter((x) => x && typeof x === "object");
  }
  function rangeStart() {
    const d = new Date(day() + "T12:00:00");
    d.setDate(d.getDate() - (range - 1));
    return d.toISOString().slice(0, 10);
  }
  function overview(parent) {
    const head = el("div", "", "pg-summary");
    const dates = sessionDates();
    const items = [
      ["Séances validées", String(dates.length)],
      [
        "Dernier poids",
        latest("kg") == null ? "—" : number(latest("kg")) + " kg",
      ],
      [
        "Tour de taille",
        latest("cm") == null ? "—" : number(latest("cm")) + " cm",
      ],
    ];
    items.forEach(([label, value]) => {
      const box = el("div");
      box.append(el("span", label), el("b", value));
      head.append(box);
    });
    parent.append(head);
    const chart = section("Ta progression dans le temps");
    const controls = el("div", "", "pg-controls");
    const select = document.createElement("select");
    select.setAttribute("aria-label", "Mesure de la courbe");
    [
      ["kg", "Poids · kg"],
      ["cm", "Tour de taille · cm"],
      ["sessions", "Séances validées"],
    ].forEach(([value, label]) => {
      const o = document.createElement("option");
      o.value = value;
      o.textContent = label;
      select.append(o);
    });
    select.value = metric;
    select.onchange = () => {
      metric = select.value;
      render();
    };
    controls.append(select);
    const ranges = el("div", "", "pg-ranges");
    [
      [7, "7 j"],
      [30, "30 j"],
      [90, "90 j"],
      [365, "1 an"],
    ].forEach(([value, label]) => {
      const b = button(
        String(label),
        () => {
          range = Number(value);
          render();
        },
        range === value ? "pg-selected" : "",
      );
      b.setAttribute("aria-pressed", String(range === value));
      ranges.append(b);
    });
    controls.append(ranges);
    chart.append(controls);
    /** @type {{date:string,value:number}[]} */ let points = [];
    if (metric === "sessions") {
      const count = {};
      dates.forEach((d) => (count[d] = (count[d] || 0) + 1));
      points = Object.entries(count).map(([date, value]) => ({
        date,
        value: Number(value),
      }));
    } else {
      const grouped = {};
      allEntries()
        .filter((x) => x[metric] !== undefined)
        .forEach((x) => {
          (grouped[x.date] ||= []).push(x[metric]);
        });
      points = Object.entries(grouped).map(([date, values]) => ({
        date,
        value: values.reduce((a, b) => a + b, 0) / values.length,
      }));
    }
    points.sort((a, b) => a.date.localeCompare(b.date));
    const visible = points.filter(
      (p) => p.date >= rangeStart() && p.date <= day(),
    );
    chart.append(
      el(
        "p",
        metric === "kg"
          ? "Chaque point représente la moyenne du jour. Le trait orange suit la moyenne mobile sur 7 jours calendaires, avec les mesures disponibles."
          : metric === "cm"
            ? "Les saisies d’une même journée sont moyennées."
            : "Nombre de séances validées chaque jour.",
        "pg-muted",
      ),
    );
    if (!visible.length)
      chart.append(
        el(
          "p",
          "Aucune donnée sur cette période. Ajoute une mesure ou élargis la période.",
          "pg-empty",
        ),
      );
    else {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 640 220");
      svg.setAttribute("role", "img");
      svg.setAttribute(
        "aria-label",
        `${select.selectedOptions[0].textContent} : ${visible.length} journées, de ${number(Math.min(...visible.map((p) => p.value)))} à ${number(Math.max(...visible.map((p) => p.value)))}`,
      );
      const avg = visible.map((p) => {
        const cutoff = new Date(p.date + "T12:00:00");
        cutoff.setDate(cutoff.getDate() - 6);
        const rows = points.filter(
          (q) =>
            q.date >= cutoff.toISOString().slice(0, 10) && q.date <= p.date,
        );
        return {
          date: p.date,
          value: rows.reduce((s, q) => s + q.value, 0) / rows.length,
        };
      });
      const values = [...visible, ...(metric === "kg" ? avg : [])].map(
          (p) => p.value,
        ),
        lo = Math.min(...values),
        hi = Math.max(...values),
        span = hi - lo || 1;
      const start = Date.parse(rangeStart() + "T12:00:00"),
        end = Date.parse(day() + "T12:00:00"),
        x = (d) =>
          40 +
          ((Date.parse(d + "T12:00:00") - start) / (end - start || 1)) * 560,
        y = (v) => 180 - ((v - lo) / span) * 140;
      for (let i = 0; i < 3; i++) {
        const line = document.createElementNS(svg.namespaceURI, "line");
        line.setAttribute("x1", "40");
        line.setAttribute("x2", "610");
        line.setAttribute("y1", String(40 + i * 70));
        line.setAttribute("y2", String(40 + i * 70));
        line.setAttribute("class", "pg-gridline");
        svg.append(line);
      }
      const draw = (rows, cls) => {
        const line = document.createElementNS(svg.namespaceURI, "polyline");
        line.setAttribute(
          "points",
          rows.map((p) => `${x(p.date)},${y(p.value)}`).join(" "),
        );
        line.setAttribute("class", cls);
        svg.append(line);
      };
      draw(visible, "pg-line");
      if (metric === "kg") draw(avg, "pg-average");
      visible.forEach((p) => {
        const dot = document.createElementNS(svg.namespaceURI, "circle");
        dot.setAttribute("cx", String(x(p.date)));
        dot.setAttribute("cy", String(y(p.value)));
        dot.setAttribute("r", "4");
        dot.setAttribute("class", "pg-dot");
        const title = document.createElementNS(svg.namespaceURI, "title");
        title.textContent = `${dateLabel(p.date)} : ${number(p.value)}`;
        dot.append(title);
        svg.append(dot);
      });
      chart.append(svg);
      const caption = el("div", "", "pg-chart-caption");
      caption.append(
        el("span", dateLabel(rangeStart())),
        el(
          "span",
          `${number(lo)} – ${number(hi)} ${metric === "kg" ? "kg" : metric === "cm" ? "cm" : "séances"}`,
        ),
        el("span", dateLabel(day())),
      );
      chart.append(caption);
      const detail = document.createElement("details");
      detail.append(el("summary", "Voir les valeurs de la courbe"));
      const list = el("ul", "", "pg-values");
      visible.forEach((p) =>
        list.append(
          el(
            "li",
            `${dateLabel(p.date)} · ${number(p.value)}${metric === "kg" ? ` · moyenne 7 j : ${number(avg.find((a) => a.date === p.date).value)}` : ""}`,
          ),
        ),
      );
      detail.append(list);
      chart.append(detail);
    }
    parent.append(chart);
    const badges = section("Des étapes à célébrer");
    const badgeGrid = el("div", "", "pg-badges");
    const activeMonths = new Set(dates.map((d) => d.slice(0, 7))).size;
    [
      ["Premier pas", dates.length >= 1, "1 séance"],
      ["Prendre le rythme", dates.length >= 10, "10 séances"],
      ["La régularité", dates.length >= 50, "50 séances"],
      ["Au fil des mois", activeMonths >= 3, "3 mois actifs"],
      ["À ton écoute", allEntries().length >= 5, "5 mesures"],
      ["Repère mensuel", data.tests.length >= 1, "1 test"],
    ].forEach(([name, earned, condition]) => {
      const badge = el("div", "", earned ? "pg-badge pg-earned" : "pg-badge");
      badge.append(
        el("b", `${earned ? "✓" : "○"} ${name}`),
        el("span", String(condition)),
      );
      badgeGrid.append(badge);
    });
    badges.append(badgeGrid);
    parent.append(badges);
    const records = section("Tes records personnels");
    if (!data.tests.length)
      records.append(
        el(
          "p",
          "Enregistre un premier test pour établir tes repères.",
          "pg-muted",
        ),
      );
    else {
      for (const [name, label, unit] of [
        ["plank", "Planche", "s"],
        ["pushups", "Pompes", "rép."],
        ["balance", "Équilibre sur un pied", "s"],
      ]) {
        const best = data.tests.reduce((a, b) => (a[name] >= b[name] ? a : b));
        records.append(
          el(
            "p",
            `${label} · ${number(best[name])} ${unit} · ${dateLabel(best.date)}`,
          ),
        );
      }
    }
    const training = sessionsStats();
    if (training.length)
      records.append(
        el(
          "p",
          `${training.length} séances détaillées dans ton carnet d’entraînement.`,
          "pg-muted",
        ),
      );
    if (Number.isInteger(context.stats?.sessions))
      records.append(
        el(
          "p",
          `${context.stats.sessions} bilans d’entraînement enregistrés. Les validations de séances figurent dans le compteur principal.`,
          "pg-muted",
        ),
      );
    if (Array.isArray(context.stats?.records))
      context.stats.records.forEach((r) => {
        if (
          r &&
          typeof r.name === "string" &&
          finite(r.best) &&
          ["seconds", "reps"].includes(r.unit) &&
          typeof r.resistance === "string" &&
          validDate(r.date)
        )
          records.append(
            el(
              "p",
              `${r.name} · ${number(r.best)} ${r.unit === "seconds" ? "s" : "rép."} · ${r.resistance || "Sans résistance"} · ${dateLabel(r.date)}`,
            ),
          );
      });
    if (Array.isArray(context.stats?.progression))
      context.stats.progression.forEach((p) => {
        if (p && typeof p.name === "string" && typeof p.message === "string")
          records.append(el("p", `${p.name} · ${p.message}`, "pg-muted"));
      });
    parent.append(records);
  }
  function measurements(parent) {
    const box = section("Ajouter une mesure");
    box.append(
      el(
        "p",
        "Plusieurs saisies sont possibles le même jour. Pour comparer, garde autant que possible les mêmes conditions.",
        "pg-muted",
      ),
    );
    const form = document.createElement("form"),
      date = input("Date", "date", day()),
      kg = input("Poids · kg", "number", "", "0.1", "500"),
      cm = input("Tour de taille · cm", "number", "", "0.1", "500");
    kg.field.required = false;
    cm.field.required = false;
    kg.field.step = cm.field.step = "0.1";
    form.append(fieldRow([date, kg, cm]));
    submit(form, "Enregistrer", () => {
      if (!kg.field.value && !cm.field.value)
        throw Error("Renseigne au moins une mesure.");
      persist({
        ...data,
        entries: [
          ...data.entries,
          {
            id: uid(),
            date: date.field.value,
            ...(kg.field.value ? { kg: Number(kg.field.value) } : {}),
            ...(cm.field.value ? { cm: Number(cm.field.value) } : {}),
          },
        ],
      });
      render();
      say("Mesure enregistrée.");
    });
    box.append(form);
    parent.append(box);
    const history = section("Toutes tes mesures");
    const list = el("div", "", "pg-history");
    allEntries()
      .slice()
      .reverse()
      .forEach((x) => {
        const row = el("div", "", "pg-history-row");
        row.append(
          el(
            "span",
            `${dateLabel(x.date)} · ${x.kg !== undefined ? number(x.kg) + " kg" : ""}${x.kg !== undefined && x.cm !== undefined ? " · " : ""}${x.cm !== undefined ? number(x.cm) + " cm" : ""}`,
          ),
        );
        row.append(
          el(
            "small",
            x.id.startsWith("legacy-") ? "Suivi mensuel" : "Saisie détaillée",
          ),
        );
        list.append(row);
      });
    if (!allEntries().length)
      list.append(
        el("p", "Tes premières mesures apparaîtront ici.", "pg-muted"),
      );
    history.append(list);
    parent.append(history);
  }
  function goals(parent) {
    const box = section("Un objectif à ton rythme");
    box.append(
      el(
        "p",
        "Choisis un repère concret : séances, endurance, mobilité ou une mesure. Les objectifs peuvent monter ou descendre.",
        "pg-muted",
      ),
    );
    const form = document.createElement("form"),
      name = input("Nom", "text"),
      unit = input("Unité", "text"),
      start = input("Départ", "number", "", "0", "100000"),
      target = input("Cible", "number", "", "0", "100000"),
      current = input("Valeur actuelle", "number", "", "0", "100000");
    unit.field.required = false;
    unit.field.maxLength = 20;
    name.field.placeholder = "Ex. Séances ce mois-ci";
    form.append(fieldRow([name, unit]), fieldRow([start, target, current]));
    submit(form, "Créer mon objectif", () => {
      persist({
        ...data,
        goals: [
          ...data.goals,
          {
            id: uid(),
            name: name.field.value.trim(),
            unit: unit.field.value.trim(),
            start: +start.field.value,
            target: +target.field.value,
            current: +current.field.value,
          },
        ],
      });
      render();
      say("Objectif créé.");
    });
    box.append(form);
    parent.append(box);
    data.goals.forEach((g) => {
      const card = section(g.name),
        ratio = Math.max(
          0,
          Math.min(1, (g.current - g.start) / (g.target - g.start)),
        );
      card.append(
        el(
          "p",
          `${number(g.current)} / ${number(g.target)} ${g.unit} · ${Math.round(ratio * 100)} %`,
        ),
      );
      const bar = document.createElement("progress");
      bar.max = 1;
      bar.value = ratio;
      bar.setAttribute("aria-label", g.name);
      card.append(
        bar,
        el("p", `Départ : ${number(g.start)} ${g.unit}`, "pg-muted"),
      );
      const f = document.createElement("form"),
        value = input(
          "Mettre à jour",
          "number",
          String(g.current),
          "0",
          "100000",
        );
      f.append(value.wrap);
      submit(f, "Actualiser", () => {
        persist({
          ...data,
          goals: data.goals.map((x) =>
            x.id === g.id ? { ...x, current: +value.field.value } : x,
          ),
        });
        render();
        say("Objectif actualisé.");
      });
      card.append(f);
      parent.append(card);
    });
  }
  function tests(parent) {
    const box = section("Ton rendez-vous mensuel");
    box.append(
      el(
        "p",
        "Compare les mêmes variantes et conditions, sans chercher l’épuisement. Arrête en cas de douleur. Une nouvelle saisie conserve les précédentes.",
        "pg-muted",
      ),
    );
    const latestTest = data.tests
      .slice()
      .sort((a, b) => a.date.localeCompare(b.date))
      .at(-1);
    box.append(
      el(
        "p",
        latestTest
          ? `Dernier test : ${dateLabel(latestTest.date)}${latestTest.date.slice(0, 7) === day().slice(0, 7) ? " · repère du mois enregistré" : " · nouveau repère mensuel disponible"}`
          : "Ton premier test établit ton point de départ.",
        "pg-callout",
      ),
    );
    const form = document.createElement("form"),
      date = input("Date", "date", day()),
      plank = input("Planche · secondes", "number", "", "0", "7200"),
      pushups = input("Pompes · répétitions", "number", "", "0", "1000"),
      balance = input(
        "Équilibre sur un pied · secondes",
        "number",
        "",
        "0",
        "7200",
      );
    pushups.field.step = "1";
    form.append(fieldRow([date, plank, pushups, balance]));
    submit(form, "Enregistrer le test", () => {
      persist({
        ...data,
        tests: [
          ...data.tests,
          {
            id: uid(),
            date: date.field.value,
            plank: +plank.field.value,
            pushups: +pushups.field.value,
            balance: +balance.field.value,
          },
        ],
      });
      render();
      say("Test enregistré.");
    });
    box.append(form);
    parent.append(box);
    const history = section("Tes repères précédents");
    data.tests
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .forEach((t) =>
        history.append(
          el(
            "p",
            `${dateLabel(t.date)} · Planche ${number(t.plank)} s · Pompes ${number(t.pushups)} · Équilibre ${number(t.balance)} s`,
          ),
        ),
      );
    if (!data.tests.length)
      history.append(el("p", "Aucun test pour le moment.", "pg-muted"));
    parent.append(history);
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
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function blobData(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(Error("Lecture photo impossible."));
      r.readAsDataURL(blob);
    });
  }
  async function photos(parent, generation) {
    const box = section("Ton journal photo privé");
    box.append(
      el(
        "p",
        "Les photos restent sur cet appareil, dans ce navigateur. Elles ne sont ni envoyées ni incluses dans la sauvegarde générale. Le stockage local peut être effacé : sauvegarde-les séparément.",
        "pg-muted",
      ),
    );
    const form = document.createElement("form"),
      date = input("Date", "date", day()),
      file = input("Photo · JPEG, PNG ou WebP, 10 Mo max.", "file");
    file.field.accept = "image/jpeg,image/png,image/webp";
    form.append(fieldRow([date, file]));
    submit(form, "Ajouter au journal", () => {
      const f = file.field.files?.[0];
      if (
        !f ||
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 10 * 1024 * 1024
      )
        throw Error("Choisis une photo JPEG, PNG ou WebP de moins de 10 Mo.");
      photoWrite([{ id: uid(), date: date.field.value, blob: f }])
        .then(() => {
          render();
          say("Photo conservée sur cet appareil.");
        })
        .catch((e) => say(e.message));
    });
    box.append(form);
    const actions = el("div", "", "pg-controls");
    actions.append(
      button("Sauvegarder les photos", async () => {
        try {
          const rows = await photoRead();
          const saved = await Promise.all(
            rows.map(async (x) => ({
              id: x.id,
              date: x.date,
              image: await blobData(x.blob),
            })),
          );
          download(
            new Blob([JSON.stringify({ tempoPhotos: 1, photos: saved })], {
              type: "application/json",
            }),
            `tempo-photos-${day()}.json`,
          );
          say(
            "Sauvegarde photo créée. Ce fichier contient tes images privées.",
          );
        } catch (e) {
          say(e.message);
        }
      }),
    );
    const restore = input("Restaurer une sauvegarde photo", "file");
    restore.field.required = false;
    restore.field.accept = "application/json,.json";
    restore.field.onchange = async () => {
      try {
        const f = restore.field.files?.[0];
        if (!f) return;
        if (f.size > 150 * 1024 * 1024)
          throw Error("Sauvegarde trop volumineuse (150 Mo maximum).");
        const raw = JSON.parse(await f.text());
        if (
          raw.tempoPhotos !== 1 ||
          !Array.isArray(raw.photos) ||
          raw.photos.length > 500
        )
          throw Error("Sauvegarde photo invalide.");
        const rows = await Promise.all(
          raw.photos.map(async (x) => {
            if (
              !short(x.id) ||
              !validDate(x.date) ||
              typeof x.image !== "string" ||
              !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
                x.image,
              ) ||
              x.image.length > 14 * 1024 * 1024
            )
              throw Error("Photo de sauvegarde invalide.");
            const [meta, base64] = x.image.split(","),
              binary = atob(base64),
              bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0)),
              blob = new Blob([bytes], {
                type: meta.slice(5, meta.indexOf(";")),
              });
            if (blob.size > 10 * 1024 * 1024)
              throw Error("Photo trop volumineuse.");
            return { id: x.id, date: x.date, blob };
          }),
        );
        await photoWrite(rows);
        render();
        say("Photos restaurées.");
      } catch (e) {
        say(e.message);
      }
    };
    actions.append(restore.wrap);
    box.append(actions);
    parent.append(box);
    const gallery = section("Comparer deux moments");
    parent.append(gallery);
    try {
      const rows = (await photoRead()).sort((a, b) =>
        a.date.localeCompare(b.date),
      );
      if (generation !== photoGeneration || !dialog?.open) return;
      if (!rows.length) {
        gallery.append(
          el(
            "p",
            "Ajoute une première photo. Elle apparaîtra uniquement ici.",
            "pg-empty",
          ),
        );
        return;
      }
      const comparison = el("div", "", "pg-comparison");
      [0, Math.max(0, rows.length - 1)].forEach((initial) => {
        const cell = el("div"),
          select = document.createElement("select");
        select.setAttribute(
          "aria-label",
          comparison.childElementCount ? "Photo après" : "Photo avant",
        );
        rows.forEach((p, i) => {
          const o = document.createElement("option");
          o.value = String(i);
          o.textContent = `${dateLabel(p.date)} · photo ${i + 1}`;
          select.append(o);
        });
        select.value = String(initial);
        const img = document.createElement("img");
        img.loading = "lazy";
        const update = () => {
          const row = rows[+select.value],
            url = URL.createObjectURL(row.blob);
          photoURLs.push(url);
          img.src = url;
          img.alt = `Photo personnelle du ${dateLabel(row.date)}`;
        };
        select.onchange = update;
        update();
        cell.append(select, img);
        comparison.append(cell);
      });
      gallery.append(
        comparison,
        el(
          "p",
          "Les cadrages et la lumière peuvent changer la perception. Ces photos sont des repères personnels.",
          "pg-muted",
        ),
      );
    } catch (e) {
      if (generation === photoGeneration)
        gallery.append(el("p", e.message, "pg-error"));
    }
  }
  function render() {
    if (!dialog) return;
    photoGeneration++;
    photoURLs.forEach((u) => URL.revokeObjectURL(u));
    photoURLs = [];
    dialog.replaceChildren();
    const header = el("div", "", "pg-header"),
      intro = el("div");
    intro.append(
      el("p", "TEMPO · À TON RYTHME", "pg-eyebrow"),
      el("h2", "Ta progression"),
    );
    header.append(
      intro,
      button("Fermer", () => dialog.close(), "pg-close"),
    );
    dialog.append(header);
    const nav = el("div", "", "pg-nav");
    nav.setAttribute("role", "navigation");
    nav.setAttribute("aria-label", "Sections de progression");
    [
      ["overview", "Vue d’ensemble"],
      ["measurements", "Mesures"],
      ["goals", "Objectifs"],
      ["tests", "Tests"],
      ["photos", "Photos"],
    ].forEach(([id, label]) => {
      const b = button(
        label,
        () => {
          tab = id;
          render();
        },
        tab === id ? "pg-selected" : "",
      );
      if (tab === id) b.setAttribute("aria-current", "page");
      nav.append(b);
    });
    dialog.append(nav);
    status = el("p", storageWarning, "pg-status");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    dialog.append(status);
    const body = el("div", "", "pg-body");
    dialog.append(body);
    if (tab === "overview") overview(body);
    else if (tab === "measurements") measurements(body);
    else if (tab === "goals") goals(body);
    else if (tab === "tests") tests(body);
    else void photos(body, photoGeneration);
  }
  return {
    open(options = {}) {
      context = {
        log: options.log && typeof options.log === "object" ? options.log : {},
        measures:
          options.measures && typeof options.measures === "object"
            ? options.measures
            : {},
        stats: options.stats || {},
      };
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.className = "pg-dialog";
        dialog.setAttribute("aria-label", "Tableau de bord de progression");
        dialog.addEventListener("close", () => {
          photoGeneration++;
          photoURLs.forEach((u) => URL.revokeObjectURL(u));
          photoURLs = [];
        });
        document.body.append(dialog);
      }
      if (!dialog.open) dialog.showModal();
      render();
    },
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
      if (dialog?.open) render();
      return true;
    },
  };
})();
