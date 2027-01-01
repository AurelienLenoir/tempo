/* Démonstrations animées. Toucher la silhouette met l’animation en pause. */
class TempoDemo extends HTMLElement {
  connectedCallback() {
    if (this.firstChild) return;
    const move = this.getAttribute("move"),
      // « Planche, un pied levé » : l’exercice, puis sa variante.
      name = move.split(", ")[0],
      pause = move.includes("pause"),
      still = this.hasAttribute("still");
    const hold = name.startsWith("Planche");
    const alternating =
      ["Dead bug", "Bird dog", "Marche sur le dos"].includes(name) ||
      name.startsWith("Touches");
    const canvas = h("canvas", {
      width: 960,
      height: 522,
      role: "img",
      "aria-label": "Démonstration : " + move,
    });
    this.append(canvas);
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    let time = still ? 2300 : 0,
      last = 0;
    this.paused =
      still || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const draw = () => {
      const t =
          time / (hold ? 6500 : name === "Abdos sur ballon" ? 7400 : 4600),
        f = t % 1;
      const u =
        (1 -
          Math.cos(
            Math.PI *
              Math.min(1, Math.min(f, 1 - f) * (hold ? 7 : pause ? 4.5 : 2.6)),
          )) /
        2;
      const css = getComputedStyle(this),
        color = (k) => css.getPropertyValue(k).trim();
      drawPose(ctx, move, u, alternating && Math.floor(t) % 2, {
        near: color("--fig-near"),
        far: color("--fig-far"),
        torso: color("--fig-torso"),
        floor: color("--fig-floor"),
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
/** Silhouette : membres proches, membres éloignés et torse, sans autre détail. */
function drawPose(ctx, move, u, swap, { near, far, torso, floor }) {
  const [name, variant = ""] = move.split(", ");
  const blend = (a, b) => a + (b - a) * u;
  // Au premier palier, la roue avance peu.
  if (move === "Roue à genoux") u *= 0.55;
  const add = (a, x, y) => [a[0] + x, a[1] + y];
  const polar = (a, l, t) => add(a, l * Math.cos(t), l * Math.sin(t));
  const mix = (a, b, t) => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  const line = (a, b, w, c) => {
    ctx.beginPath();
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.lineCap = "round";
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.stroke();
  };
  const dot = (a, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(a[0], a[1], r, 0, Math.PI * 2);
    ctx.fill();
  };
  const bend = (a, b, len, sign) => {
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1,
      h = (sign * Math.sqrt(Math.max(0, len * len - (d * d) / 4))) / d;
    return add(mix(a, b, 0.5), (b[1] - a[1]) * h, (a[0] - b[0]) * h);
  };
  ctx.save();
  ctx.clearRect(0, 0, 320, 174);
  line([22, 155], [298, 155], 3, floor);
  if (name === "Planche côté droit") {
    ctx.translate(320, 0);
    ctx.scale(-1, 1);
  }
  let s = [110, 136],
    h = [177, 136],
    head = [82, 136];
  let arms = [],
    legs = [];
  const side = name.startsWith("Planche côté"),
    wheel = name === "Roue à genoux";
  const dog = name === "Bird dog",
    quad = name === "Touches à quatre pattes",
    tap = name === "Touches d’épaules";
  const ball = name === "Abdos sur ballon",
    bridge = name.startsWith("Pont");
  if (ball) {
    ctx.translate(16, 16);
    ctx.scale(0.9, 0.9);
    dot([153, 117], 35, floor);
    h = [153, 77];
    s = polar(h, 53, -1.55 - 0.42 * u);
    head = polar(s, 22, -1.55 - 0.42 * u);
  } else if (dog || quad || tap) {
    s = [105, tap ? 79 : 94];
    h = tap ? [171, 102] : [174, 94];
    head = [78, tap ? 76 : 94];
  } else if (wheel) {
    h = [181 - 17 * u, 96 + 9 * u];
    s = polar(h, 66, 3.54 - 0.25 * u);
    head = polar(s, 26, 3.37 - 0.25 * u);
  } else if (name.startsWith("Planche")) {
    const knees = name.endsWith("genoux");
    s = [91, 113];
    h = [156, 129 - (knees ? -4 : 3) * u];
    head = [64, 106];
    if (side) h = [156, 138 - 12 * u];
  } else if (bridge) h = polar(s, 67, -0.39 * u);
  else if (name === "Enroulement inversé") h = polar(s, 67, -0.32 * u);
  for (let i = 0; i < 2; i++) {
    const active = i === Number(swap),
      off = i ? 0 : -6;
    let knee = [215, 99],
      foot = [239, 146],
      elbow = [141, 146],
      hand = [171, 146],
      toe = [14, 0];
    if (ball) {
      knee = [202 + off, 88];
      foot = [206 + off, 146];
      elbow = add(s, 19, 25);
      hand = add(s, 6, 12);
    } else if (dog || quad || tap) {
      const reach = dog && !active ? u : 0;
      knee = polar(h, 50, 1.53 - reach * 1.53);
      foot = polar(knee, 45, 0.03 * (1 - reach));
      toe = [13, 0];
      if (tap) {
        knee = [213 + off, 122];
        foot = [255 + off, 142];
        toe = [-9, 6];
      }
      const a = active ? u : 0,
        tuck = variant.startsWith("coude");
      if (tuck && !active) {
        knee = polar(h, 50, blend(2.25, 0));
        foot = polar(knee, 45, blend(0.3, 0));
      }
      hand = dog
        ? polar(s, 54, 1.57 + a * 1.82)
        : mix(add(s, off, tap ? 68 : 54), add(s, 5, 6), a);
      if (tuck && active) hand = mix([126, 136], polar(s, 54, 3.39), u);
      elbow = dog ? mix(s, hand, 0.5) : bend(s, hand, tap ? 34 : 27, -1);
    } else if (wheel) {
      knee = [206, 144];
      foot = [251, 142];
      hand = [119 - 68 * u, 134];
      elbow = mix(s, hand, 0.5);
    } else if (name.startsWith("Planche")) {
      knee = [204, 136];
      foot = [253, 145];
      toe = [-7, 4];
      if (name.endsWith("genoux")) {
        knee = [202, 144];
        foot = [249, 143];
        toe = [10, 0];
      }
      elbow = [91, 146];
      hand = [56, 146];
      if (variant === "coudes avancés") {
        elbow = [70, 146];
        hand = [36, 146];
      }
      if (i && /levée?$/.test(variant)) {
        const lift = (side ? 1.5 : 1) * u;
        knee = add(knee, 0, -11 * lift);
        foot = add(foot, 0, -24 * lift);
      }
      if (side && i) {
        elbow = add(s, 29, -13);
        hand = add(h, -13, -7);
      }
    } else if (name === "Dead bug") {
      const r = active ? u : 0;
      knee = polar(h, 49, -1.57 + 1.41 * r);
      foot = polar(knee, 50, 0.17 * r);
      toe = [3, -11];
      hand = polar(s, 68, -1.57 - 1.04 * (active ? 0 : u));
      elbow = mix(s, hand, 0.5);
    } else if (name === "Enroulement inversé") {
      knee = polar(h, 49, -1.57 - 0.56 * u);
      foot = polar(knee, 50, -0.56 * u);
      toe = [7, -7];
      if (variant === "jambes allongées") {
        knee = polar(h, 49, blend(-0.3, -2.13));
        foot = polar(knee, 50, blend(-0.3, -0.56));
      }
    } else {
      foot = [(bridge ? 222 : 242) + off, 146];
      if (!bridge && active) foot = mix(foot, [225, 88], u);
      knee = bend(h, foot, 48, 1);
      if (bridge && i && variant.startsWith("une jambe")) {
        knee = polar(h, 48, -0.45);
        foot = polar(knee, 47, -0.45);
        toe = [4, -11];
      }
      if (name === "Marche sur le dos" && variant) {
        const r = active ? u : 0,
          straight = variant === "jambe tendue";
        knee = polar(h, 49, -1.57 + (straight ? 1.41 : 0.75) * r);
        foot = polar(knee, 50, (straight ? 0.1 : 0.95) * r);
        toe = straight ? [3, -11] : [12, -4];
      }
    }
    arms.push([elbow, hand]);
    legs.push([knee, foot, add(foot, ...toe)]);
  }
  function leg(i) {
    const [k, f, toe] = legs[i];
    line(h, k, 18, i ? near : far);
    line(k, f, 13, i ? near : far);
    line(f, toe, 10, i ? near : far);
  }
  function arm(i) {
    const [e, b] = arms[i],
      c = i ? near : far;
    line(s, e, 12, c);
    line(e, b, 10, c);
    dot(b, 6, c);
  }
  leg(0);
  arm(0);
  line(s, head, 11, near);
  dot(head, 14, near);
  line(s, h, 30, torso);
  leg(1);
  arm(1);
  if (name === "Pont avec mini-bande") {
    const a = mix(h, legs[1][0], 0.77);
    line(add(a, -6, -9), add(a, 7, 9), 7, torso);
  }
  if (wheel) {
    const p = arms[1][1];
    dot(p, 18, near);
    dot(p, 13, torso);
    line(p, polar(p, 11, -u * 3.2), 4, near);
    dot(p, 5, near);
  }
  ctx.restore();
}
