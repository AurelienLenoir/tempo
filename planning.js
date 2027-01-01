// @ts-check
/** Calendrier sportif Tempo. Script classique, sans dépendance. */
const Planning = (() => {
  /** @typedef {'run'|'bike'|'strength'|'other'} Sport */
  /** @typedef {{id:string,date:string,title:string,sport:Sport,kind:'session'|'race'|'activity'|'recovery',minutes:number,intensity:number,distanceKm:number,done:boolean,source:string}} Entry */
  /** @typedef {{moves:Record<string,string>,events:Entry[],fatigue:{date:string,level:number,sleep:number,pain:boolean}}} State */
  const KEY = "tempo.2027.planning.v12";
  /** @type {State} */
  let state = {
    moves: {},
    events: [],
    fatigue: { date: "", level: 0, sleep: 8, pain: false },
  };
  /** @type {Record<string,string>} */
  let log = {};
  let changed = () => {};
  /** @type {HTMLDialogElement|null} */
  let dialog = null;
  /** @type {HTMLElement|null} */
  let body = null;
  /** @type {HTMLElement|null} */
  let status = null;
  const today = () => iso(new Date());
  let month = today().slice(0, 7),
    view = "calendar";
  const sports = {
    run: "Course",
    bike: "Vélo",
    strength: "Renforcement",
    other: "Autre",
  };
  /** @param {Date} d */
  function iso(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  /** @param {unknown} s @returns {s is string} */
  function validDate(s) {
    return (
      typeof s === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(s) &&
      iso(new Date(s + "T12:00:00")) === s
    );
  }
  /** @param {string} s @param {number} n */
  function addDays(s, n) {
    const d = new Date(s + "T12:00:00");
    d.setDate(d.getDate() + n);
    return iso(d);
  }
  /** @param {string} s */
  function fmt(s) {
    return new Date(s + "T12:00:00").toLocaleDateString("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }
  /** @param {unknown} x @param {number} min @param {number} max */
  function number(x, min, max) {
    return typeof x === "number" && Number.isFinite(x) && x >= min && x <= max;
  }
  /** @param {unknown} data @returns {State} */
  function validate(data) {
    if (!data || typeof data !== "object") throw Error("Sauvegarde invalide.");
    const d = /** @type {State} */ (data);
    if (
      !d.moves ||
      typeof d.moves !== "object" ||
      Array.isArray(d.moves) ||
      !Array.isArray(d.events) ||
      d.events.length > 3000
    )
      throw Error("Sauvegarde invalide.");
    /** @type {Record<string,string>} */ const moves = {};
    for (const [k, v] of Object.entries(d.moves)) {
      if (!/^(?:[0-9]|[1-4][0-9]|5[01])-[01]$/.test(k) || !validDate(v))
        throw Error("Date de séance invalide.");
      moves[k] = v;
    }
    const ids = new Set();
    const events = d.events.map((e) => {
      if (
        !e ||
        typeof e !== "object" ||
        typeof e.id !== "string" ||
        !/^[a-zA-Z0-9_-]{1,100}$/.test(e.id) ||
        ids.has(e.id) ||
        !validDate(e.date) ||
        typeof e.title !== "string" ||
        !e.title.trim() ||
        e.title.length > 160 ||
        !["run", "bike", "strength", "other"].includes(e.sport) ||
        !["session", "race", "activity", "recovery"].includes(e.kind) ||
        !number(e.minutes, 0, 10080) ||
        !number(e.intensity, 1, 10) ||
        !number(e.distanceKm, 0, 5000) ||
        typeof e.done !== "boolean" ||
        typeof e.source !== "string" ||
        e.source.length > 80
      )
        throw Error("Activité invalide.");
      ids.add(e.id);
      return {
        id: e.id,
        date: e.date,
        title: e.title.trim(),
        sport: e.sport,
        kind: e.kind,
        minutes: e.minutes,
        intensity: e.intensity,
        distanceKm: e.distanceKm,
        done: e.done,
        source: e.source,
      };
    });
    const f = d.fatigue;
    if (
      !f ||
      !(f.date === "" || validDate(f.date)) ||
      !number(f.level, 0, 10) ||
      !number(f.sleep, 0, 24) ||
      typeof f.pain !== "boolean"
    )
      throw Error("Ressenti invalide.");
    return {
      moves,
      events,
      fatigue: { date: f.date, level: f.level, sleep: f.sleep, pain: f.pain },
    };
  }
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = validate(JSON.parse(raw));
  } catch {
    /* L'interface signale les erreurs lors de la prochaine sauvegarde. */
  }
  /** @param {string} message */
  function announce(message) {
    if (status) status.textContent = message;
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      announce("Enregistré sur cet appareil.");
    } catch {
      announce(
        "Stockage indisponible : exporte la sauvegarde Tempo avant de quitter.",
      );
    }
    changed();
  }
  /** @param {string} id @param {string} defaultIso */
  function date(id, defaultIso) {
    return state.moves[id] || defaultIso;
  }
  /** @returns {Entry[]} */
  function entries() {
    const base = Array.from({ length: 104 }, (_, n) => {
      const id = `${Math.floor(n / 2)}-${n % 2}`;
      return {
        id,
        date:
          log[id] ||
          date(
            id,
            addDays("2027-01-04", Math.floor(n / 2) * 7 + (n % 2 ? 4 : 1)),
          ),
        title: `Séance ${n % 2 ? "B · Stabilité latérale" : "A · Gainage et contrôle"}`,
        sport: /** @type {Sport} */ ("strength"),
        kind: /** @type {'session'} */ ("session"),
        minutes: 15,
        intensity: 4,
        distanceKm: 0,
        done: !!log[id],
        source: "Tempo",
      };
    });
    return [...base, ...state.events].sort(
      (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
    );
  }
  /** @param {string} day */
  function advice(day) {
    if (!validDate(day)) return { easy: false, reason: "" };
    const f = state.fatigue;
    if (f.date && f.date <= day && f.date >= addDays(day, -2)) {
      if (f.pain)
        return {
          easy: true,
          reason:
            "Douleur signalée : reporte les efforts qui la déclenchent. Si elle persiste, demande un avis professionnel.",
        };
      if (f.level >= 7 || f.sleep < 6)
        return {
          easy: true,
          reason:
            "Fatigue élevée ou sommeil court : privilégie repos, mobilité ou une séance facile.",
        };
    }
    const race = state.events.find(
      (e) =>
        e.kind === "race" &&
        e.date >= addDays(day, -2) &&
        e.date <= addDays(day, 2),
    );
    if (race)
      return {
        easy: true,
        reason: `Compétition proche (${fmt(race.date)}) : réduis le renforcement et garde de la fraîcheur.`,
      };
    const hard = state.events.filter(
      (e) =>
        e.date >= addDays(day, -2) &&
        e.date < day &&
        e.kind !== "recovery" &&
        e.intensity >= 7,
    );
    if (hard.length)
      return {
        easy: true,
        reason:
          "Un effort intense est prévu ou déclaré dans les deux jours précédents : garde cette séance facile.",
      };
    return {
      easy: false,
      reason:
        "Pas d’allègement suggéré par les informations saisies. Écoute ton ressenti.",
    };
  }
  /** @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {string} [text] @param {string} [className] @returns {HTMLElementTagNameMap[K]} */
  function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  /** @param {string} text @param {()=>void} action @param {string} [className] */
  function button(text, action, className = "") {
    const node = el("button", text, className);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }
  /** @param {string} label @param {HTMLElement} input @param {HTMLElement} parent */
  function field(label, input, parent) {
    const wrap = el("label", label, "pl-field");
    wrap.append(input);
    parent.append(wrap);
    return input;
  }
  /** @param {string} type @param {string|number} value */
  function input(type, value) {
    const node = el("input");
    node.type = type;
    node.value = String(value);
    return node;
  }
  /** @param {Record<string,string>} items @param {string} value */
  function select(items, value) {
    const node = el("select");
    Object.entries(items).forEach(([k, v]) => {
      const opt = el("option", v);
      opt.value = k;
      opt.selected = k === value;
      node.append(opt);
    });
    return node;
  }
  /** @param {string} title */
  function section(title) {
    const node = el("section", "", "pl-card");
    node.append(el("h3", title));
    return node;
  }
  /** @param {string} text @param {string} name @param {string} type */
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = el("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function render() {
    if (!body) return;
    body.replaceChildren();
    const tabs = el("nav", "", "pl-tabs");
    for (const [key, label] of Object.entries({
      calendar: "Calendrier",
      program: "Programmes",
      recovery: "Récupération",
      import: "Importer",
    })) {
      const b = button(
        label,
        () => {
          view = key;
          render();
        },
        view === key ? "pl-active" : "",
      );
      b.setAttribute("aria-current", view === key ? "page" : "false");
      tabs.append(b);
    }
    body.append(tabs);
    if (view === "calendar") calendar();
    if (view === "program") programs();
    if (view === "recovery") recovery();
    if (view === "import") imports();
  }
  function calendar() {
    if (!body) return;
    const head = el("div", "", "pl-month");
    const shift = (n) => {
      const d = new Date(month + "-01T12:00:00");
      d.setMonth(d.getMonth() + n);
      month = iso(d).slice(0, 7);
      render();
    };
    const prev = button("‹", () => shift(-1));
    prev.setAttribute("aria-label", "Mois précédent");
    const next = button("›", () => shift(1));
    next.setAttribute("aria-label", "Mois suivant");
    head.append(
      prev,
      el(
        "h3",
        new Date(month + "-01T12:00:00").toLocaleDateString("fr-FR", {
          month: "long",
          year: "numeric",
        }),
      ),
      next,
    );
    body.append(head);
    const all = entries(),
      visible = all.filter((e) => e.date.startsWith(month));
    const grid = el("div", "", "pl-grid");
    ["L", "M", "M", "J", "V", "S", "D"].forEach((x) =>
      grid.append(el("span", x, "pl-weekday")),
    );
    const first = new Date(month + "-01T12:00:00"),
      offset = (first.getDay() + 6) % 7;
    for (let i = 0; i < offset; i++) grid.append(el("span"));
    const last = new Date(
      first.getFullYear(),
      first.getMonth() + 1,
      0,
    ).getDate();
    for (let day = 1; day <= last; day++) {
      const ds = month + "-" + String(day).padStart(2, "0"),
        events = visible.filter((e) => e.date === ds);
      const cell = button(
        String(day),
        () => editor(undefined, ds),
        "pl-day" + (ds === today() ? " pl-today" : ""),
      );
      cell.setAttribute(
        "aria-label",
        `${fmt(ds)}, ${events.length} activité(s), ajouter`,
      );
      if (events.length) {
        cell.append(
          el(
            "span",
            events
              .map((e) =>
                e.sport === "run" ? "●" : e.sport === "bike" ? "◆" : "▪",
              )
              .join(" "),
            "pl-dots",
          ),
        );
      }
      grid.append(cell);
    }
    body.append(grid);
    const tools = el("div", "", "pl-actions");
    tools.append(
      button(
        "+ Ajouter une activité",
        () => editor(undefined, month + "-01"),
        "pl-primary",
      ),
      button("Exporter le calendrier .ics", exportIcs),
    );
    body.append(tools);
    body.append(
      el(
        "p",
        "Les séances A et B correspondent aux vraies séances Tempo. Déplace une séance à venir en touchant sa carte. Une séance terminée garde sa date de réalisation.",
        "pl-help",
      ),
    );
    if (!visible.length)
      body.append(
        el(
          "p",
          "Aucune activité ce mois-ci. Ajoute une sortie ou démarre un programme.",
          "pl-empty",
        ),
      );
    visible.forEach((e) => {
      const card = button("", () => editor(e), "pl-event pl-" + e.sport);
      const top = el(
        "span",
        `${fmt(e.date)} · ${sports[e.sport]}${e.done ? " · Réalisée" : ""}`,
        "pl-meta",
      );
      card.append(
        top,
        el("b", e.title),
        el(
          "span",
          e.kind === "race"
            ? "Compétition"
            : e.kind === "recovery"
              ? "Récupération"
              : `${e.minutes} min · effort ${e.intensity}/10${e.distanceKm ? " · " + e.distanceKm.toLocaleString("fr-FR") + " km" : ""}`,
        ),
      );
      body.append(card);
    });
  }
  /** @param {Entry} [entry] @param {string} [day] */
  function editor(entry, day = today()) {
    if (!body) return;
    body.replaceChildren();
    body.append(
      button("← Retour au calendrier", () => {
        view = "calendar";
        render();
      }),
    );
    const form = el("form", "", "pl-card");
    form.append(el("h3", entry ? "Modifier l’activité" : "Nouvelle activité"));
    const isBase = !!entry && /^\d+-[01]$/.test(entry.id);
    const title = input("text", entry?.title || "");
    title.required = true;
    title.maxLength = 160;
    field("Nom", title, form);
    title.disabled = isBase;
    const when = input("date", entry?.date || day);
    when.required = true;
    when.min = isBase ? "2027-01-01" : "2000-01-01";
    when.max = isBase ? "2027-12-31" : "2099-12-31";
    field(isBase ? "Date planifiée" : "Date", when, form);
    when.disabled = isBase && !!entry?.done;
    if (isBase)
      form.append(
        el(
          "p",
          entry?.done
            ? "Séance déjà réalisée : sa date se modifie depuis l’historique Tempo."
            : "Tu déplaces la séance réelle de Tempo. Les exercices et la progression sont conservés.",
          "pl-help",
        ),
      );
    const sport = select(sports, entry?.sport || "run");
    field("Sport", sport, form);
    sport.disabled = isBase;
    const kind = select(
      {
        session: "Séance prévue",
        race: "Compétition",
        activity: "Activité réalisée",
        recovery: "Repos / récupération",
      },
      entry?.kind || "session",
    );
    field("Type", kind, form);
    kind.disabled = isBase;
    const minutes = input("number", entry?.minutes || 30);
    minutes.min = "0";
    minutes.max = "10080";
    minutes.step = "any";
    field("Durée (minutes)", minutes, form);
    const intensity = input("number", entry?.intensity || 3);
    intensity.min = "1";
    intensity.max = "10";
    intensity.step = "1";
    field("Effort ressenti ou prévu (1 facile → 10 maximal)", intensity, form);
    const distance = input("text", entry?.distanceKm || 0);
    distance.inputMode = "decimal";
    distance.pattern = "[0-9]+([.,][0-9]+)?";
    distance.min = "0";
    distance.max = "5000";
    distance.step = "0.01";
    field("Distance (km, facultatif)", distance, form);
    if (isBase) {
      minutes.disabled = true;
      intensity.disabled = true;
      distance.disabled = true;
    }
    const submit = el("button", "Enregistrer", "pl-primary");
    submit.type = "submit";
    submit.disabled = isBase && !!entry?.done;
    form.append(submit);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!form.reportValidity() || !validDate(when.value)) return;
      if (isBase && entry) {
        state.moves[entry.id] = when.value;
      } else {
        const e = {
          id: entry?.id || uid(),
          date: when.value,
          title: title.value.trim(),
          sport: /** @type {Sport} */ (sport.value),
          kind: /** @type {Entry['kind']} */ (kind.value),
          minutes: +minutes.value,
          intensity: +intensity.value,
          distanceKm: Number(distance.value.replace(",", ".")),
          done: kind.value === "activity",
          source: entry?.source || "Manuel",
        };
        try {
          validate({
            ...state,
            events: [...state.events.filter((x) => x.id !== e.id), e],
          });
        } catch (err) {
          announce(String(err));
          return;
        }
        state.events = state.events.filter((x) => x.id !== e.id);
        state.events.push(e);
      }
      save();
      month = when.value.slice(0, 7);
      view = "calendar";
      render();
    });
    body.append(form);
  }
  function uid() {
    return (
      "pl_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 10)
    );
  }
  function programs() {
    if (!body) return;
    const card = section("Un rythme régulier, à ton niveau");
    card.append(
      el(
        "p",
        "8 semaines, 3 sorties par semaine. Allègement toutes les 4 semaines. Ajuste la durée à tes habitudes ; garde une allure qui permet de parler.",
      ),
    );
    const form = el("form");
    const sport = select(
      {
        run: "Course · régularité et endurance",
        bike: "Vélo · endurance et cadence",
      },
      "run",
    );
    field("Programme", sport, form);
    const start = input("date", today());
    start.required = true;
    start.min = "2000-01-01";
    start.max = "2099-10-31";
    field("Première sortie", start, form);
    const duration = input("number", 25);
    duration.min = "10";
    duration.max = "180";
    duration.required = true;
    field("Durée habituelle d’une sortie facile (min)", duration, form);
    const mode = select(
      {
        easy: "Reprise · toutes les sorties faciles",
        regular: "Régulier · une sortie variée par semaine",
      },
      "easy",
    );
    field("Rythme", mode, form);
    const submit = el("button", "Ajouter les 24 sorties", "pl-primary");
    submit.type = "submit";
    form.append(submit);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!form.reportValidity() || !validDate(start.value)) return;
      const generated = [];
      for (let week = 0; week < 8; week++)
        for (let day = 0; day < 3; day++) {
          const light = week % 4 === 3,
            base =
              +duration.value *
              (1 + Math.min(week, 5) * 0.04) *
              (light ? 0.75 : 1),
            varied = mode.value === "regular" && day === 1 && !light;
          const title =
            sport.value === "run"
              ? day === 2
                ? "Course · sortie longue facile"
                : varied
                  ? "Course · 4 × 1 min soutenue, 2 min facile"
                  : "Course · endurance facile"
              : day === 2
                ? "Vélo · sortie longue facile"
                : varied
                  ? "Vélo · 5 × 1 min de cadence souple"
                  : "Vélo · endurance facile";
          generated.push({
            id: uid(),
            date: addDays(start.value, week * 7 + [0, 2, 5][day]),
            title,
            sport: /** @type {Sport} */ (sport.value),
            kind: /** @type {'session'} */ ("session"),
            minutes: Math.round(base * (day === 2 ? 1.2 : 1)),
            intensity: varied ? 6 : 3,
            distanceKm: 0,
            done: false,
            source: "Programme 8 semaines",
          });
        }
      if (state.events.length + generated.length > 3000) {
        announce("Limite de 3 000 activités atteinte.");
        return;
      }
      state.events.push(...generated);
      save();
      month = start.value.slice(0, 7);
      view = "calendar";
      render();
      announce("24 sorties ajoutées. Chaque sortie reste modifiable.");
    });
    card.append(form);
    body.append(
      card,
      el(
        "p",
        "En reprise de course, alterne marche et course si nécessaire. Pour les sorties variées, échauffe-toi et termine au calme. Ces repères ne remplacent pas un accompagnement individuel.",
        "pl-help",
      ),
    );
  }
  function recovery() {
    if (!body) return;
    const form = el("form", "", "pl-card");
    form.append(el("h3", "Comment tu te sens aujourd’hui ?"));
    const level = input("number", state.fatigue.level);
    level.min = "0";
    level.max = "10";
    level.required = true;
    field("Fatigue (0 fraîcheur → 10 épuisement)", level, form);
    const sleep = input("text", state.fatigue.sleep);
    sleep.inputMode = "decimal";
    sleep.pattern = "([0-9]|1[0-9]|2[0-3])([.,][0-9])?|24";
    sleep.min = "0";
    sleep.max = "24";
    sleep.step = "0.5";
    sleep.required = true;
    field("Sommeil de la dernière nuit (heures)", sleep, form);
    const pain = input("checkbox", "");
    pain.checked = state.fatigue.pain;
    field("Une douleur pendant les mouvements", pain, form);
    const submit = el("button", "Enregistrer mon ressenti", "pl-primary");
    submit.type = "submit";
    form.append(submit);
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (!form.reportValidity()) return;
      state.fatigue = {
        date: today(),
        level: +level.value,
        sleep: Number(sleep.value.replace(",", ".")),
        pain: pain.checked,
      };
      save();
      render();
    });
    body.append(form);
    const card = section("Repère du jour");
    card.append(el("p", advice(today()).reason));
    const recent = state.events.filter(
      (e) => e.done && e.date <= today() && e.date >= addDays(today(), -6),
    );
    const load = recent.reduce((n, e) => n + e.minutes * e.intensity, 0);
    card.append(
      el(
        "p",
        `${recent.length} activité(s) réalisée(s) sur 7 jours · charge déclarée : ${Math.round(load)} unités (minutes × effort).`,
        "pl-help",
      ),
    );
    card.append(
      el(
        "p",
        "Un repère de suivi personnel, pas un score médical. Les activités importées reçoivent un effort de 3/10 à ajuster. Les conseils restent indicatifs et ne modifient aucune date automatiquement.",
        "pl-help",
      ),
    );
    body.append(card);
  }
  /** @param {string} raw */
  function csvRows(raw) {
    const first = raw.split(/\r?\n/, 1)[0],
      sep =
        (first.match(/;/g) || []).length > (first.match(/,/g) || []).length
          ? ";"
          : ",";
    const rows = [],
      row = [];
    let cell = "",
      quoted = false;
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '"') {
        if (quoted && raw[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = !quoted;
      } else if (c === sep && !quoted) {
        row.push(cell);
        cell = "";
      } else if ((c === "\n" || c === "\r") && !quoted) {
        if (c === "\r" && raw[i + 1] === "\n") i++;
        row.push(cell);
        if (row.some((x) => x.trim())) rows.push(row.splice(0));
        else row.length = 0;
        cell = "";
      } else cell += c;
    }
    if (quoted) throw Error("CSV invalide : guillemets non fermés.");
    row.push(cell);
    if (row.some((x) => x.trim())) rows.push(row);
    return rows;
  }
  /** @param {string} raw @param {string} name @returns {Array<Partial<Entry>>} */
  function parseFile(raw, name) {
    if (/\.json$/i.test(name)) {
      const payload = JSON.parse(raw);
      if (
        payload?.garminTempo !== 1 ||
        !Array.isArray(payload.activities) ||
        payload.activities.length > 3000
      )
        throw Error(
          "Choisis l’export Garmin du Mac. Pour restaurer Tempo, utilise Suivi.",
        );
      return payload.activities.map((a) => {
        if (
          !a ||
          typeof a.id !== "string" ||
          !/^garmin_[0-9]{1,30}$/.test(a.id) ||
          !validDate(a.date) ||
          !["bike", "run", "strength", "other"].includes(a.sport) ||
          !number(a.minutes, 0, 10080) ||
          !number(a.distanceKm, 0, 5000)
        )
          throw Error("Activité Garmin invalide. Vérifie le fichier.");
        return {
          id: a.id,
          date: a.date,
          title: sports[a.sport] + " Garmin",
          sport: a.sport,
          minutes: a.minutes,
          distanceKm: a.distanceKm,
          intensity: 3,
          source: "Garmin",
        };
      });
    }
    if (/\.csv$/i.test(name)) {
      const rows = csvRows(raw.replace(/^\uFEFF/, ""));
      if (rows.length < 2) throw Error("CSV vide.");
      const headers = rows[0].map((x) => x.trim().toLowerCase());
      /** @param {string[]} row @param {string[]} names */
      const get = (row, names) => {
        for (const n of names) {
          const i = headers.indexOf(n);
          if (i >= 0 && row[i]) return row[i];
        }
        return "";
      };
      const garmin =
        headers.includes("time") ||
        headers.includes("temps") ||
        headers.includes("titre") ||
        headers.includes("favorite");
      return rows.slice(1).map((r) => {
        const d = get(r, [
          "activity date",
          "date de l’activité",
          "date de l'activité",
          "date",
        ]);
        let day = d.slice(0, 10);
        if (!validDate(day)) {
          const parsed = new Date(d);
          if (!Number.isNaN(parsed.getTime())) day = iso(parsed);
        }
        const kind = get(r, [
          "activity type",
          "type d'activité",
          "type d’activité",
          "sport",
        ]).toLowerCase();
        if (garmin) {
          const duration = get(r, ["time", "temps", "durée", "duree"]).trim();
          const parts = duration.replace(",", ".").split(":").map(Number);
          if (
            !validDate(day) ||
            !duration ||
            parts.some((n) => !Number.isFinite(n)) ||
            parts.length < 2 ||
            parts.length > 3
          )
            throw Error("Vérifie la date et la durée du CSV Garmin.");
          const sport = /cycl|bik|ride|vélo|velo/.test(kind)
            ? "bike"
            : /course|run/.test(kind)
              ? "run"
              : /musculation|strength/.test(kind)
                ? "strength"
                : "other";
          const distance = get(r, ["distance"])
            .replace(/[\s\u00a0]/g, "")
            .replace(",", ".");
          return {
            date: day,
            title: sports[sport] + " Garmin",
            sport,
            minutes: Math.round(parts.reduce((v, n) => 60 * v + n, 0) / 60),
            distanceKm: distance === "--" ? 0 : Number(distance),
            source: "Garmin CSV",
          };
        }
        return {
          date: day,
          title:
            get(r, [
              "activity name",
              "nom de l'activité",
              "nom de l’activité",
              "name",
              "nom",
            ]) || "Activité Strava",
          sport: /ride|vélo|velo|cycl/.test(kind)
            ? "bike"
            : /run|course/.test(kind)
              ? "run"
              : "other",
          minutes:
            Math.round(
              Number(
                get(r, [
                  "elapsed time",
                  "durée écoulée",
                  "moving time",
                ]).replace(",", "."),
              ) / 60,
            ) || 0,
          distanceKm: Number(get(r, ["distance"]).replace(",", ".")) || 0,
          source: "CSV Strava",
        };
      });
    }
    if (/<!DOCTYPE|<!ENTITY/i.test(raw))
      throw Error(
        "Le fichier XML contient une déclaration non prise en charge.",
      );
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (doc.querySelector("parsererror")) throw Error("Fichier XML invalide.");
    const nodes = (root, tag) =>
      Array.from(root.getElementsByTagNameNS("*", tag));
    if (/\.tcx$/i.test(name)) {
      const activities = nodes(doc, "Activity");
      return activities.map((a) => {
        const laps = nodes(a, "Lap");
        const getTotal = (tag) =>
          laps.reduce(
            (s, l) => s + (Number(nodes(l, tag)[0]?.textContent) || 0),
            0,
          );
        const id =
          nodes(a, "Id")[0]?.textContent ||
          nodes(a, "Time")[0]?.textContent ||
          "";
        return {
          date: id.slice(0, 10),
          title: "Activité TCX",
          sport: /bik/i.test(a.getAttribute("Sport") || "")
            ? "bike"
            : /run/i.test(a.getAttribute("Sport") || "")
              ? "run"
              : "other",
          minutes: Math.round(getTotal("TotalTimeSeconds") / 60),
          distanceKm: Math.round(getTotal("DistanceMeters") / 10) / 100,
          source: "TCX",
        };
      });
    }
    const tracks = nodes(doc, "trk");
    if (!tracks.length) throw Error("Aucune trace GPX trouvée.");
    return tracks.map((track) => {
      const pts = nodes(track, "trkpt"),
        times = nodes(track, "time")
          .map((n) => Date.parse(n.textContent || ""))
          .filter(Number.isFinite);
      let km = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          lat1 = (Number(a.getAttribute("lat")) * Math.PI) / 180,
          lat2 = (Number(b.getAttribute("lat")) * Math.PI) / 180,
          dl =
            ((Number(b.getAttribute("lon")) - Number(a.getAttribute("lon"))) *
              Math.PI) /
            180,
          h =
            Math.sin((lat2 - lat1) / 2) ** 2 +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dl / 2) ** 2;
        km +=
          6371 *
          2 *
          Math.atan2(Math.sqrt(Math.max(0, h)), Math.sqrt(Math.max(0, 1 - h)));
      }
      return {
        date: times.length ? iso(new Date(times[0])) : "",
        title: nodes(track, "name")[0]?.textContent || "Trace GPX",
        sport: "other",
        minutes:
          times.length > 1
            ? Math.round(
                (times.reduce((a, b) => Math.max(a, b), -Infinity) -
                  times.reduce((a, b) => Math.min(a, b), Infinity)) /
                  60000,
              )
            : 0,
        distanceKm: Math.round(km * 100) / 100,
        source: "GPX",
      };
    });
  }
  /** Format public : [{date:'2027-01-05',title:'Sortie',sport:'run'|'bike'|'strength'|'other',minutes:30,distanceKm:5,intensity:3,source:'Strava'}]. @param {Array<Partial<Entry>>} array */
  function importActivities(array) {
    if (!Array.isArray(array) || array.length > 3000)
      throw Error("Liste d’activités invalide.");
    const staged = array.map((a) => ({
      id:
        a.source === "Garmin" && /^garmin_[0-9]{1,30}$/.test(a.id || "")
          ? String(a.id)
          : uid(),
      date: a.date || "",
      title: a.title || "Activité importée",
      sport: a.sport || "other",
      kind: /** @type {'activity'} */ ("activity"),
      minutes: a.minutes ?? 0,
      intensity: a.intensity ?? 3,
      distanceKm: a.distanceKm ?? 0,
      done: true,
      source: a.source || "Import",
    }));
    validate({ ...state, events: staged });
    const fingerprint = (e) =>
      e.id.startsWith("garmin_")
        ? e.id
        : [
            e.date,
            e.sport,
            e.minutes,
            Math.round(e.distanceKm * 100),
            e.title,
          ].join("|");
    const seen = new Set(state.events.map(fingerprint));
    let added = 0;
    for (const e of staged) {
      const key = fingerprint(e);
      if (!seen.has(key)) {
        seen.add(key);
        added++;
      }
    }
    if (state.events.length + added > 3000)
      throw Error("Limite de 3 000 activités atteinte.");
    seen.clear();
    state.events.forEach((e) => seen.add(fingerprint(e)));
    for (const e of staged) {
      const key = fingerprint(e);
      if (!seen.has(key)) {
        state.events.push(e);
        seen.add(key);
      }
    }
    save();
    if (dialog?.open) render();
    return { added, duplicates: staged.length - added };
  }
  function imports() {
    if (!body) return;
    const card = section("Garmin Connect");
    const guide = el(
      "p",
      "Sur Mac, lance le connecteur personnel. Transfère son JSON par AirDrop ou Fichiers et sélectionne-le ici. Tu peux aussi importer le CSV des activités Garmin en kilomètres.",
    );
    const link = el("a", "Guide et connecteur Mac ↗");
    link.href = "https://github.com/AurelienLenoir/tempo/tree/main/garmin";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    card.append(
      guide,
      link,
      el(
        "p",
        "Aucune clé à saisir dans Tempo. L’effort importé vaut 3/10 par défaut. Ajuste-le dans le calendrier. Les imports JSON répétés conservent tes modifications.",
        "pl-help",
      ),
    );
    card.append(
      el(
        "p",
        "Formats acceptés · JSON Garmin Tempo, CSV Garmin ou Strava, GPX et TCX. Les fichiers sont traités sur l’appareil.",
      ),
    );
    const picker = input("file", "");
    picker.accept = ".gpx,.tcx,.csv,.json";
    field("Choisir un fichier", picker, card);
    picker.addEventListener("change", async () => {
      const file = picker.files?.[0];
      if (!file) return;
      if (file.size > 15 * 1024 * 1024) {
        announce("Fichier trop volumineux (15 Mo maximum).");
        return;
      }
      try {
        const activities = parseFile(await file.text(), file.name);
        const result = importActivities(activities);
        announce(
          `${result.added} activité(s) importée(s), ${result.duplicates} doublon(s) ignoré(s).`,
        );
      } catch (err) {
        announce(err instanceof Error ? err.message : "Import impossible.");
      }
    });
    card.append(
      el(
        "p",
        "CSV Strava : durée écoulée en secondes, distance en kilomètres. Les traces sans date sont refusées. GPX : durée entre les premiers et derniers points horodatés.",
        "pl-help",
      ),
    );
    body.append(card);
  }
  function exportIcs() {
    const esc = (s) =>
      s
        .replace(/\\/g, "\\\\")
        .replace(/\r?\n/g, "\\n")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,");
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Tempo//Calendrier sportif//FR",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
    ];
    entries().forEach((e) => {
      lines.push(
        "BEGIN:VEVENT",
        "UID:" + e.id + "@tempo.local",
        "DTSTAMP:" +
          new Date()
            .toISOString()
            .replace(/[-:]/g, "")
            .replace(/\.\d{3}/, ""),
        "DTSTART;VALUE=DATE:" + e.date.replace(/-/g, ""),
        "DTEND;VALUE=DATE:" + addDays(e.date, 1).replace(/-/g, ""),
        "SUMMARY:" + esc(e.title),
        "DESCRIPTION:" +
          esc(
            `${sports[e.sport]} · ${e.minutes} min · effort ${e.intensity}/10${e.done ? " · réalisée" : ""}`,
          ),
        "END:VEVENT",
      );
    });
    lines.push("END:VCALENDAR");
    // Repli UTF-8 : RFC 5545, 75 octets maximum par ligne physique.
    const folded = lines.map((line) => {
      let out = "",
        part = "",
        bytes = 0;
      for (const c of line) {
        const n = new TextEncoder().encode(c).length;
        if (bytes + n > 74) {
          out += part + "\r\n";
          part = " ";
          bytes = 1;
        }
        part += c;
        bytes += n;
      }
      return out + part;
    });
    download(
      folded.join("\r\n") + "\r\n",
      "tempo-calendrier.ics",
      "text/calendar;charset=utf-8",
    );
    announce(
      "Calendrier exporté. Réimporte le fichier après tes prochaines modifications.",
    );
  }
  /** @param {{log?:Record<string,string>,onChange?:()=>void,importer?:boolean}} [options] */
  function open(options = {}) {
    view = options.importer ? "import" : "calendar";
    log = options.log || {};
    changed = options.onChange || (() => {});
    if (!dialog) {
      dialog = el("dialog", "", "pl-dialog");
      dialog.setAttribute("aria-labelledby", "pl-title");
      const header = el("header", "", "pl-header");
      const title = el("h2", "Ton calendrier sportif");
      title.id = "pl-title";
      header.append(
        title,
        button("Fermer", () => dialog?.close()),
      );
      body = el("div", "", "pl-body");
      status = el("p", "", "pl-status");
      status.setAttribute("role", "status");
      status.setAttribute("aria-live", "polite");
      dialog.append(header, body, status);
      document.body.append(dialog);
    }
    render();
    if (!dialog.open) dialog.showModal();
  }
  function exportData() {
    return JSON.parse(JSON.stringify(state));
  }
  /** @param {unknown} data */
  function importData(data) {
    const incoming = validate(data);
    const ids = new Set(state.events.map((e) => e.id));
    const next = validate({
      events: [
        ...state.events,
        ...incoming.events.filter((e) => !ids.has(e.id)),
      ],
      moves: { ...incoming.moves, ...state.moves },
      fatigue:
        state.fatigue.date >= incoming.fatigue.date
          ? state.fatigue
          : incoming.fatigue,
    });
    localStorage.setItem(KEY, JSON.stringify(next));
    state = next;
    if (dialog?.open) render();
  }
  return { open, date, advice, importActivities, exportData, importData };
})();
