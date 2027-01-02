/* Navigation, onglets Aujourd’hui et Profil, feuille de séance, mises à jour. */
const App = (() => {
  const main = document.querySelector("main"),
    nav = document.querySelector("nav");
  const TABS = [
    ["today", "Aujourd’hui", today],
    ["plan", "Planning", (root) => Planning.page(root)],
    ["progress", "Progrès", (root) => Progress.page(root)],
    ["profile", "Profil", profile],
  ];
  let tab = "today",
    renderedDay = Core.today();
  function refresh() {
    renderedDay = Core.today();
    const focus = document.activeElement?.closest("main") ? null : undefined;
    TABS.find(([id]) => id === tab)[2](main);
    nav.replaceChildren(
      ...TABS.map(([id, label]) =>
        h(
          "button",
          {
            type: "button",
            "aria-current": id === tab ? "page" : null,
            onclick: () => go(id),
          },
          UI.icon(id),
          h("span", {}, label),
        ),
      ),
    );
    if (focus === null) main.focus({ preventScroll: true });
  }
  /** Redessine les écrans qui montrent le calendrier, jamais sous une feuille ouverte. */
  function refreshCalendar() {
    if (document.querySelector("dialog[open]"))
      return void setTimeout(refreshCalendar, 1000);
    if (tab === "today" || tab === "plan") refresh();
  }
  function go(next) {
    tab = next;
    refresh();
    scrollTo(0, 0);
  }

  /* ---------- Aujourd’hui ---------- */
  function today(root) {
    const now = Core.today(),
      week = Core.weekOf(new Date()),
      next = Core.nextSession(),
      paused = Session.saved();
    const slots = Core.slots(week),
      done = slots.filter((a) => Core.isDone(week, a)).length;
    root.replaceChildren(
      ...[
        h("header", { class: "page-head" }, h("h1", {}, UI.day(now))),
        Core.state.warning && h("p", { class: "note" }, Core.state.warning),
        Core.blocked()
          ? blockedCard()
          : paused
            ? pausedCard(paused)
            : next
              ? sessionCard(next, Core.weekDone(week))
              : h(
                  "p",
                  { class: "note" },
                  "Les séances de 2027 sont derrière toi. Bravo !",
                ),
        !Core.state.profile &&
          h(
            "div",
            { class: "card rows" },
            UI.row(
              "Règle ton niveau et ton matériel",
              "Une minute, une seule fois",
              () => go("profile"),
            ),
          ),
        h(
          "section",
          { class: "group" },
          h(
            "div",
            { class: "split" },
            h(
              "h2",
              {},
              now < Core.weekDay(0, 0) ? "Première semaine" : "Cette semaine",
            ),
            h(
              "span",
              { class: "tally" },
              UI.slashes(slots.map((a) => (Core.isDone(week, a) ? "on" : ""))),
              `${done} sur ${slots.length}`,
            ),
          ),
          h(
            "div",
            { class: "week" },
            Array.from({ length: 7 }, (_, i) => {
              const day = Core.weekDay(week, i),
                list = Planning.on(day);
              return h(
                "button",
                {
                  type: "button",
                  class: "week-day" + (day === now ? " today" : ""),
                  "aria-label":
                    UI.day(day) +
                    (list.length
                      ? ", " + list.map((e) => e.title).join(", ")
                      : ""),
                  onclick: () => (Planning.show(day), go("plan")),
                },
                h("small", {}, "LMMJVSD"[i]),
                h("b", {}, String(Number(day.slice(8)))),
                h(
                  "span",
                  { class: "marks" },
                  list.slice(0, 3).map(Planning.mark),
                ),
              );
            }),
          ),
        ),
      ].filter(Boolean),
    );
  }
  function when(week, a) {
    const date = Core.scheduled(week, a),
      gap = Math.round(
        (Date.parse(date) - Date.parse(Core.today())) / 86400000,
      );
    return gap === 0
      ? "Aujourd’hui"
      : gap === 1
        ? "Demain"
        : gap < 0
          ? "À rattraper, prévue " +
            UI.day(date, { weekday: "long" }).toLowerCase()
          : UI.day(date);
  }
  const gearText = (workout) => {
    const names = { Bande: "élastique", Ballon: "ballon", Roue: "roue" };
    const used = [
      ...new Set(
        workout.moves
          .map((m) => names[Training.gearOf(m.name)])
          .filter(Boolean),
      ),
    ];
    return used.length ? used.join(" et ") : "sans matériel";
  };
  function sessionCard({ week, a }, weekDone) {
    const workout = Core.workout(week, a),
      plan = Training.adapt(workout.moves, workout.rounds),
      advice = Core.advice(week, a);
    const open = () => openSession(week, a);
    return h(
      "section",
      { class: "hero" },
      h(
        "button",
        {
          type: "button",
          class: "hero-main",
          onclick: open,
          "aria-label": "Voir la séance " + Core.title(week, a),
        },
        h(
          "span",
          { class: "hero-when" },
          weekDone
            ? "Semaine validée. Prochaine : " + when(week, a).toLowerCase()
            : Core.scheduled(week, a) > Core.today()
              ? "Prochaine séance : " + when(week, a).toLowerCase()
              : when(week, a),
        ),
        h("tempo-demo", { move: workout.moves[0].name }),
        h("span", { class: "hero-title" }, Core.title(week, a)),
        h(
          "span",
          {},
          `${plan.minutes} min, ${workout.moves.length} exercices, ${gearText(workout)}`,
        ),
        (advice.easy || Core.isLight(week)) &&
          h(
            "span",
            { class: "hero-note" },
            advice.easy ? advice.reason : "Semaine allégée pour récupérer.",
          ),
      ),
      h(
        "div",
        { class: "hero-actions" },
        UI.button("Commencer", () => Session.start(week, a, plan), "dark"),
        UI.button("Adapter", open, "glass"),
      ),
    );
  }
  function pausedCard(d) {
    return h(
      "section",
      { class: "hero" },
      h(
        "div",
        { class: "hero-main" },
        h("span", { class: "hero-when" }, "Séance en pause"),
        h("span", { class: "hero-title" }, Core.title(d.week, d.a)),
        h("span", {}, "Tu reprends exactement là où tu t’es arrêté."),
      ),
      h(
        "div",
        { class: "hero-actions" },
        UI.button("Reprendre", () => Session.resume(), "dark"),
        UI.button(
          "Abandonner",
          async () => {
            if (
              await UI.confirm(
                "Abandonner cette séance ?",
                "Ta progression dans la séance sera perdue. Tu pourras la refaire depuis le début.",
                "Abandonner",
                true,
              )
            ) {
              Session.forget();
              refresh();
            }
          },
          "glass",
        ),
      ),
    );
  }
  function blockedCard() {
    const pain = Core.blocked() === "pain";
    return h(
      "section",
      { class: "card pad" },
      h("h2", {}, "Séances en pause"),
      h(
        "p",
        { class: "muted" },
        pain
          ? "Tu as signalé une douleur ou une blessure. Demande un avis médical avant de reprendre."
          : "Ce programme est conçu pour les adultes.",
      ),
      pain &&
        UI.button(
          "Je peux reprendre",
          () => (Core.setProfile({ pain: false }), refresh()),
          "primary",
        ),
    );
  }

  /* ---------- Feuille de séance ---------- */
  function openSession(week, a) {
    const done = Core.isDone(week, a);
    if (Core.blocked() && !done) return go("today");
    const base = Core.workout(week, a),
      options = {
        tired: false,
        minutes: 0,
        bodyweight: false,
        deltas: new Map(),
      };
    let moves = base.moves,
      opened = -1,
      plan;
    const list = h("div", { class: "card rows" });
    const foot = () =>
      done
        ? UI.button(
            "Modifier le ressenti",
            () => (s.close(), finish(week, a)),
            "primary",
          )
        : [
            UI.button(
              `Commencer, ${plan.minutes} min`,
              () => (s.close(), Session.start(week, a, plan)),
              "primary",
            ),
            h(
              "div",
              { class: "two" },
              UI.button(
                "Déplacer",
                () => (
                  s.close(),
                  Planning.move(
                    Core.sessionId(week, a),
                    Core.scheduled(week, a),
                    refresh,
                  )
                ),
                "small",
              ),
              UI.button(
                "Déjà faite",
                () => (s.close(), finish(week, a)),
                "small",
              ),
            ),
          ];
    function draw() {
      plan = done
        ? { ...base, minutes: 0 }
        : Training.adapt(moves, base.rounds, options);
      list.replaceChildren(
        ...plan.moves.map((m, i) => {
          const open = i === opened,
            p = Training.progression(m.name);
          return h(
            "div",
            { class: "move" + (open ? " open" : "") },
            h(
              "button",
              {
                type: "button",
                class: "row",
                "aria-expanded": String(open),
                onclick: () => ((opened = open ? -1 : i), draw()),
              },
              Training.animated(m.name)
                ? h("tempo-demo", { move: m.name, still: true })
                : h("span", { class: "thumb" }, UI.slashes(["on", "on", "on"])),
              h(
                "span",
                { class: "row-text" },
                h("b", {}, Names.of(m.name)),
                h("small", {}, m.dose),
              ),
              UI.icon("down"),
            ),
            open &&
              h(
                "div",
                { class: "move-detail" },
                Training.guide(m.name, m.tip),
                !done &&
                  p.last !== null &&
                  p.trend !== "maintain" &&
                  !(p.trend === "increase" && Tiers.info(m.name)?.harder) &&
                  h("p", { class: "note" }, p.message),
                !done && tier(m),
                !done &&
                  h(
                    "div",
                    { class: "actions" },
                    suggestion(m, p),
                    UI.button("Remplacer", () => swap(i), "small"),
                  ),
              ),
          );
        }),
      );
      s?.setFoot(foot());
      meta.textContent =
        `${UI.plural(plan.rounds, "tour")}, 30 s de repos entre les exercices` +
        (plan.rounds > 1 ? " et 1 min entre les tours" : "");
    }
    /** Palier en cours, et les changements possibles. */
    function tier(m) {
      const t = Tiers.info(m.name);
      if (!t) return null;
      const change = (by) => () => {
        if (!Tiers.move(t.id, by)) return;
        const fresh = Core.workout(week, a).moves;
        moves = moves.map((x, j) =>
          Tiers.idOf(x.name) === t.id ? fresh[j] : x,
        );
        draw();
      };
      return h(
        "div",
        { class: "tier" },
        h(
          "p",
          {},
          UI.slashes(
            Array.from({ length: t.size }, (_, n) => (n < t.rank ? "on" : "")),
          ),
          h("b", {}, `Palier ${t.rank} sur ${t.size}`),
        ),
        t.harder &&
          h(
            "p",
            { class: "muted small" },
            `Ensuite : ${t.harder}. ` +
              (t.ready > 0
                ? "Tu peux y aller."
                : `Proposé après deux séances faciles (${t.easy} sur 2).`),
          ),
        h(
          "div",
          { class: "actions" },
          t.ready > 0 &&
            UI.button("Passer au palier suivant", change(1), "small primary"),
          t.easier && UI.button("Palier précédent", change(-1), "small"),
        ),
      );
    }
    function suggestion(m, p) {
      const delta = p.trend === "increase" ? 1 : p.trend === "reduce" ? -1 : 0;
      if (
        !delta ||
        (delta > 0 && (options.tired || Tiers.info(m.name)?.harder))
      )
        return null;
      const active = options.deltas.has(m.name),
        step = m.seconds ? "3 s" : "1 répétition";
      return UI.button(
        active
          ? "Annuler l’ajustement"
          : delta > 0
            ? "Essayer + " + step
            : "Alléger de " + step,
        () => {
          if (active) options.deltas.delete(m.name);
          else options.deltas.set(m.name, delta);
          draw();
        },
        "small",
      );
    }
    function swap(i) {
      const picker = UI.sheet({
        title: "Remplacer par",
        kind: "tall",
        body: h(
          "div",
          { class: "card rows" },
          Training.alternatives(plan.moves[i].name, options.bodyweight).map(
            (e) =>
              UI.row(Names.of(e.name), e.group, () => {
                const { group: _, ...move } = e;
                moves = moves.map((m, j) => (j === i ? move : m));
                picker.close();
                draw();
              }),
          ),
        ),
      });
    }
    const meta = h("p", { class: "muted small" });
    const hasGear = base.moves.some((m) => Training.gearOf(m.name) !== "Aucun");
    let s;
    draw();
    s = UI.sheet({
      title: Core.title(week, a),
      kind: "tall",
      body: [
        h(
          "p",
          { class: "muted" },
          done
            ? "Faite le " +
                UI.day(Core.state.log[Core.sessionId(week, a)]).toLowerCase()
            : when(week, a),
        ),
        !done &&
          h(
            "div",
            { class: "stack" },
            UI.segmented(
              "Forme du jour",
              [
                [false, "En forme"],
                [true, "Fatigué"],
              ],
              false,
              (v) => ((options.tired = v), draw()),
            ),
            UI.segmented(
              "Temps disponible",
              [
                [0, "Complète"],
                [15, "15 min"],
                [10, "10 min"],
                [7, "7 min"],
              ],
              0,
              (v) => ((options.minutes = v), draw()),
            ),
            hasGear &&
              UI.segmented(
                "Matériel du jour",
                [
                  [false, "Avec mon matériel"],
                  [true, "Sans matériel"],
                ],
                false,
                (v) => ((options.bodyweight = v), draw()),
              ),
          ),
        list,
        meta,
        !done &&
          UI.button(
            "J’ai une douleur aujourd’hui",
            async () => {
              if (
                !(await UI.confirm(
                  "Mettre les séances en pause ?",
                  "N’entraîne pas une zone douloureuse. Tu pourras reprendre en un toucher depuis Aujourd’hui.",
                  "Mettre en pause",
                ))
              )
                return;
              Core.setProfile({ pain: true });
              s.close();
              go("today");
            },
            "link",
          ),
      ],
      footer: foot(),
    });
  }
  /** Changements de palier à proposer pour les exercices qui viennent d’être notés. */
  function proposals(completed) {
    const seen = new Map();
    for (const name of Object.keys(completed.ratings || {})) {
      const t = Tiers.info(name);
      if (t?.ready) seen.set(t.id, t);
    }
    return [...seen.values()].map((t) => {
      const up = t.ready > 0,
        answer = h("p", { class: "muted small", role: "status" });
      const accept = UI.button(
        up ? "Passer au palier suivant" : "Revenir à cette version",
        () => {
          if (!Tiers.move(t.id, t.ready)) return;
          answer.textContent = "C’est noté pour la prochaine séance.";
          accept.remove();
        },
        "small",
      );
      return h(
        "section",
        { class: "card pad tier" },
        h("b", {}, up ? t.harder : t.easier),
        h(
          "p",
          { class: "muted small" },
          up
            ? `Deux séances faciles sur « ${t.title} ». Cette version est plus dure, avec moins de volume.`
            : `« ${t.title} » reste difficile. Cette version est plus douce.`,
        ),
        accept,
        answer,
      );
    });
  }
  /** Fin de séance, ou saisie après coup. */
  function finish(week, a, completed = null) {
    const id = Core.sessionId(week, a),
      done = Core.isDone(week, a),
      now = Core.today();
    let rating = Core.state.plans[id]?.rating ?? null;
    const date = UI.input(
      "date",
      Core.state.log[id] || (now > "2027-12-31" ? "2027-12-31" : now),
      {
        min: "2027-01-01",
        max: now > "2027-12-31" ? "2027-12-31" : now,
        required: true,
      },
    );
    const choices = h("div", {
      class: "choices",
      role: "radiogroup",
      "aria-label": "Ressenti",
    });
    const hints = [
      "La prochaine sera un peu plus dure",
      "On garde ce niveau",
      "La prochaine sera un peu plus douce",
      "La prochaine sera nettement plus douce",
    ];
    const draw = () =>
      choices.replaceChildren(
        ...Core.FEELINGS.map((label, i) =>
          h(
            "button",
            {
              type: "button",
              role: "radio",
              "aria-checked": String(rating === i),
              onclick: () => ((rating = rating === i ? null : i), draw()),
            },
            h("b", {}, label),
            h("small", {}, hints[i]),
          ),
        ),
      );
    draw();
    // Le dernier exercice n’est suivi d’aucun repos : il se note ici.
    const last = completed?.moves.at(-1).name,
      unrated = last && !completed.ratings?.[last] && last;
    const s = UI.sheet({
      title: completed ? "Séance terminée" : done ? "Ressenti" : "Séance faite",
      body: [
        h(
          "p",
          { class: "muted" },
          `Comment c’était, ${Core.title(week, a).toLowerCase()} ?`,
        ),
        choices,
        unrated &&
          h(
            "div",
            { class: "rate" },
            h("p", {}, h("b", {}, Names.of(unrated)), ", c’était comment ?"),
            Session.rate(completed, unrated),
          ),
        UI.field("Date", date),
      ],
      footer: [
        UI.button(
          "Enregistrer",
          () => {
            if (!/^2027-/.test(date.value) || date.value > now)
              return UI.toast("Choisis une date de 2027 déjà passée.");
            if (!Core.complete(week, a, date.value, rating, completed)) return;
            const saved = Session.saved();
            if (!saved || (saved.week === week && saved.a === a))
              Session.forget();
            if (!completed) {
              s.close();
              return;
            }
            const total = Object.keys(Core.state.log).length,
              before = Tiers.snapshot(),
              light = completed.light ?? true;
            const notes = Training.saveRatings(completed);
            Tiers.record(completed.ratings || {}, light);
            s.set(
              h(
                "div",
                { class: "celebrate" },
                UI.slashes(["on", "on", "on"]),
                h(
                  "p",
                  {},
                  h("b", {}, UI.plural(total, "séance")),
                  ` sur ${Core.sessions().length}`,
                ),
                h(
                  "p",
                  { class: "muted" },
                  Core.weekDone(week)
                    ? "Ta semaine est validée. Place à la récupération."
                    : "Laisse au moins un jour complet avant la prochaine.",
                ),
                proposals(completed),
              ),
              [
                UI.button("Terminer", () => s.close(), "primary"),
                UI.button(
                  "Noter le détail par exercice",
                  () => (
                    s.close(),
                    Training.review(completed, notes, (ratings) =>
                      Tiers.record(ratings, light, before),
                    )
                  ),
                ),
              ],
              "C’est enregistré",
            );
          },
          "primary",
        ),
        done &&
          UI.button(
            "Annuler cette séance",
            async () => {
              if (
                !(await UI.confirm(
                  "Retirer cette séance ?",
                  "Elle redeviendra à faire et son ressenti sera effacé.",
                  "Retirer",
                  true,
                ))
              )
                return;
              Core.uncomplete(week, a);
              s.close();
            },
            "danger-text",
          ),
      ],
      onclose: refresh,
    });
  }

  /* ---------- Profil ---------- */
  function profile(root) {
    const p = Core.profile();
    const set = (patch, redraw = false) => {
      try {
        Core.setProfile(patch);
      } catch {
        UI.toast("Valeur non enregistrée. Vérifie le nombre saisi.");
      }
      if (redraw) refresh();
    };
    const numberRow = (key, label, hint, min, max, digits) => {
      const control = UI.decimal(p[key], {
        class: "inline",
        placeholder: "—",
        "aria-label": label,
      });
      control.onchange = () => {
        const v = UI.readDecimal(control, min, max, digits || 1);
        if (
          Number.isNaN(v) ||
          (!digits && v !== null && !Number.isInteger(v))
        ) {
          control.value = String(Core.profile()[key]).replace(".", ",");
          return UI.toast(`Saisis un nombre entre ${min} et ${max}.`);
        }
        set({ [key]: v === null ? "" : String(v) });
      };
      return h(
        "label",
        { class: "row" },
        h(
          "span",
          { class: "row-text" },
          h("b", {}, label),
          hint && h("small", {}, hint),
        ),
        control,
      );
    };
    root.replaceChildren(
      h("header", { class: "page-head" }, h("h1", {}, "Profil")),
      h(
        "section",
        { class: "group" },
        h("h2", {}, "Niveau en abdos"),
        UI.segmented(
          "Niveau",
          [
            ["new", "Débutant"],
            ["regular", "Régulier"],
            ["trained", "Confirmé"],
          ],
          p.level,
          (v) => set({ level: v }),
        ),
      ),
      UI.group(
        "Mes séances d’abdos",
        UI.row(
          "Jours et nombre de séances",
          UI.plural(Planning.days(51).length, "séance") + " par semaine",
          () => Planning.chooseDays(refresh),
          Planning.dayList(Planning.days(51)),
        ),
      ),
      UI.group(
        "Mes autres sports",
        numberRow("run", "Course", "km par semaine", 0, 500, 1),
        numberRow("bike", "Vélo", "sorties par semaine", 0, 40),
        UI.toggle(
          "Semaine chargée",
          "Allège les séances tant que c’est activé",
          p.fatigue,
          (v) => set({ fatigue: v }),
        ),
      ),
      UI.group(
        "Mon matériel",
        UI.toggle("Roue à abdos", "", p.wheel, (v) => set({ wheel: v }, true)),
        p.wheel &&
          UI.toggle(
            "Je la maîtrise à genoux",
            "Sans creuser le dos. Sinon, elle reste de côté.",
            p.mastered,
            (v) => set({ mastered: v }),
          ),
        UI.toggle("Élastiques", "", p.band, (v) => set({ band: v }, true)),
        p.band &&
          UI.row(
            "Résistances",
            p.bands
              ? Core.parseBands(p.bands)
                  .map((kg) => UI.number(kg))
                  .join(", ") + " kg"
              : "À renseigner si tu les connais",
            openBands,
            Core.bandName(p.selected),
          ),
        UI.toggle("Ballon de gym", "", p.ball, (v) => set({ ball: v })),
        UI.toggle(
          "Haltères",
          "Pour les exercices de remplacement",
          p.dumbbell,
          (v) => set({ dumbbell: v }),
        ),
      ),
      UI.group(
        "Pendant la séance",
        UI.toggle(
          "Bips",
          "Aux trois dernières secondes",
          Core.state.prefs.signal,
          (v) => Core.setPrefs({ signal: v }),
        ),
        UI.toggle(
          "Voix",
          "Annonce chaque exercice",
          Core.state.prefs.voice,
          (v) => Core.setPrefs({ voice: v }),
        ),
        UI.row(
          "Ma voix",
          "Enregistre les annonces toi-même",
          () => Studio.open(refresh),
          Studio.summary(),
        ),
        UI.toggle(
          "Mains libres",
          "Enchaîne aussi les répétitions, 4 s chacune",
          Core.state.prefs.auto,
          (v) => Core.setPrefs({ auto: v }),
        ),
      ),
      UI.group(
        "Comprendre",
        UI.row("Exercices", "Les 40 mouvements expliqués", () =>
          Training.openLibrary(),
        ),
        UI.row("Le programme", "Comment l’année est construite", openProgram),
      ),
      UI.group(
        "Mes données",
        UI.row("Sauvegarder", "Un fichier à garder dans iCloud Drive", () =>
          UI.download(
            Core.exportJson(),
            "tempo-" + Core.today() + ".json",
            "application/json",
          ),
        ),
        UI.row("Restaurer", "Depuis un fichier de sauvegarde", restore),
        numberRow("age", "Âge", "Le programme s’adresse aux adultes", 1, 120),
      ),
      h(
        "p",
        { class: "muted small" },
        "Tout reste sur ce téléphone. La sauvegarde ne contient ni les photos, à sauvegarder depuis Progrès, ni ta voix, à sauvegarder depuis Ma voix.",
      ),
      h(
        "p",
        { class: "version" },
        "Tempo v" + Updates.version,
        UI.button(
          "Vérifier les mises à jour",
          () => Updates.check(true),
          "link",
        ),
      ),
    );
  }
  function openBands() {
    const p = Core.profile();
    const kg = UI.input("text", p.bands, {
      maxlength: 150,
      placeholder: "5 10 15 20",
      autocomplete: "off",
    });
    const pick = h("select", {});
    const values = () => {
      try {
        return Core.parseBands(kg.value);
      } catch {
        return null;
      }
    };
    const draw = () => {
      const current = pick.value || p.selected,
        keys = [
          ...Object.keys(Core.STRENGTHS),
          ...(values() || []).map(String),
        ];
      pick.replaceChildren(
        ...keys.map((k) => h("option", { value: k }, Core.bandName(k))),
      );
      pick.value = keys.includes(current) ? current : "light";
    };
    kg.oninput = draw;
    draw();
    const s = UI.sheet({
      title: "Élastiques",
      body: [
        UI.field(
          "Résistances que tu possèdes (kg)",
          kg,
          "Sépare les valeurs par des espaces.",
        ),
        UI.field(
          "Celle à utiliser",
          pick,
          "En semaine allégée, Tempo repasse sur une bande légère.",
        ),
      ],
      footer: UI.button(
        "Enregistrer",
        () => {
          if (!values())
            return UI.toast(
              "Écris des kilos séparés par des espaces, par exemple 5 10 15.",
            );
          if (Core.setProfile({ bands: kg.value.trim(), selected: pick.value }))
            s.close();
        },
        "primary",
      ),
      onclose: refresh,
    });
  }
  function openProgram() {
    const about = [
      "Apprends à respirer sous tension.",
      "Jusqu’à trois tours si la technique suit.",
      "Mouvements ralentis, pause de 2 secondes.",
      "Des séries plus longues, sans perdre le contrôle.",
    ];
    UI.sheet({
      title: "Le programme",
      kind: "tall",
      body: [
        h(
          "p",
          {},
          "De une à trois séances par semaine, selon les jours choisis dans Profil. L’année va du 4 janvier au 31 décembre 2027, en quatre blocs de 13 semaines.",
        ),
        h(
          "div",
          { class: "card rows" },
          Core.PHASES.map((name, i) =>
            h(
              "div",
              { class: "row" },
              h(
                "span",
                { class: "row-text" },
                h("b", {}, name),
                h("small", {}, about[i]),
              ),
              h(
                "span",
                { class: "row-value" },
                `S${13 * i + 1} à S${13 * i + 13}`,
              ),
            ),
          ),
        ),
        h("h3", {}, "Ce qui fait varier une séance"),
        h(
          "p",
          {},
          "Ton niveau et ton dernier ressenti règlent les répétitions. Les semaines 4, 8, 12 et 13 de chaque bloc sont allégées. Le volume baisse aussi dès 40 km de course ou 4 sorties vélo par semaine, ou dès 25 km avec 2 sorties.",
        ),
        h("p", {}, "Ne double pas une séance manquée."),
        h("h3", {}, "Pour voir tes abdos"),
        h(
          "p",
          {},
          "Ces exercices renforcent le ventre, mais ne choisissent pas où tu perds du gras. C’est l’ensemble qui compte : tes sorties, du renforcement du corps entier, des repas équilibrés et de la récupération. Le tour de taille est le meilleur repère.",
        ),
        h(
          "a",
          {
            href: "https://pubmed.ncbi.nlm.nih.gov/21804427/",
            target: "_blank",
            rel: "noopener noreferrer",
          },
          "Lire l’étude sur les exercices abdominaux",
        ),
      ],
    });
  }
  function restore() {
    const picker = UI.input("file", undefined, {
      accept: ".json,application/json",
    });
    picker.onchange = async () => {
      try {
        if (!Core.importJson(await picker.files[0].text())) return;
        refresh();
        UI.toast("Sauvegarde restaurée.");
      } catch {
        UI.toast("Ce fichier n’est pas une sauvegarde Tempo valide.");
      }
    };
    picker.click();
  }
  // Après minuit ou un retour dans l’app, l’écran doit montrer le bon jour.
  document.addEventListener("visibilitychange", () => {
    if (
      !document.hidden &&
      renderedDay !== Core.today() &&
      !document.querySelector("dialog[open]")
    )
      refresh();
  });
  return { refresh, refreshCalendar, go, openSession, finish };
})();

const Updates = (() => {
  const version = document.documentElement.dataset.version;
  const sw = location.protocol === "file:" ? null : navigator.serviceWorker;
  let registration,
    checking = false,
    ready = false;
  /** Compare la page affichée à la version installée hors ligne. */
  function compare(manual = false) {
    if (!sw?.controller) return;
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => {
      channel.port1.close();
      if (event.data === version) {
        if (manual) UI.toast("Tempo est à jour.");
      } else if (!ready || manual) {
        ready = true;
        // Jamais pendant une séance : le message attend la fermeture du lecteur.
        const offer = () =>
          document.querySelector("dialog[open]")
            ? setTimeout(offer, 3000)
            : UI.toast("Nouvelle version prête.", {
                label: "Recharger",
                run: () => location.reload(),
              });
        offer();
      }
    };
    sw.controller.postMessage("tempo-version", [channel.port2]);
  }
  async function check(manual = false) {
    if (!sw || checking) return;
    checking = true;
    try {
      const reg = await registration;
      if (!reg.installing) await reg.update();
      const candidate = reg.installing || reg.waiting;
      if (!candidate) return compare(manual);
      if (manual) UI.toast("Installation en cours…");
      candidate.addEventListener("statechange", () => {
        if (candidate.state === "activated") compare(manual);
        if (candidate.state === "redundant" && manual)
          UI.toast("Échec de la mise à jour. Réessaie en ligne.");
      });
    } catch {
      if (manual) UI.toast("Vérification impossible. Réessaie en ligne.");
    } finally {
      checking = false;
    }
  }
  if (sw) {
    sw.addEventListener("controllerchange", () => compare());
    registration = sw.register("./sw.js", { updateViaCache: "none" });
    registration.then(() => compare()).catch(() => {});
    document.addEventListener(
      "visibilitychange",
      () => !document.hidden && check(),
    );
    window.addEventListener("online", () => check());
  }
  return { version, check };
})();
// Demande au navigateur de ne pas effacer les données locales.
navigator.storage?.persist?.().catch(() => {});
App.refresh();
Garmin.start();
