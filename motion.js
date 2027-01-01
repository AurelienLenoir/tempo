class TempoDemo extends HTMLElement {
  connectedCallback() {
    const name = this.getAttribute("move");
    const hold = name.startsWith("Planche");
    const alternating =
      ["Dead bug", "Bird dog", "Marche sur le dos"].includes(name) ||
      name.startsWith("Touches");
    this.innerHTML =
      '<canvas width="960" height="522" role="img"></canvas><div><span></span><button type="button"></button></div>';
    const canvas = this.querySelector("canvas"),
      button = this.querySelector("button"),
      label = this.querySelector("span");
    canvas.setAttribute("aria-label", "Démonstration de profil · " + name);
    const ctx = canvas.getContext("2d");
    ctx.scale(3, 3);
    let paused = matchMedia("(prefers-reduced-motion: reduce)").matches,
      time = 0,
      last = 0;
    const draw = () => {
      const t =
        time / (hold ? 6500 : name === "Abdos sur ballon" ? 7400 : 4600);
      const f = t % 1;
      const u =
        (1 -
          Math.cos(
            Math.PI * Math.min(1, Math.min(f, 1 - f) * (hold ? 7 : 2.6)),
          )) /
        2;
      const side = alternating && Math.floor(t) % 2;
      label.textContent = hold
        ? u > 0.99
          ? "Tiens et respire"
          : "Mise en place"
        : u > 0.99
          ? name === "Abdos sur ballon"
            ? "Trois respirations"
            : "Position finale"
          : f < 0.5
            ? "Départ · mouvement"
            : "Retour contrôlé";
      drawPose(ctx, name, u, side);
      button.textContent = paused ? "▶ Lire" : "Ⅱ Pause";
      button.setAttribute(
        "aria-label",
        paused ? "Lire la démo" : "Suspendre la démo",
      );
    };
    const frame = (now) => {
      if (
        paused ||
        !this.isConnected ||
        !this.getClientRects().length ||
        !this.closest("dialog[open]")
      )
        return;
      if (last)
        time +=
          Math.min(70, now - last) * (speed.textContent === "×1" ? 1 : 0.5);
      last = now;
      draw();
      this.frameId = requestAnimationFrame(frame);
    };
    const speed = document.createElement("button");
    speed.type = "button";
    speed.textContent = "×1";
    speed.setAttribute("aria-label", "Ralentir la démo");
    button.before(speed);
    speed.onclick = () => {
      speed.textContent = speed.textContent === "×1" ? "×0,5" : "×1";
      speed.setAttribute(
        "aria-label",
        speed.textContent === "×1" ? "Ralentir la démo" : "Vitesse normale",
      );
    };
    const play = () => {
      cancelAnimationFrame(this.frameId);
      last = 0;
      draw();
      if (!paused) this.frameId = requestAnimationFrame(frame);
    };
    button.onclick = () => {
      paused = !paused;
      play();
    };
    const details = this.closest("details");
    if (details) details.addEventListener("toggle", play);
    play();
  }
  disconnectedCallback() {
    cancelAnimationFrame(this.frameId);
  }
}
customElements.define("tempo-demo", TempoDemo);
function drawPose(ctx, name, u, swap) {
  const ink = "#23332f",
    skin = "#c87950",
    shirt = "#f65e29",
    dark = "#804934";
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
  line([22, 155], [298, 155], 5, "#c7cbbc");
  if (name === "Planche côté droit") {
    ctx.translate(320, 0);
    ctx.scale(-1, 1);
  }
  let s = [110, 136],
    h = [177, 136],
    head = [82, 136],
    face = -1;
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
    dot([153, 117], 35, "#83aca3");
    line([124, 104], [183, 104], 2, "#608c83");
    h = [153, 77];
    s = polar(h, 53, -1.55 - 0.42 * u);
    head = polar(s, 22, -1.55 - 0.42 * u);
  } else if (dog || quad || tap) {
    s = [105, tap ? 79 : 94];
    h = tap ? [171, 102] : [174, 94];
    head = [78, tap ? 76 : 94];
    face = 1;
  } else if (wheel) {
    h = [181 - 17 * u, 96 + 9 * u];
    s = polar(h, 66, 3.54 - 0.25 * u);
    head = polar(s, 26, 3.37 - 0.25 * u);
    face = 1;
  } else if (name.startsWith("Planche")) {
    const knees = name.endsWith("genoux");
    s = [91, 113];
    h = [156, 129 - (knees ? -4 : 3) * u];
    head = [64, 106];
    face = side ? 0 : 1;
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
      const a = active ? u : 0;
      hand = dog
        ? polar(s, 54, 1.57 + a * 1.82)
        : mix(add(s, off, tap ? 68 : 54), add(s, 5, 6), a);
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
    } else {
      foot = [(bridge ? 222 : 242) + off, 146];
      if (!bridge && active) foot = mix(foot, [225, 88], u);
      knee = bend(h, foot, 48, 1);
    }
    arms.push([elbow, hand]);
    legs.push([knee, foot, add(foot, ...toe)]);
  }
  function leg(i) {
    const [k, f, toe] = legs[i];
    line(h, k, 18, i ? ink : "#52655f");
    line(k, f, 13, i ? "#354842" : "#62756e");
    line(f, toe, 10, i ? shirt : "#be4924");
  }
  function arm(i) {
    const [e, b] = arms[i],
      c = i ? skin : dark;
    line(s, e, 12, c);
    line(s, mix(s, e, 0.34), 15, i ? "#e0481c" : "#ac431e");
    line(e, b, 10, c);
    dot(b, 6, c);
  }
  leg(0);
  arm(0);
  line(s, head, 12, skin);
  dot(head, 13, skin);
  dot(add(head, ball ? -4 : -5, face === 1 ? -4 : 3), 10, ink);
  dot(add(head, ball ? 7 : 2, ball ? -3 : face * 7), 1.6, ink);
  line(s, h, 28, shirt);
  line(s, mix(s, h, 0.38), 32, shirt);
  leg(1);
  line(mix(h, s, 0.14), h, 25, ink);
  arm(1);
  if (name === "Pont avec mini-bande") {
    const a = mix(h, legs[1][0], 0.77);
    line(add(a, -6, -9), add(a, 7, 9), 7, "#e7bf48");
  }
  if (wheel) {
    const p = arms[1][1];
    dot(p, 18, ink);
    dot(p, 12, "#e3e5dc");
    line(p, polar(p, 11, -u * 3.2), 4, shirt);
    dot(p, 5, ink);
  }
  ctx.restore();
}
