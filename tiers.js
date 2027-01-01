/* Paliers : chaque exercice du programme a des versions de plus en plus dures.
   Un palier se propose après deux séances faciles, jamais sans l’accord d’Aurélien. */
const Tiers = (() => {
  const KEY = Core.KEY + ".tiers",
    NEEDED = 2,
    SIDES = ["gauche", "droit"];
  // [nom, consigne, options]. « @ » vaut gauche et droit : les deux côtés avancent ensemble.
  // Sans consigne : exercice déjà décrit ailleurs. perSide : répétitions comptées par côté.
  const FAMILIES = {
    deadbug: {
      steps: [
        ["Dead bug"],
        [
          "Dead bug, jambe tendue",
          "Sur le dos, hanches et genoux à 90°. Expire et tends complètement une jambe au ras du sol, bras opposé derrière la tête. Reviens si le dos se creuse.",
        ],
        [
          "Dead bug, jambe tendue et pause",
          "Même mouvement, jambe tendue au ras du sol. Tiens la position 3 secondes en soufflant, puis change de côté.",
        ],
      ],
    },
    plank: {
      // Le premier palier est réservé au niveau débutant, ou à un retour en arrière.
      easyFirst: true,
      steps: [
        ["Planche sur les genoux"],
        ["Planche"],
        [
          "Planche, un pied levé",
          "En planche sur les avant-bras, lève un pied de quelques centimètres sans tourner le bassin. Change de pied à mi-parcours.",
        ],
        [
          "Planche, coudes avancés",
          "En planche, place les coudes un peu devant les épaules. Serre les fessiers et le ventre. Ramène les coudes si le bas du dos se creuse.",
        ],
      ],
    },
    curl: {
      steps: [
        ["Enroulement inversé"],
        [
          "Enroulement inversé, descente lente",
          "Décolle le bassin en expirant, puis redescends vertèbre par vertèbre en 4 secondes. Aucun élan.",
        ],
        [
          "Enroulement inversé, jambes allongées",
          "Pars jambes presque tendues, bas du dos plaqué au sol. Ramène les genoux, décolle le bassin, puis rallonge les jambes lentement. Plie-les plus tôt si le dos se creuse.",
        ],
      ],
    },
    bridge: {
      steps: [
        ["Pont fessier"],
        [
          "Pont fessier, une jambe",
          "Sur le dos, un pied au sol, l’autre jambe tendue. Monte le bassin sans le laisser pencher. Fais toutes les répétitions, puis change de côté.",
          { perSide: true },
        ],
        [
          "Pont fessier, une jambe et pause",
          "Même mouvement sur une jambe. Tiens 3 secondes en haut, bassin horizontal, puis redescends lentement.",
          { perSide: true },
        ],
      ],
    },
    band: {
      steps: [
        ["Pont avec mini-bande"],
        [
          "Pont avec mini-bande, ouverture",
          "Boucle au-dessus des genoux. Monte le bassin, écarte doucement les genoux contre la bande, ramène-les, puis redescends.",
        ],
        [
          "Pont avec mini-bande, ouverture et pause",
          "Boucle au-dessus des genoux. En haut, écarte les genoux et tiens 3 secondes contre la bande avant de redescendre.",
        ],
      ],
    },
    birddog: {
      steps: [
        ["Bird dog"],
        [
          "Bird dog, coude au genou",
          "Tends une jambe et le bras opposé, puis rapproche le coude et le genou sous le ventre. Garde le bassin horizontal.",
        ],
        [
          "Bird dog, coude au genou et pause",
          "Même mouvement. Tiens 3 secondes bras et jambe tendus avant de ramener le coude vers le genou.",
        ],
      ],
    },
    side: {
      steps: [
        ["Planche côté @"],
        [
          "Planche côté @, jambes tendues",
          "Sur l’avant-bras @, coude sous l’épaule, jambes tendues et pieds l’un sur l’autre. Garde le corps aligné.",
        ],
        [
          "Planche côté @, jambe levée",
          "Sur l’avant-bras @, jambes tendues. Lève un peu la jambe du dessus sans basculer. Repose-la si l’alignement se perd.",
        ],
      ],
    },
    taps: {
      easyFirst: true,
      steps: [
        ["Touches à quatre pattes"],
        ["Touches d’épaules"],
        [
          "Touches d’épaules, pieds serrés",
          "En planche haute, pieds joints, touche lentement l’épaule opposée. Alterne sans tourner le bassin.",
        ],
        [
          "Touches d’épaules, pieds serrés et pause",
          "Pieds joints, garde la main sur l’épaule 2 secondes avant de la reposer. Le bassin ne bouge pas.",
        ],
      ],
    },
    march: {
      steps: [
        ["Marche sur le dos"],
        [
          "Marche sur le dos, pieds en l’air",
          "Sur le dos, garde les deux genoux à 90° en l’air. Descends un talon jusqu’au sol en expirant, remonte, puis alterne.",
        ],
        [
          "Marche sur le dos, jambe tendue",
          "Genoux à 90° en l’air, tends une jambe au ras du sol en expirant, puis ramène-la. Alterne sans creuser le dos.",
        ],
      ],
    },
    wheel: {
      steps: [
        ["Roue à genoux"],
        [
          "Roue à genoux, amplitude complète",
          "À genoux, fessiers serrés. Avance aussi loin que ton dos reste droit, puis reviens. Réduis la distance au moindre creux. Arrête en cas de douleur.",
        ],
        [
          "Roue à genoux, pause en bas",
          "Va à ta distance maximale maîtrisée, tiens 2 secondes sans creuser le dos, puis reviens. Arrête en cas de douleur.",
        ],
      ],
    },
  };
  /** nom d’exercice → { id, i, side } */
  const INDEX = new Map();
  for (const [id, { steps }] of Object.entries(FAMILIES))
    steps.forEach(([name], i) => {
      for (const side of name.includes("@") ? SIDES : [""])
        INDEX.set(name.replace("@", side), { id, i, side });
    });
  const size = (id) => FAMILIES[id].steps.length;

  /** id → { at: palier choisi ou null, on: palier noté, easy, hard } */
  let state = {};
  const rank = (id, name) => FAMILIES[id].steps.findIndex(([n]) => n === name);
  function validate(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error();
    const out = {};
    for (const [id, v] of Object.entries(raw)) {
      if (
        !Object.hasOwn(FAMILIES, id) ||
        !v ||
        (v.at !== null && rank(id, v.at) < 0) ||
        rank(id, v.on) < 0 ||
        ![v.easy, v.hard].every((n) => Number.isInteger(n) && n >= 0 && n < 999)
      )
        throw Error();
      out[id] = { at: v.at, on: v.on, easy: v.easy, hard: v.hard };
    }
    return out;
  }
  try {
    state = validate(JSON.parse(localStorage.getItem(KEY)) ?? {});
  } catch {
    /* Paliers illisibles : le programme repart des exercices de départ. */
  }
  function save(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      UI.toast(
        "Enregistrement impossible. Le stockage du téléphone est plein ou bloqué.",
      );
      return false;
    }
    state = next;
    return true;
  }
  /** Rang du palier en cours. */
  const current = (id) =>
    state[id]?.at
      ? rank(id, state[id].at)
      : Number(!!FAMILIES[id].easyFirst && Core.profile().level !== "new");
  const streak = (id, from = state) => {
    const on = FAMILIES[id].steps[current(id)][0];
    return from[id]?.on === on
      ? from[id]
      : { at: state[id]?.at ?? null, on, easy: 0, hard: 0 };
  };

  /** Remplace un exercice du programme par sa version au palier en cours. */
  function apply(move) {
    const found = INDEX.get(move.name);
    if (!found) return move;
    const i = current(found.id);
    if (i === found.i) return move;
    const [name, tip, { perSide } = {}] = FAMILIES[found.id].steps[i];
    const label = name.replace("@", found.side);
    const band = move.tip.match(/^Résistance .+?\. /)?.[0] || "";
    let count = parseInt(move.dose),
      unit = move.dose.replace(/^\d+/, "");
    if (perSide && !unit.includes("côté")) {
      count -= 3;
      unit = " par côté";
    }
    // Plus dur : un quart de volume en moins.
    if (i > found.i)
      count = move.seconds
        ? Math.max(10, Math.round((count * 0.75) / 5) * 5)
        : Math.max(3, Math.round(count * 0.75));
    return {
      ...move,
      name: label,
      tip: tip ? band + tip.replace("@", found.side) : Training.tip(label),
      dose: count + unit,
      seconds: move.seconds && count,
    };
  }
  /** Compte les séances faciles ou difficiles d’affilée.
   * light : séance allégée, une note facile n’y prouve rien.
   * before : état d’avant une première saisie, pour corriger sans compter deux fois. */
  function record(ratings, light, before = state) {
    const next = { ...state };
    for (const id of Object.keys(FAMILIES)) {
      const name = FAMILIES[id].steps[current(id)][0];
      const names = name.includes("@")
        ? SIDES.map((s) => name.replace("@", s))
        : [name];
      const notes = names.map((n) => ratings[n]).filter(Boolean);
      if (!notes.length) continue;
      const s = { ...streak(id, before), at: state[id]?.at ?? null };
      if (notes.includes("Douleur"))
        Object.assign(s, { easy: 0, hard: NEEDED });
      else if (notes.includes("Difficile"))
        Object.assign(s, { easy: 0, hard: s.hard + 1 });
      else if (notes.length < names.length || notes.includes("Adapté"))
        Object.assign(s, { easy: 0, hard: 0 });
      else if (!light) Object.assign(s, { easy: s.easy + 1, hard: 0 });
      next[id] = s;
    }
    return save(next);
  }
  /** Palier d’un exercice au programme, ou null. ready : 1 monter, -1 redescendre, 0 rien. */
  function info(name) {
    const found = INDEX.get(name);
    if (!found || found.i !== current(found.id)) return null;
    const { id, i } = found,
      s = streak(id);
    const title = (n) => {
      const step = FAMILIES[id].steps[n]?.[0];
      return step && Names.of(step.replace(" @", ""));
    };
    return {
      id,
      rank: i + 1,
      size: size(id),
      title: title(i),
      easier: title(i - 1),
      harder: title(i + 1),
      easy: Math.min(NEEDED, s.easy),
      ready:
        s.easy >= NEEDED && i + 1 < size(id)
          ? 1
          : s.hard >= NEEDED && i > 0
            ? -1
            : 0,
    };
  }
  /** Change de palier : 1 plus dur, -1 plus facile. */
  function move(id, by) {
    const at = FAMILIES[id].steps[current(id) + by]?.[0];
    return !!at && save({ ...state, [id]: { at, on: at, easy: 0, hard: 0 } });
  }
  /** Versions supplémentaires, pour la bibliothèque : [nom, exercice de départ, consigne]. */
  const extras = () =>
    Object.values(FAMILIES).flatMap(({ steps }) =>
      steps
        .filter(([, tip]) => tip)
        .flatMap(([name, tip]) =>
          (name.includes("@") ? SIDES : [""]).map((s) => [
            name.replace("@", s),
            name.replace("@", s).split(", ")[0],
            tip.replace("@", s),
          ]),
        ),
    );
  return {
    apply,
    record,
    info,
    move,
    extras,
    idOf: (name) => INDEX.get(name)?.id,
    snapshot: () => state,
    validate,
    exportData: () => state,
    /** Les paliers déjà présents sur l’appareil sont prioritaires. */
    importData: (raw) => save({ ...validate(raw), ...state }),
  };
})();
