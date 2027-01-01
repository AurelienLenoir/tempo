/* Démonstrations animées. Toucher la silhouette met l’animation en pause.
   Le corps est un squelette 3D dont les os ne changent jamais de longueur. Chaque
   exercice décrit sa posture, puis l’angle de caméra qui la montre le mieux.
   Repère : x vers la droite, y vers le haut, z vers le spectateur, sol à y = 0. */
const Motion = (() => {
  const BONE = {
    spine: 62,
    neck: 25,
    upperArm: 32,
    forearm: 30,
    thigh: 46,
    shank: 44,
    foot: 14,
  };
  // Demi-largeurs des articulations.
  const SHOULDER = 20,
    HIP = 9;

  /* ---------- Vecteurs ---------- */
  const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  const sub = (a, b) => add(a, b, -1);
  const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
  const norm = (a) => Math.hypot(...a);
  const unit = (a) => add([0, 0, 0], a, 1 / (norm(a) || 1));
  const mix = (a, b, t) =>
    Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t;
  const rad = (deg) => (deg * Math.PI) / 180;
  /** Direction dans le plan de profil ; out l’écarte vers le spectateur. */
  const dir = (deg, out = 0) => [
    Math.cos(rad(deg)) * Math.cos(rad(out)),
    Math.sin(rad(deg)) * Math.cos(rad(out)),
    Math.sin(rad(out)),
  ];
  const clamp = (x) => Math.max(0, Math.min(1, x));

  /* ---------- Squelette ---------- */
  /** Articulation du milieu (coude, genou), du côté de pole. */
  function joint(from, to, a, b, pole) {
    const axis = unit(sub(to, from)),
      d = Math.min(norm(sub(to, from)), a + b - 0.01);
    const along = (a * a - b * b + d * d) / (2 * d);
    const side = unit(add(pole, axis, -dot(pole, axis)));
    return add(
      add(from, axis, along),
      side,
      Math.sqrt(Math.max(0, a * a - along * along)),
    );
  }
  /** Tronc posé par les hanches (hip) ou les épaules (chest).
   * angle : des hanches vers les épaules. bulge : dos arrondi (+) ou creusé (-), vers le haut.
   * flank : corps sur le côté, les deux épaules l’une au-dessus de l’autre. */
  function trunk({
    hip,
    chest,
    angle,
    bulge = 0,
    flank = false,
    head = angle,
  }) {
    const half = BONE.spine / 2,
      length = 2 * Math.sqrt(half * half - bulge * bulge),
      axis = dir(angle);
    hip ??= add(chest, axis, -length);
    chest ??= add(hip, axis, length);
    const up = axis[0] < 0 ? [axis[1], -axis[0], 0] : [-axis[1], axis[0], 0];
    const across = flank ? up : [0, 0, 1];
    const pair = (c, w) => [add(c, across, -w), add(c, across, w)];
    return {
      hip,
      chest,
      waist: add(mix(hip, chest, 0.5), up, bulge),
      head: add(chest, dir(head), BONE.neck),
      shoulders: pair(chest, SHOULDER),
      hips: pair(hip, HIP),
      across,
    };
  }
  /** Membre vers un point visé (to + pole) ou par directions successives (a, b). */
  function limb(from, [l1, l2], { to, pole, a, b }) {
    const mid = to ? joint(from, to, l1, l2, pole) : add(from, a, l1);
    const end = add(mid, to ? unit(sub(to, mid)) : b, l2);
    return [from, mid, end];
  }
  const arm = (t, i, spec) =>
    limb(t.shoulders[i], [BONE.upperArm, BONE.forearm], spec);
  const leg = (t, i, { toe = dir(-12), ...spec }) => {
    const points = limb(t.hips[i], [BONE.thigh, BONE.shank], spec);
    return [...points, add(points[2], toe, BONE.foot)];
  };
  const body = (t, arms, legs, props = []) => ({
    ...t,
    arms: [0, 1].map((i) => arm(t, i, arms(i, i ? 1 : -1))),
    legs: [0, 1].map((i) => leg(t, i, legs(i, i ? 1 : -1))),
    props,
  });

  /* ---------- Accessoires ---------- */
  const bar = (a, b, width, color) => ({ kind: "bar", a, b, width, color });
  const ball = (at, r, color) => ({ kind: "ball", at, r, color });
  /** Mini-bande autour des deux cuisses, juste au-dessus des genoux. */
  const loop = (p) => {
    const at = p.legs.map(([h, k]) => mix(h, k, 0.72));
    p.props.push({ ...bar(...at, 9, "torso"), front: true });
    return p;
  };
  /** Chaise : siège à hauteur seat, dossier en x = back. */
  const chair = (front, back, seat, top, z = 0) =>
    [-17, 17].flatMap((w) => [
      bar([back, 2, z + w], [back, top, z + w], 5, "floor"),
      bar([front, 2, z + w], [front, seat, z + w], 5, "floor"),
      bar([front, seat, z + w], [back, seat, z + w], 7, "floor"),
      bar([back, top, z - 17], [back, top, z + 17], 6, "floor"),
      bar([front, seat, z - 17], [front, seat, z + 17], 6, "floor"),
    ]);
  const wall = (x) => ({ kind: "wall", x });

  /* ---------- Postures de départ ---------- */
  const UP = [0, 1, 0],
    DOWN = [0, -1, 0],
    FRONT = [1, 0, 0];
  // Sur le dos, tête à gauche.
  const LYING = { hip: [0, 14, 0], angle: 180 };
  const planted = (i, s, x = 48) => ({
    to: [x, 8, s * 11],
    pole: UP,
  });
  const beside = (t) => (i, s) => ({
    to: [t.chest[0] + 58, 6, s * 27],
    pole: [0, 0.3, s],
  });
  const ceiling = () => ({ a: dir(90), b: dir(90) });
  const tabletop = { a: dir(90), b: dir(0), toe: dir(75) };
  const bentLegs = (fold, straight, k, toe = 75) => ({
    a: dir(mix(fold[0], straight[0], k)),
    b: dir(mix(fold[1], straight[1], k)),
    toe: dir(toe),
  });
  function lyingMove(legs, arms) {
    const t = trunk(LYING);
    return body(t, arms || beside(t), legs);
  }
  // À quatre pattes, tête à gauche.
  const KNEES = { hip: [0, 55, 0], angle: 168.2, head: 175 };
  const onHand = (i, s, x = -63) => ({ to: [x, 6, s * 20], pole: [1, 0, s] });
  const onKnee = { a: dir(-90), b: dir(-1), toe: dir(-4) };
  const fours = (arms, legs = () => onKnee, shape = {}) =>
    body(trunk({ ...KNEES, ...shape }), arms, legs);
  /** Une main se pose sur l’épaule opposée, le coude reste sous le buste. */
  function tap(t, i, s, u, floor) {
    const rest = { to: floor, pole: [0.4, 0, s] };
    if (!u) return rest;
    const goal = add(t.shoulders[1 - i], [-15, -9, s * 3]);
    // La main passe devant la poitrine, sans la traverser.
    const way = add(mix(floor, goal, u), [-10 * Math.sin(Math.PI * u), 0, 0]);
    return {
      to: way,
      pole: mix([0.4, 0, s], [-0.2, -1, s * 0.5], clamp(u * 2)),
    };
  }
  // En planche, tête à gauche. tilt : pente des épaules vers les pieds.
  const plank = (height, tilt) => ({
    chest: [-62, height, 0],
    angle: 180 - tilt,
    head: 180 - tilt + 6,
  });
  const onElbow = (lean = 0) => ({ a: dir(-90 - lean), b: dir(180) });
  const TOES = dir(-82);
  /** Sur le côté : coude au sol sous l’épaule, buste face au spectateur. */
  function sidePlank(tilt, legs) {
    const across = dir(90 - tilt),
      elbow = [-62, 6, 0];
    const chest = add(add(elbow, UP, BONE.upperArm), across, SHOULDER);
    const t = trunk({ chest, angle: 180 - tilt, flank: true });
    return body(
      t,
      (i) =>
        i
          ? {
              to: add(add(t.hips[1], across, 9), dir(-tilt), -6),
              pole: [0, 1, 0.2],
            }
          : { a: DOWN, b: [0, 0, 1] },
      legs,
    );
  }
  // Debout, tourné vers la droite.
  const STAND = { hip: [0, 97, 0], angle: 90 };
  const onFeet = (i, s, x = 0, y = 8) => ({
    to: [x, y, s * 11],
    pole: FRONT,
  });
  const hanging = (i, s) => ({ a: dir(-94, s * 7), b: dir(-80, s * 3) });
  const holding = (x, y) => (i, s) => ({
    to: [x, y, s * 15],
    pole: [-0.3, -1, s * 0.4],
  });
  const SUPPORT = { x: 32, y: 108 };
  const supportChair = () => chair(64, SUPPORT.x, 46, SUPPORT.y - 6);

  /* ---------- Caméras : [rotation, hauteur] en degrés ---------- */
  // Rotation négative : vu depuis la gauche. Positive : depuis la droite.
  const PROFILE = [-14, 9],
    STANDING = [16, 9],
    FEET = [72, 20],
    HEAD = [-86, 7],
    FLANK = [22, 20],
    FACE = [80, 8];

  /* ---------- Exercices ----------
     pose(u, a, v) : u va de 0 à 1 puis revient, a est le côté actif (0 ou 1) s’il alterne,
     v la variante du palier. hold : maintien. legsBehind : jambes en retrait, vues de face. */
  const single = (v) => v.startsWith("une jambe");
  const bridge = (u, v, feet = 11) => {
    const t = trunk({ chest: [-62, 14, 0], angle: 180 + 25 * u, head: 180 });
    return body(t, beside(t), (i, s) =>
      i && single(v)
        ? { a: dir(mix(42, 20, u)), b: dir(mix(42, 20, u)), toe: dir(80) }
        : { to: [41, 8, s * feet], pole: UP },
    );
  };
  const clam = (u) => {
    const t = trunk({ hip: [0, 22, 0], angle: 176, flank: true });
    const fold = { a: unit([0.75, -0.08, 0.66]), b: unit([0.55, 0, -0.84]) };
    const toe = unit([0.9, 0, 0.4]);
    const low = leg(t, 0, { ...fold, toe });
    return body(
      t,
      (i) =>
        i
          ? { to: [-38, 7, 34], pole: [-0.3, 1, 0.6] }
          : { to: [-120, 6, 6], pole: [0, 0, 1] },
      (i) =>
        i
          ? {
              // Les pieds restent l’un sur l’autre, seul le genou tourne.
              to: add(low[2], UP, 13),
              pole: [0, Math.sin(rad(52 * u)), Math.cos(rad(52 * u))],
              toe,
            }
          : { ...fold, toe },
    );
  };
  const wallPose = (tilt, arms, x) => {
    const ankle = [0, 8, 0],
      hip = add(ankle, dir(tilt), 89.9);
    const t = trunk({ hip, angle: tilt });
    return body(t, arms(t), (i, s) => onFeet(i, s), [wall(x)]);
  };
  const MOVES = {
    "Dead bug": {
      view: PROFILE,
      alternate: true,
      pose: (u, a, v) =>
        lyingMove(
          (i) =>
            bentLegs(
              [90, 0],
              v.startsWith("jambe tendue") ? [3, 1] : [43, -46],
              i === a ? u : 0,
            ),
          (i) => {
            const k = dir(mix(90, 168, i === a ? 0 : u));
            return { a: k, b: k };
          },
        ),
    },
    "Dead bug bras seuls": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) =>
        lyingMove(planted, (i) => {
          const k = dir(mix(90, 168, i === a ? u : 0));
          return { a: k, b: k };
        }),
    },
    "Dead bug talons alternés": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) =>
        lyingMove(
          (i) => bentLegs([90, 0], [43, -46], i === a ? u : 0),
          ceiling,
        ),
    },
    "Marche sur le dos": {
      view: PROFILE,
      alternate: true,
      pose: (u, a, v) =>
        lyingMove((i, s) => {
          const k = i === a ? u : 0;
          if (v)
            return bentLegs(
              [90, 0],
              v === "jambe tendue" ? [3, 1] : [43, -46],
              k,
            );
          return {
            to: mix([48, 8, s * 11], [43.9, 60, s * 9], k),
            pole: UP,
            toe: dir(mix(-12, 40, k)),
          };
        }),
    },
    "Glissé du talon": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) =>
        lyingMove((i, s) => ({
          ...planted(i, s, i === a ? mix(48, 88, u) : 48),
          toe: dir(i === a ? mix(-12, 60, u) : -12),
        })),
    },
    "Ouverture du genou": {
      view: FEET,
      alternate: true,
      pose: (u, a) =>
        lyingMove((i, s) => {
          const open = rad(i === a ? 50 * u : 0);
          return {
            to: [48, 8, s * 11],
            pole: [0, Math.cos(open), s * Math.sin(open)],
          };
        }),
    },
    "Pression mains-cuisses": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) => {
        const t = trunk(LYING),
          rest = beside(t);
        return body(
          t,
          (i, s) => ({
            to: mix(rest(i, s).to, [-19, 44, s * 10], i === a ? u : 0),
            pole: [0, 0.3, s],
          }),
          (i, s) => {
            const k = i === a ? u : 0;
            return {
              to: mix([48, 8, s * 11], [34, 62, s * 9], k),
              pole: UP,
              toe: dir(mix(-12, 40, k)),
            };
          },
        );
      },
    },
    "Serrage de coussin": {
      view: FEET,
      pose: (u) => {
        const p = lyingMove((i, s) => ({
          to: [48, 8, s * 13],
          pole: [0, 1, s * mix(0.24, 0.06, u)],
        }));
        const [a, b] = p.legs.map(([h, k]) => mix(h, k, 0.9));
        p.props.push(bar(mix(a, b, 0.42), mix(a, b, 0.58), 24, "floor"));
        return p;
      },
    },
    "Respiration allongée": {
      view: PROFILE,
      hold: true,
      calm: true,
      pose: (u) => {
        // Le ventre se gonfle, le dos reste au sol.
        const t = trunk(LYING),
          y = 14 + 7 * u;
        return body(
          t,
          (i, s) => ({
            to: [-33, 31 + 7 * u, s * 9],
            pole: [0, -0.2, s],
          }),
          planted,
          [{ ...bar([-42, y, 0], [-18, y, 0], 28, "torso"), lift: 2 }],
        );
      },
    },
    "Bascule du bassin": {
      view: PROFILE,
      pose: (u) => {
        const t = trunk({ ...LYING, bulge: mix(8, 0, u) });
        return body(t, beside(t), planted);
      },
    },
    "Enroulement inversé": {
      view: PROFILE,
      pose: (u, a, v) => {
        const t = trunk({
          chest: [-62, 14, 0],
          angle: 180 + 20 * u,
          bulge: -6 * u,
          head: 180,
        });
        const from = v === "jambes allongées" ? [22, 16] : [90, 0];
        return body(t, beside(t), () => bentLegs(from, [130, 38], u, 60));
      },
    },
    "Pont fessier": { view: PROFILE, pose: (u, a, v) => bridge(u, v) },
    "Pont maintien court": {
      view: PROFILE,
      hold: true,
      pose: (u) => bridge(u, ""),
    },
    "Pont avec mini-bande": {
      view: FEET,
      pose: (u, a, v) => {
        // Ouverture : le bassin monte d’abord, puis les genoux s’écartent.
        const lift = v ? clamp(u * 2) : u,
          open = v ? clamp(u * 2 - 1) : 0;
        const t = trunk({
          chest: [-62, 14, 0],
          angle: 180 + 25 * lift,
          head: 180,
        });
        return loop(
          body(t, beside(t), (i, s) => ({
            to: [41, 8, s * 15],
            pole: [0, 1, s * mix(0.1, 1, open)],
          })),
        );
      },
    },
    "Bird dog": {
      view: PROFILE,
      alternate: true,
      pose: (u, a, v) => {
        const tuck = v.startsWith("coude");
        return fours(
          (i, s) => {
            if (i !== a) return onHand(i, s);
            return tuck
              ? { a: dir(mix(-48, -184, u)), b: dir(mix(-150, -184, u)) }
              : { a: dir(mix(-90, -184, u)), b: dir(mix(-90, -184, u)) };
          },
          (i) => {
            if (i === a) return onKnee;
            return {
              a: dir(mix(tuck ? -132 : -90, 1, u)),
              b: dir(mix(tuck ? -8 : -1, 1, u)),
              toe: dir(mix(0, -25, u)),
            };
          },
          tuck ? { bulge: mix(7, 0, u), head: mix(190, 176, u) } : {},
        );
      },
    },
    "Bird dog bras seuls": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) =>
        fours((i, s) => {
          const k = dir(mix(-90, -184, u));
          return i === a ? { a: k, b: k } : onHand(i, s);
        }),
    },
    "Bird dog jambes seules": {
      view: PROFILE,
      alternate: true,
      pose: (u, a) =>
        fours(onHand, (i) =>
          i === a
            ? {
                a: dir(mix(-90, 1, u)),
                b: dir(mix(-1, 1, u)),
                toe: dir(-20 * u),
              }
            : onKnee,
        ),
    },
    "Recul à quatre pattes": {
      view: PROFILE,
      pose: (u) => {
        const fold = mix(90, 36, u),
          hip = add([0, 9, 0], dir(fold), BONE.thigh);
        return fours(
          (i, s) => onHand(i, s, -72),
          () => ({ ...onKnee, a: dir(fold + 180) }),
          { hip, angle: mix(168.2, 184, u), head: mix(176, 192, u) },
        );
      },
    },
    "Dos rond doux": {
      view: PROFILE,
      pose: (u) =>
        fours(onHand, () => onKnee, {
          bulge: 13 * u,
          head: mix(176, 214, u),
        }),
    },
    Planche: {
      view: PROFILE,
      hold: (v) => v !== "un pied levé",
      alternate: (v) => v === "un pied levé",
      pose: (u, a, v) => {
        const lift = v === "un pied levé",
          lean = v === "coudes avancés" ? 30 : 0,
          k = lift ? 1 : u;
        const height = 6 + BONE.upperArm * Math.cos(rad(lean)),
          tilt = mix(lean ? 11 : 13, lean ? 5.3 : 7, k);
        return body(
          trunk(plank(height, tilt)),
          () => onElbow(lean),
          (i) => {
            const up = lift && i === a ? 13 * u : 0;
            return {
              a: dir(-tilt + up),
              b: dir(mix(13, -tilt, k) + up),
              toe: TOES,
            };
          },
        );
      },
    },
    "Planche sur les genoux": {
      view: PROFILE,
      hold: true,
      pose: (u) =>
        body(
          trunk(plank(38, mix(22.5, 15.5, u))),
          () => onElbow(),
          () => ({ a: dir(mix(-6, -15.5, u)), b: dir(0), toe: dir(-8) }),
        ),
    },
    // Décrite pour le côté droit ; la gauche est son miroir.
    "Planche côté": {
      view: FLANK,
      hold: true,
      pose: (u, a, v) => {
        if (!v)
          return sidePlank(mix(33, 21, u), () => ({
            a: dir(mix(-4, -21, u)),
            b: unit([0.1, 0, -1]),
            toe: unit([0.5, 0, -1]),
          }));
        // La jambe du dessus se lève une fois le corps aligné.
        const raised = v === "jambe levée",
          up = raised ? clamp(u * 2) : u,
          rise = raised ? 24 * clamp(u * 2 - 1) : 0;
        return sidePlank(mix(33, 15.5, up), (i) => {
          const k = dir(mix(-4, -15.5, up) + (i ? rise : 0));
          return { a: k, b: k, toe: [0, 0, 1] };
        });
      },
    },
    "Touches d’épaules": {
      view: HEAD,
      alternate: true,
      legsBehind: true,
      pose: (u, a, v) => {
        const t = trunk({ ...plank(67.4, 18), head: 163 }),
          out = v ? 1 : 13;
        return body(
          t,
          (i, s) => tap(t, i, s, i === a ? u : 0, [-62, 6, s * 22]),
          (i, s) => ({
            a: dir(-18, s * out),
            b: dir(-18, s * out),
            toe: TOES,
          }),
        );
      },
    },
    "Touches à quatre pattes": {
      view: HEAD,
      alternate: true,
      legsBehind: true,
      pose: (u, a) => {
        const t = trunk({ ...KNEES, head: 163 });
        return body(
          t,
          (i, s) => tap(t, i, s, i === a ? u : 0, [-63, 6, s * 22]),
          () => onKnee,
        );
      },
    },
    "Roue à genoux": {
      view: PROFILE,
      pose: (u, a, v) => {
        // Au premier palier, la roue avance peu.
        const k = v ? u : u * 0.5,
          fold = mix(94, 142, k),
          axle = 18;
        const t = trunk({
          hip: add([0, 9, 0], dir(fold), BONE.thigh),
          angle: mix(159, 179, k),
          bulge: 4,
        });
        const reach = BONE.upperArm + BONE.forearm - 0.5,
          x = t.chest[0] - Math.sqrt(reach ** 2 - (t.chest[1] - axle) ** 2);
        const p = body(
          t,
          // Les deux mains tiennent l’axe de la roue.
          (i, s) => ({ to: [x, axle, s * 13], pole: [0, 0, s] }),
          () => ({ ...onKnee, a: dir(fold + 180) }),
        );
        p.props.push({ kind: "wheel", at: [x, axle, 0], r: 18, turn: x / 18 });
        return p;
      },
    },
    "Abdos sur ballon": {
      view: [24, 9],
      period: 7400,
      pose: (u) => {
        const t = trunk({ hip: [-8, 64, 0], angle: mix(90, 114, u) });
        return body(
          t,
          // Bras croisés sur la poitrine.
          (i, s) => ({
            to: add(add(t.chest, dir(mix(0, 24, u)), 19), [0, -8, -s * 8]),
            pole: [0.3, -1, s * 0.6],
          }),
          (i, s) => ({ to: [37, 8, s * 17], pole: FRONT }),
          [ball([-10, 26, 0], 27, "floor")],
        );
      },
    },
    "Planche au mur": {
      view: STANDING,
      hold: true,
      pose: (u) =>
        wallPose(
          mix(88, 76, u),
          () => () => ({ a: dir(mix(-50, 0, u)), b: dir(mix(75, 90, u)) }),
          77,
        ),
    },
    "Pompes au mur": {
      view: STANDING,
      pose: (u) =>
        wallPose(
          mix(78, 67, u),
          () => (i, s) => ({
            to: [88, 150, s * 23],
            pole: [-0.2, -1, s * 0.8],
          }),
          96,
        ),
    },
    "Assis-debout": {
      view: STANDING,
      still: 0.45,
      pose: (u) => {
        const t = trunk({
          hip: [mix(-44, 0, u), mix(55, 97, u), 0],
          // Le buste se penche vers l’avant pour décoller.
          angle: 90 - 34 * Math.sin(Math.PI * u),
        });
        return body(
          t,
          (i, s) => ({
            a: dir(mix(-62, -90, u), s * 6),
            b: dir(mix(-20, -80, u)),
          }),
          (i, s) => onFeet(i, s),
          chair(-22, -66, 38, 100),
        );
      },
    },
    "Demi-squat avec appui": {
      view: STANDING,
      pose: (u) =>
        body(
          trunk({
            hip: [-28 * u, mix(97, 72, u), 0],
            angle: mix(90, 66, u),
            head: mix(90, 74, u),
          }),
          holding(SUPPORT.x, SUPPORT.y),
          (i, s) => onFeet(i, s),
          supportChair(),
        ),
    },
    "Montée sur pointes": {
      view: STANDING,
      pose: (u) => {
        // Le talon tourne autour des orteils, qui ne bougent pas.
        const toe = dir(mix(-12, -62, u)),
          ankle = add([13.7, 5, 0], toe, -BONE.foot);
        return body(
          trunk({ hip: [ankle[0], ankle[1] + 89.3, 0], angle: 90 }),
          holding(SUPPORT.x, SUPPORT.y),
          (i, s) => ({ ...onFeet(i, s, ankle[0], ankle[1]), toe }),
          supportChair(),
        );
      },
    },
    "Marche sur place": {
      view: [28, 9],
      alternate: true,
      pose: (u, a) =>
        body(
          trunk(STAND),
          (i, s) => {
            const swing = i === a ? -22 * u : 22 * u;
            return {
              a: dir(-92 + swing, s * 6),
              b: dir(-70 + swing * 1.4, s * 2),
            };
          },
          (i, s) => {
            const k = i === a ? u : 0;
            return {
              ...onFeet(i, s, 8 * k, 8 + 30 * k),
              toe: dir(mix(-12, -28, k)),
            };
          },
        ),
    },
    "Abduction debout": {
      view: FACE,
      pose: (u) =>
        body(
          trunk(STAND),
          (i, s) =>
            i
              ? { to: [6, 104, s * 21], pole: [-0.4, 0, s] }
              : { to: [6, 105, -38], pole: [-0.6, 0, -1] },
          (i, s) => {
            const k = dir(-90, 25 * u);
            return i ? { a: k, b: k } : onFeet(i, s);
          },
          chair(46, 6, 46, 99, -55),
        ),
    },
    "Extension de hanche debout": {
      view: STANDING,
      alternate: true,
      pose: (u, a) =>
        body(
          trunk({ ...STAND, angle: 90 - 4 * u }),
          holding(SUPPORT.x, SUPPORT.y),
          (i, s) =>
            i === a
              ? {
                  a: dir(-86 - 26 * u),
                  b: dir(-94 - 24 * u),
                  toe: dir(-12 - 8 * u),
                }
              : onFeet(i, s),
          supportChair(),
        ),
    },
    "Coquillage sans bande": { view: [26, 24], pose: clam },
    "Coquillage avec mini-bande": {
      view: [26, 24],
      pose: (u) => loop(clam(u)),
    },
    "Ouverture des bras debout": {
      view: [68, 12],
      pose: (u) =>
        body(
          trunk(STAND),
          (i, s) => ({
            a: dir(-12, s * mix(4, 82, u)),
            b: dir(-4, s * mix(-4, 74, u)),
          }),
          (i, s) => onFeet(i, s),
        ),
    },
    "Tirage bande sous les pieds": {
      view: [26, 10],
      pose: (u) => {
        const t = trunk({ hip: [-44, 55, 0], angle: 88 });
        const p = body(
          t,
          (i, s) => ({
            to: mix([-3, 74, s * 20], [-40, 72, s * 25], u),
            pole: [-1, -0.3, s * 0.3],
          }),
          (i, s) => onFeet(i, s),
          chair(-24, -68, 38, 96),
        );
        for (const i of [0, 1])
          p.props.push({
            ...bar(p.arms[i][2], [8, 3, i ? 11 : -11], 4, "torso"),
            front: !!i,
          });
        return p;
      },
    },
    "Flexion de coude légère": {
      view: [48, 9],
      pose: (u) => {
        const p = body(
          trunk(STAND),
          (i, s) => ({
            a: dir(-92, s * 6),
            b: dir(mix(-84, 52, u), s * 2),
          }),
          (i, s) => onFeet(i, s),
        );
        for (const [, , hand] of p.arms)
          p.props.push({ kind: "dumbbell", at: hand });
        return p;
      },
    },
  };

  /** « Planche, un pied levé » : l’exercice, puis sa variante. */
  function find(name) {
    const [base, variant = ""] = name.split(", "),
      key = base.replace(/^(Planche côté) .+/, "$1");
    if (!Object.hasOwn(MOVES, key)) return null;
    const move = MOVES[key],
      read = (x) => (typeof x === "function" ? x(variant) : !!x);
    return {
      ...move,
      variant,
      mirror: base === "Planche côté gauche",
      hold: read(move.hold),
      alternate: read(move.alternate),
      pose: (u, a = 0) => move.pose(u, a, variant),
    };
  }

  /* ---------- Caméra ---------- */
  const SIZE = [320, 174],
    FAR = 900;
  function camera([yaw, pitch], mirror) {
    const [cy, sy, cp, sp] = [
      Math.cos(rad(yaw)),
      Math.sin(rad(yaw)),
      Math.cos(rad(pitch)),
      Math.sin(rad(pitch)),
    ];
    return ([x, y, z]) => {
      const near = x * sy + z * cy,
        depth = near * cp + y * sp,
        k = FAR / (FAR - depth);
      return {
        x: (x * cy - z * sy) * k * (mirror ? -1 : 1),
        y: -(y * cp - near * sp) * k,
        depth,
        k,
      };
    };
  }
  /** Points extrêmes d’une posture : ce qui doit tenir dans le cadre. */
  const outline = (p) => [
    [p.head, 15],
    ...[...p.hips, ...p.shoulders].map((q) => [q, 15]),
    ...[...p.arms, ...p.legs].flat().map((q) => [q, 8]),
    ...p.props.flatMap((o) =>
      o.kind === "bar"
        ? [
            [o.a, 4],
            [o.b, 4],
          ]
        : o.at
          ? [[o.at, o.r || 10]]
          : [],
    ),
  ];
  /** Tapis sous le corps, dans le plan du sol. */
  function matOf(poses) {
    const all = poses.flatMap((p) => outline(p).map(([q]) => q));
    const range = (n) => {
      const v = all.map((q) => q[n]);
      return [Math.min(...v) - 10, Math.max(...v) + 10];
    };
    const [x0, x1] = range(0),
      [z0, z1] = range(2);
    return [
      [x0, -3, z0],
      [x1, -3, z0],
      [x1, -3, z1],
      [x0, -3, z1],
    ];
  }
  /** Cadrage fixe pour tout le mouvement : la silhouette ne change pas d’échelle. */
  const scenes = new Map();
  function sceneOf(name) {
    if (scenes.has(name)) return scenes.get(name);
    const move = find(name),
      project = camera(move.view, move.mirror);
    const poses = [0, 0.25, 0.5, 0.75, 1].flatMap((u) =>
      [0, 1].map((a) => move.pose(u, a)),
    );
    const mat = matOf(poses),
      box = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [q, r] of [
      ...poses.flatMap(outline),
      ...mat.map((corner) => [corner, 3]),
    ]) {
      const { x, y } = project(q);
      box[0] = Math.min(box[0], x - r);
      box[1] = Math.min(box[1], y - r);
      box[2] = Math.max(box[2], x + r);
      box[3] = Math.max(box[3], y + r);
    }
    const scale = Math.min(
      1.25,
      (SIZE[0] - 12) / (box[2] - box[0]),
      (SIZE[1] - 8) / (box[3] - box[1]),
    );
    const scene = {
      move,
      project,
      mat,
      scale,
      x: SIZE[0] / 2 - ((box[0] + box[2]) / 2) * scale,
      y: SIZE[1] / 2 - ((box[1] + box[3]) / 2) * scale,
    };
    scenes.set(name, scene);
    return scene;
  }

  /* ---------- Dessin ---------- */
  function draw(ctx, name, u, active, colors) {
    const { move, project, mat, scale, x, y } = sceneOf(name);
    const p = move.pose(u, active),
      parts = [];
    ctx.clearRect(0, 0, ...SIZE);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineCap = ctx.lineJoin = "round";
    const path = (points, width, color) => {
      ctx.beginPath();
      points.forEach((q) => ctx.lineTo(q.x, q.y));
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    const disc = (q, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const part = (points, paint, bias = 0) => {
      const flat = points.map(project);
      const depth = flat.reduce((n, q) => n + q.depth, 0) / flat.length;
      parts.push({ depth: depth + bias, paint: () => paint(flat) });
    };
    /** Membre, détaché de ce qu’il recouvre par un fin liseré transparent. */
    const limbPart = (points, widths, color) =>
      part(points, (q) => {
        const bones = (extra, ink) =>
          widths.forEach((w, n) =>
            path([q[n], q[n + 1]], w * q[n].k + extra, ink),
          );
        ctx.globalCompositeOperation = "destination-out";
        bones(2.6, "#000");
        ctx.globalCompositeOperation = "source-over";
        bones(0, color);
      });
    const tone = (i, isLeg) =>
      (move.legsBehind ? !isLeg : i) ? colors.near : colors.far;

    const ground = mat.map(project);
    path([...ground, ground[0]], 5, colors.floor);
    ctx.fillStyle = colors.floor;
    ctx.fill();

    p.legs.forEach((q, i) => limbPart(q, [18, 13, 10], tone(i, true)));
    p.arms.forEach((q, i) => limbPart(q, [12, 11], tone(i, false)));
    part([p.chest, p.head], ([a, b]) => {
      path(
        [{ x: mix(a.x, b.x, 0.7), y: mix(a.y, b.y, 0.7) }, b],
        11,
        colors.near,
      );
      disc(b, 14 * b.k, colors.near);
    });
    part([...p.hips, p.waist, ...p.shoulders], ([h0, h1, w, s0, s1]) => {
      // Largeur réduite de l’épaisseur du trait, pour que les bras restent visibles.
      const inner = (a, b, t) => ({
        x: mix(a.x, b.x, t),
        y: mix(a.y, b.y, t),
      });
      const [a, b] = [inner(s0, s1, 0.2), inner(s0, s1, 0.8)],
        [c, d] = [inner(h1, h0, 0.15), inner(h1, h0, 0.85)];
      const via = (from, to) => {
        // La courbe passe par la taille, décalée vers chaque flanc.
        const mid = inner(from, to, 0.5),
          axis = {
            x: (a.x + b.x + c.x + d.x) / 4,
            y: (a.y + b.y + c.y + d.y) / 4,
          };
        return [
          mid.x + 2 * (w.x - axis.x),
          mid.y + 2 * (w.y - axis.y),
          to.x,
          to.y,
        ];
      };
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.quadraticCurveTo(...via(b, c));
      ctx.lineTo(d.x, d.y);
      ctx.quadraticCurveTo(...via(d, a));
      ctx.closePath();
      ctx.fillStyle = ctx.strokeStyle = colors.torso;
      ctx.lineWidth = 28 * w.k;
      ctx.fill();
      ctx.stroke();
    });
    for (const o of p.props) {
      const bias = o.front ? 60 : (o.lift ?? 0);
      if (o.kind === "bar")
        part([o.a, o.b], (q) => path(q, o.width, colors[o.color]), bias);
      else if (o.kind === "ball")
        part([o.at], ([q]) => disc(q, o.r * q.k, colors[o.color]), -40);
      else if (o.kind === "wall")
        part(
          [-44, 44].flatMap((z) => [
            [o.x, 0, z],
            [o.x, 200, z],
          ]),
          ([a, b, c, d]) => {
            path([a, b, d, c, a], 5, colors.floor);
            ctx.fillStyle = colors.floor;
            ctx.fill();
          },
          -200,
        );
      else if (o.kind === "dumbbell")
        part(
          [add(o.at, [0, 0, -11]), add(o.at, [0, 0, 11])],
          (q) => {
            path(q, 5, colors.far);
            q.forEach((end) => disc(end, 8, colors.far));
          },
          14,
        );
      else if (o.kind === "wheel")
        part(
          [o.at],
          ([q]) => {
            disc(q, o.r, colors.near);
            disc(q, o.r - 5, colors.torso);
            path(
              [
                q,
                {
                  x: q.x + 11 * Math.cos(o.turn),
                  y: q.y + 11 * Math.sin(o.turn),
                },
              ],
              4,
              colors.near,
            );
            disc(q, 5, colors.near);
          },
          6,
        );
    }
    parts.sort((a, b) => a.depth - b.depth).forEach((o) => o.paint());
    ctx.restore();
  }
  return { has: (name) => !!find(name), names: Object.keys(MOVES), find, draw };
})();

class TempoDemo extends HTMLElement {
  connectedCallback() {
    if (this.firstChild) return;
    const name = this.getAttribute("move"),
      move = Motion.find(name),
      still = this.hasAttribute("still");
    if (!move) return;
    const canvas = h("canvas", {
      width: 960,
      height: 522,
      role: "img",
      "aria-label": "Démonstration : " + Names.of(name),
    });
    this.append(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    const period = move.period || (move.hold ? 6500 : 4600),
      pause = name.includes("pause"),
      // Plus la pente est forte, plus la position haute est tenue longtemps.
      slope = move.calm ? 2 : move.hold ? 7 : pause ? 4.5 : 2.6,
      slow = move.variant === "descente lente";
    let time = 0,
      last = 0;
    this.paused =
      still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = () => {
      const t = time / period,
        f = t % 1;
      const ramp = slow
        ? Math.min(f / 0.22, (1 - f) / 0.68)
        : Math.min(f, 1 - f) * slope;
      const u = still
        ? (move.still ?? 1)
        : (1 - Math.cos(Math.PI * Math.min(1, ramp))) / 2;
      const css = getComputedStyle(this),
        color = (k) => css.getPropertyValue("--fig-" + k).trim();
      Motion.draw(ctx, name, u, move.alternate ? Math.floor(t) % 2 : 0, {
        near: color("near"),
        far: color("far"),
        torso: color("torso"),
        floor: color("floor"),
      });
    };
    const frame = (now) => {
      if (this.paused || !this.isConnected) return;
      if (last) time += Math.min(70, now - last);
      last = now;
      if (this.getClientRects().length) draw();
      this.frameId = requestAnimationFrame(frame);
    };
    this.setPaused = (value) => {
      cancelAnimationFrame(this.frameId);
      this.paused = value;
      last = 0;
      draw();
      if (!value) this.frameId = requestAnimationFrame(frame);
    };
    if (!still) canvas.onclick = () => this.setPaused(!this.paused);
    this.setPaused(this.paused);
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.frameId);
  }
}
customElements.define("tempo-demo", TempoDemo);
