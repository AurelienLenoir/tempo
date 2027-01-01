const Session = (() => {
  const saved = "tempo.2027.resume";
  let current = null,
    lock,
    context,
    voice = false,
    auto = false,
    signal = false,
    ticker,
    paused = false,
    position,
    seconds,
    lastTick,
    manualPause = false;
  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(saved));
      if (
        d &&
        Number.isInteger(d.week) &&
        d.week >= 0 &&
        d.week < 52 &&
        [0, 1].includes(d.a) &&
        Array.isArray(d.moves) &&
        d.moves.length &&
        Number.isInteger(d.index) &&
        d.index >= 0 &&
        d.index < 2 * d.moves.length * d.rounds &&
        [1, 2, 3].includes(d.rounds)
      )
        return d;
    } catch {
      /* Fonction facultative indisponible. */
    }
    return null;
  }
  function persist() {
    if (!current) return;
    try {
      localStorage.setItem(
        saved,
        JSON.stringify({ ...current, index: position, remaining: seconds }),
      );
    } catch {
      warn.textContent =
        "Impossible de mémoriser cette séance sur cet appareil.";
    }
  }
  function say(text) {
    if (!voice || !window.speechSynthesis) return;
    speechSynthesis.cancel();
    const msg = new SpeechSynthesisUtterance(text);
    msg.lang = "fr-FR";
    speechSynthesis.speak(msg);
  }
  function beep() {
    if (!signal || !context) return;
    const oscillator = context.createOscillator(),
      gain = context.createGain();
    gain.gain.value = 0.055;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.12);
  }
  async function keepAwake() {
    if (!navigator.wakeLock || !current || (lock && !lock.released)) return;
    try {
      lock = await navigator.wakeLock.request("screen");
      if (!current) await lock.release();
    } catch {
      /* Fonction facultative indisponible. */
    }
  }
  function stop() {
    clearInterval(ticker);
    if (voice) window.speechSynthesis?.cancel();
    lock?.release();
    lock = null;
    current = null;
    modal.classList.remove("workout");
  }
  function banner() {
    const d = read();
    if (!d || blocked() || log[d.week + "-" + d.a]) return "";
    return `<article><div><small>S${d.week + 1} · Séance en pause</small><h3>${title(d.a)}</h3></div><button class="primary" onclick="Session.resume()">Reprendre</button></article>`;
  }
  function resume() {
    const d = read();
    if (!d || blocked()) return;
    w = d.week;
    render();
    modal.showModal();
    begin(d);
  }
  function begin(d) {
    if (
      !d.index &&
      d.index !== 0 &&
      read() &&
      !confirm("Remplacer la séance en pause par cette nouvelle séance ?")
    )
      return;
    if (!modal.open) modal.showModal();
    current = d;
    voice = d.voice;
    auto = d.auto;
    signal = d.signal;
    if (signal && window.AudioContext) {
      try {
        context ??= new AudioContext();
        context.resume().catch(() => {});
      } catch {
        /* Fonction facultative indisponible. */
      }
    }
    modal.classList.add("workout");
    keepAwake();
    const list = [
      {
        name: "Échauffement",
        tip: "Marche sur place puis mobilise doucement les épaules et le bassin.",
        seconds: 120,
        round: 0,
        dose: "",
      },
    ];
    for (let i = 1; i <= d.rounds; i++)
      d.moves.forEach((m, j) => {
        if (j || i > 1)
          list.push({
            name: "Repos",
            seconds: j ? 30 : 60,
            tip: "À suivre · " + m.name,
            round: 0,
            dose: "",
          });
        const n = parseInt(m.dose) || 5;
        list.push({
          ...m,
          seconds:
            m.seconds ||
            (auto ? Math.max(15, n * (m.dose.includes("côté") ? 8 : 4)) : 0),
          round: i,
        });
      });
    function step(i, left = null) {
      clearInterval(ticker);
      if (i >= list.length) {
        stop();
        finish(d.a, d);
        return;
      }
      const m = list[i];
      position = i;
      seconds = left ?? m.seconds;
      paused = false;
      manualPause = false;
      lastTick = Date.now();
      persist();
      modal.innerHTML = `<div class="sessionBody"><small></small><progress max="${list.length}" value="${i + 1}"></progress><h2></h2><div class="visual"></div><p></p><div class="target"></div><div class="big"></div></div><div class="actions"><button id="next" class="primary">${m.seconds ? "Passer" : "Fait ✓"}</button><button id="pause">Pause</button>${i ? '<button id="prev">Retour</button>' : ""}<button id="leave">Quitter</button></div>`;
      const find = (k) => modal.querySelector(k);
      find("small").textContent = m.round
        ? "Tour " + m.round + " / " + d.rounds
        : "Tempo";
      find("h2").textContent = m.name;
      find("p").textContent = m.tip;
      if (m.round) {
        const demo = document.createElement("tempo-demo");
        demo.setAttribute("move", m.name);
        find(".visual").append(demo);
      }
      if (m.seconds && m.dose && !m.dose.endsWith(" s"))
        find(".target").textContent = m.dose + " · durée indicative";
      modal.scrollTop = 0;
      function paint() {
        const n = Math.ceil(seconds);
        find(".big").textContent = m.seconds
          ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0")
          : m.dose;
      }
      function pause() {
        paused = !paused;
        manualPause = paused;
        lastTick = Date.now();
        find("#pause").textContent = paused ? "Reprendre" : "Pause";
        const demo = find("tempo-demo button:last-child");
        if (paused) {
          if (voice) window.speechSynthesis?.cancel();
          if (demo?.textContent.includes("Pause")) {
            demo.dataset.resume = "1";
            demo.click();
          }
        } else if (demo?.dataset.resume) {
          delete demo.dataset.resume;
          demo.click();
        }
        persist();
      }
      find("#pause").onclick = pause;
      find("#next").onclick = () => step(i + 1);
      if (i) find("#prev").onclick = () => step(i - 1);
      find("#leave").onclick = () => modal.close();
      paint();
      say(m.name + (m.round ? " " + m.dose : ". " + m.tip));
      if (m.seconds)
        ticker = setInterval(() => {
          if (paused || !current || !modal.open) return;
          const now = Date.now(),
            before = Math.ceil(seconds);
          seconds -= (now - lastTick) / 1000;
          lastTick = now;
          if (seconds <= 0) {
            beep();
            step(i + 1);
            return;
          }
          const n = Math.ceil(seconds);
          if (n === before) return;
          paint();
          persist();
          if (n <= 3) beep();
          if (n === Math.floor(m.seconds / 2) && m.seconds >= 20)
            say("À mi-parcours");
          if (n === 6 && list[i + 1]) say("Ensuite, " + list[i + 1].name);
        }, 150);
    }
    step(d.index ?? 0, d.remaining);
  }
  document.querySelector("dialog").addEventListener("close", () => {
    if (current && !modal.open) {
      persist();
      stop();
      render();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (!current) return;
    if (document.hidden && !manualPause)
      document.getElementById("pause")?.click();
    else if (!document.hidden) keepAwake();
  });
  function start(a, items, rounds) {
    const option = (k) =>
      /** @type {HTMLInputElement} */ (document.getElementById(k))?.checked ||
      false;
    begin({
      week: w,
      a,
      moves: items,
      rounds,
      voice: option("voice"),
      signal: option("signal"),
      auto: option("auto"),
      config: config(a),
    });
  }
  function complete(a) {
    const d = read();
    if (d?.week === w && d.a === a)
      try {
        localStorage.removeItem(saved);
      } catch {
        /* Fonction facultative indisponible. */
      }
  }
  return { start, resume, banner, complete };
})();
