/** Onglet Planning : calendrier sportif, programmes et imports. */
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
  const today = () => iso(new Date());
  let month = today().slice(0, 7),
    selected = today();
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
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch {
      UI.toast(
        "Enregistrement impossible. Le stockage du téléphone est plein ou bloqué.",
      );
      return false;
    }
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
          Core.state.log[id] ||
          date(
            id,
            addDays("2027-01-04", Math.floor(n / 2) * 7 + (n % 2 ? 4 : 1)),
          ),
        title: Core.TITLES[n % 2],
        sport: /** @type {Sport} */ ("strength"),
        kind: /** @type {'session'} */ ("session"),
        minutes: 15,
        intensity: 4,
        distanceKm: 0,
        done: !!Core.state.log[id],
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
        reason: `Compétition proche (${UI.shortDay(race.date)}) : réduis le renforcement et garde de la fraîcheur.`,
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
  function uid() {
    return (
      "pl_" +
      Date.now().toString(36) +
      "_" +
      Math.random().toString(36).slice(2, 10)
    );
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
  /** Format commun au fichier du Mac et au relais. @param {any} payload @returns {Array<Partial<Entry>>} */
  function readGarmin(payload) {
    if (
      payload?.garminTempo !== 1 ||
      !Array.isArray(payload.activities) ||
      payload.activities.length > 3000
    )
      throw Error(
        "Choisis l’export Garmin du Mac. Pour restaurer Tempo, utilise Profil.",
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
  /** @param {string} raw @param {string} name @returns {Array<Partial<Entry>>} */
  function parseFile(raw, name) {
    if (/\.json$/i.test(name)) {
      return readGarmin(JSON.parse(raw));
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
    const saved = save();
    return { added, duplicates: staged.length - added, saved };
  }
  /** Même sortie, déjà saisie à la main ou importée d’un autre fichier. */
  function isTwin(e, a) {
    if (
      e.id.startsWith("garmin_") ||
      e.kind !== "activity" ||
      e.date !== a.date ||
      // Une trace GPX n’indique pas le sport.
      (e.sport !== a.sport && e.source !== "GPX")
    )
      return false;
    return e.distanceKm > 0 && a.distanceKm > 0
      ? Math.abs(e.distanceKm - a.distanceKm) <=
          Math.max(0.2, a.distanceKm * 0.05)
      : Math.abs(e.minutes - a.minutes) <= Math.max(2, a.minutes * 0.1);
  }
  /** Ajoute les sorties du relais. Rend les identifiants reconnus sous une autre forme.
      @param {unknown} payload @param {Set<string>} ignored */
  function syncGarmin(payload, ignored) {
    const known = new Set(state.events.map((e) => e.id)),
      used = new Set(),
      twins = [];
    const fresh = readGarmin(payload).filter((a) => {
      if (known.has(a.id) || ignored.has(a.id)) return false;
      const twin = state.events.find((e) => !used.has(e.id) && isTwin(e, a));
      if (!twin) return true;
      used.add(twin.id);
      twins.push(a.id);
      return false;
    });
    const { added, saved } = importActivities(fresh);
    return { added, saved, twins };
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
    UI.download(
      folded.join("\r\n") + "\r\n",
      "tempo-calendrier.ics",
      "text/calendar;charset=utf-8",
    );
    UI.toast("Calendrier exporté.");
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
  }
  const KINDS = {
    session: "Prévue",
    activity: "Réalisée",
    race: "Compétition",
    recovery: "Repos",
  };
  const isTempo = (e) => e.source === "Tempo" && /^\d+-[01]$/.test(e.id);
  const caption = (e) =>
    isTempo(e)
      ? e.done
        ? "Séance Tempo · faite"
        : "Séance Tempo"
      : [
          e.kind === "session" ? sports[e.sport] : KINDS[e.kind],
          e.kind !== "recovery" &&
            e.minutes > 0 &&
            Math.round(e.minutes) + " min",
          e.distanceKm > 0 && UI.number(e.distanceKm) + " km",
        ]
          .filter(Boolean)
          .join(" · ");
  const mark = (e) =>
    h("i", { class: `mark ${e.sport}${e.done ? " done" : ""}` });
  const on = (day) => entries().filter((e) => e.date === day);
  /** @param {HTMLElement} root */
  function page(root) {
    const redraw = () => page(root);
    const shift = (n) => {
      const d = new Date(month + "-01T12:00:00");
      d.setMonth(d.getMonth() + n);
      month = iso(d).slice(0, 7);
      selected = month === today().slice(0, 7) ? today() : month + "-01";
      redraw();
    };
    const byDay = Map.groupBy
      ? Map.groupBy(entries(), (e) => e.date)
      : entries().reduce(
          (m, e) => m.set(e.date, [...(m.get(e.date) || []), e]),
          new Map(),
        );
    const first = new Date(month + "-01T12:00:00");
    const count = new Date(
      first.getFullYear(),
      first.getMonth() + 1,
      0,
    ).getDate();
    const cells = Array.from({ length: count }, (_, i) => {
      const day = month + "-" + String(i + 1).padStart(2, "0"),
        list = byDay.get(day) || [];
      return h(
        "button",
        {
          type: "button",
          class: "cal-day" + (day === today() ? " today" : ""),
          "aria-pressed": String(day === selected),
          "aria-label":
            UI.day(day) +
            (list.length ? ", " + list.map((e) => e.title).join(", ") : ""),
          onclick: () => ((selected = day), redraw()),
        },
        String(i + 1),
        h("span", { class: "marks" }, list.slice(0, 3).map(mark)),
      );
    });
    const list = byDay.get(selected) || [];
    root.replaceChildren(
      h(
        "header",
        { class: "page-head" },
        h("h1", {}, UI.day(month + "-01", { month: "long", year: "numeric" })),
        h(
          "div",
          { class: "head-actions" },
          UI.iconButton("back", "Mois précédent", () => shift(-1)),
          UI.iconButton("next", "Mois suivant", () => shift(1)),
        ),
      ),
      h(
        "div",
        { class: "calendar" },
        ["L", "M", "M", "J", "V", "S", "D"].map((x) =>
          h("span", { class: "cal-head", "aria-hidden": "true" }, x),
        ),
        Array.from({ length: (first.getDay() + 6) % 7 }, () => h("span")),
        cells,
      ),
      h(
        "div",
        { class: "legend" },
        Object.entries({
          strength: "Abdos",
          run: "Course",
          bike: "Vélo",
          other: "Autre",
        }).map(([k, v]) =>
          h("span", {}, h("i", { class: "mark done " + k }), v),
        ),
      ),
      h(
        "section",
        { class: "group" },
        h(
          "div",
          { class: "split" },
          h("h2", {}, UI.day(selected)),
          UI.button(
            [UI.icon("plus"), "Ajouter"],
            () => editor(null, redraw),
            "small",
          ),
        ),
        list.length
          ? h(
              "div",
              { class: "card rows" },
              list.map((e) => {
                const row = UI.row(e.title, caption(e), () => {
                  if (!isTempo(e)) return editor(e, redraw);
                  const [week, a] = e.id.split("-").map(Number);
                  App.openSession(week, a);
                });
                row.prepend(mark(e));
                return row;
              }),
            )
          : h("p", { class: "muted" }, "Rien de prévu ce jour-là."),
      ),
      UI.group(
        "Outils",
        UI.row("Programme course ou vélo", "24 sorties sur 8 semaines", () =>
          program(redraw),
        ),
        UI.row("Synchroniser Garmin", Garmin.status(), () =>
          Garmin.open(redraw),
        ),
        UI.row("Importer un fichier", "Garmin, Strava, GPX ou TCX", () =>
          importer(redraw),
        ),
        UI.row(
          "Envoyer vers Calendrier",
          "Fichier .ics pour l’iPhone",
          exportIcs,
        ),
      ),
    );
  }
  /** @param {Entry|null} entry @param {()=>void} done */
  function editor(entry, done) {
    let sport = entry?.sport || "run",
      kind = entry?.kind || (selected <= today() ? "activity" : "session");
    let effort = entry
      ? entry.intensity >= 7
        ? "hard"
        : entry.intensity >= 5
          ? "mid"
          : "easy"
      : "easy";
    const initialEffort = effort;
    const when = UI.input("date", entry?.date || selected, {
      min: "2000-01-01",
      max: "2099-12-31",
      required: true,
    });
    const title = UI.input("text", entry?.title || "", {
      maxlength: 160,
      placeholder: "Facultatif",
    });
    const minutes = UI.decimal(
      entry ? Math.round(entry.minutes * 10) / 10 : 45,
    );
    const km = UI.decimal(entry?.distanceKm || "", {
      placeholder: "Facultatif",
    });
    const remove = () => {
      const before = state.events;
      state.events = before.filter((e) => e.id !== entry?.id);
      if (!save()) state.events = before;
      else if (entry?.id.startsWith("garmin_")) Garmin.ignore([entry.id]);
      s.close();
      done();
    };
    const s = UI.sheet({
      title: entry ? "Modifier l’activité" : "Nouvelle activité",
      body: [
        UI.segmented(
          "Sport",
          Object.entries({ ...sports, strength: "Renfo" }),
          sport,
          (v) => (sport = v),
        ),
        UI.segmented(
          "Type",
          Object.entries(KINDS).map(([k, v]) => [
            k,
            k === "race" ? "Course officielle" : v,
          ]),
          kind,
          (v) => (kind = v),
        ),
        UI.field("Date", when),
        h(
          "div",
          { class: "two" },
          UI.field("Durée (min)", minutes),
          UI.field("Distance (km)", km),
        ),
        h(
          "div",
          { class: "field" },
          h("span", {}, "Effort"),
          UI.segmented(
            "Effort",
            [
              ["easy", "Facile"],
              ["mid", "Soutenu"],
              ["hard", "Intense"],
            ],
            effort,
            (v) => (effort = v),
          ),
          h(
            "small",
            {},
            "Une sortie intense ou une compétition allège les abdos des deux jours suivants.",
          ),
        ),
        UI.field("Nom", title),
      ],
      footer: [
        UI.button(
          "Enregistrer",
          () => {
            const m = UI.readDecimal(minutes, 0, 10080),
              d = UI.readDecimal(km, 0, 5000, 3);
            if (!validDate(when.value)) return UI.toast("Choisis une date.");
            if (Number.isNaN(m) || Number.isNaN(d))
              return UI.toast("Vérifie la durée et la distance.");
            const next = {
              id: entry?.id || uid(),
              date: when.value,
              title:
                title.value.trim() ||
                (kind === "recovery"
                  ? "Repos"
                  : kind === "race"
                    ? "Compétition"
                    : sports[sport]),
              sport,
              kind,
              minutes: m ?? 0,
              intensity:
                entry && effort === initialEffort
                  ? entry.intensity
                  : { easy: 3, mid: 5, hard: 8 }[effort],
              distanceKm: d ?? 0,
              done: kind === "activity",
              source: entry?.source || "Manuel",
            };
            const before = state;
            try {
              state = validate({
                ...state,
                events: [...state.events.filter((e) => e.id !== next.id), next],
              });
            } catch {
              return UI.toast("Vérifie les valeurs saisies.");
            }
            if (!save()) return void (state = before);
            selected = next.date;
            month = selected.slice(0, 7);
            s.close();
            done();
          },
          "primary",
        ),
        entry && UI.button("Supprimer", remove, "danger-text"),
      ],
    });
  }
  /** Déplace une séance Tempo. */
  function move(id, current, done) {
    const when = UI.input("date", current, {
      min: "2027-01-01",
      max: "2027-12-31",
      required: true,
    });
    const s = UI.sheet({
      title: "Déplacer la séance",
      body: [
        UI.field("Nouvelle date", when),
        h(
          "p",
          { class: "muted" },
          "Garde au moins un jour complet entre deux séances d’abdos.",
        ),
      ],
      footer: UI.button(
        "Déplacer",
        () => {
          if (!validDate(when.value) || !when.value.startsWith("2027"))
            return UI.toast("Choisis une date en 2027.");
          const before = state.moves;
          state.moves = { ...before, [id]: when.value };
          if (!save()) return void (state.moves = before);
          s.close();
          done();
        },
        "primary",
      ),
    });
  }
  function program(done) {
    let sport = "run",
      mode = "easy";
    const start = UI.input("date", today(), {
      min: "2000-01-01",
      max: "2099-10-31",
      required: true,
    });
    const duration = UI.input("number", 25, {
      min: 10,
      max: 180,
      inputmode: "numeric",
    });
    const s = UI.sheet({
      title: "Programme de 8 semaines",
      body: [
        h(
          "p",
          { class: "muted" },
          "3 sorties par semaine, avec une semaine allégée sur quatre. Garde une allure qui permet de parler.",
        ),
        UI.segmented(
          "Sport",
          [
            ["run", "Course"],
            ["bike", "Vélo"],
          ],
          sport,
          (v) => (sport = v),
        ),
        UI.segmented(
          "Rythme",
          [
            ["easy", "Tout en facile"],
            ["regular", "Une sortie variée"],
          ],
          mode,
          (v) => (mode = v),
        ),
        UI.field("Première sortie", start),
        UI.field("Durée d’une sortie facile (min)", duration),
      ],
      footer: UI.button(
        "Ajouter les 24 sorties",
        () => {
          const base = Number(duration.value);
          if (!validDate(start.value) || !(base >= 10 && base <= 180))
            return UI.toast("Vérifie la date et la durée (10 à 180 min).");
          if (state.events.length + 24 > 3000)
            return UI.toast("Limite de 3 000 activités atteinte.");
          const label = sport === "run" ? "Course" : "Vélo";
          const generated = Array.from({ length: 24 }, (_, n) => {
            const week = Math.floor(n / 3),
              day = n % 3,
              light = week % 4 === 3;
            const varied = mode === "regular" && day === 1 && !light;
            return {
              id: uid(),
              date: addDays(start.value, week * 7 + [0, 2, 5][day]),
              title:
                label +
                " · " +
                (day === 2
                  ? "sortie longue facile"
                  : !varied
                    ? "endurance facile"
                    : sport === "run"
                      ? "4 × 1 min soutenue, 2 min facile"
                      : "5 × 1 min de cadence souple"),
              sport: /** @type {Sport} */ (sport),
              kind: /** @type {'session'} */ ("session"),
              minutes: Math.round(
                base *
                  (1 + Math.min(week, 5) * 0.04) *
                  (light ? 0.75 : 1) *
                  (day === 2 ? 1.2 : 1),
              ),
              intensity: varied ? 6 : 3,
              distanceKm: 0,
              done: false,
              source: "Programme 8 semaines",
            };
          });
          const before = state.events;
          state.events = [...before, ...generated];
          if (!save()) return void (state.events = before);
          selected = start.value;
          month = selected.slice(0, 7);
          s.close();
          done();
        },
        "primary",
      ),
    });
  }
  function importer(done) {
    const picker = UI.input("file", undefined, {
      accept: ".gpx,.tcx,.csv,.json",
      class: "file",
    });
    const result = h("p", { class: "note", role: "status", hidden: true });
    picker.onchange = async () => {
      const file = picker.files?.[0];
      if (!file) return;
      try {
        if (file.size > 15 * 1024 * 1024)
          throw Error("Fichier trop volumineux (15 Mo maximum).");
        const r = importActivities(parseFile(await file.text(), file.name));
        result.textContent = `${UI.plural(r.added, "sortie ajoutée", "sorties ajoutées")}, ${UI.plural(r.duplicates, "doublon ignoré", "doublons ignorés")}.`;
        done();
      } catch (e) {
        result.textContent =
          e instanceof SyntaxError
            ? "Fichier illisible."
            : e.message || "Import impossible.";
      }
      result.hidden = false;
      picker.value = "";
    };
    UI.sheet({
      title: "Importer un fichier",
      body: [
        UI.field(
          "Choisis un fichier",
          picker,
          "JSON du connecteur Garmin, CSV Garmin ou Strava, GPX, TCX.",
        ),
        result,
        h(
          "p",
          { class: "muted" },
          "Les sorties déjà présentes sont ignorées. Elles arrivent avec un effort facile, à corriger si besoin.",
        ),
        h(
          "a",
          {
            href: "https://github.com/AurelienLenoir/tempo/tree/main/garmin",
            target: "_blank",
            rel: "noopener noreferrer",
          },
          "Installer le connecteur Garmin sur Mac",
        ),
      ],
    });
  }
  return {
    page,
    move,
    on,
    mark,
    date,
    advice,
    importer,
    importActivities,
    syncGarmin,
    exportData,
    importData,
    show: (day) => ((selected = day), (month = day.slice(0, 7))),
  };
})();
