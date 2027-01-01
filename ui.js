/* Briques d’interface partagées : création de nœuds, feuilles, champs. */
const ICONS = {
  today:
    '<path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6"/><circle cx="12" cy="12" r="3.6"/>',
  plan: '<rect x="4" y="5.5" width="16" height="14.5" rx="3"/><path d="M4 10.5h16M8.5 3.5v4M15.5 3.5v4"/>',
  progress: '<path d="M4 17.5 9.5 11l4 3.5L20 7M15.5 7H20v4.5"/>',
  profile:
    '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20c1-3.8 3.9-5.5 7.5-5.5s6.5 1.7 7.5 5.5"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.500l-11 11"/>',
  next: '<path d="m9.5 6 6 6-6 6"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.500L19 7.5"/>',
  pause: '<path d="M8.5 6v12M15.5 6v12"/>',
  play: '<path d="M8 5.500v13l10.5-6.500z" fill="currentColor"/>',
  skip: '<path d="M6 6v12l8.5-6zM18 6v12" fill="currentColor"/>',
  sound:
    '<path d="M4.5 9.500v5H8l4.5 4v-13L8 9.500zM16 9a4.5 4.5 0 0 1 0 6M18.5 6.500a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4.5 9.500v5H8l4.5 4v-13L8 9.500zM16.5 9.500l5 5M21.5 9.500l-5 5"/>',
};
/** Crée un nœud. Les chaînes sont toujours insérées comme texte. */
function h(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) node[k] = v;
    else if (k === "value" || k === "checked") node[k] = v;
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  node.append(
    ...kids
      .flat(Infinity)
      .filter((x) => x !== undefined && x !== null && x !== false),
  );
  return node;
}
const UI = (() => {
  function icon(name) {
    const box = h("span", { class: "icon", "aria-hidden": "true" });
    box.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
    return box;
  }
  const button = (label, onclick, kind = "", props = {}) =>
    h(
      "button",
      { type: "button", class: "btn " + kind, onclick, ...props },
      label,
    );
  const iconButton = (name, label, onclick, kind = "") =>
    h(
      "button",
      {
        type: "button",
        class: "icon-btn " + kind,
        "aria-label": label,
        onclick,
      },
      icon(name),
    );
  let toastTimer;
  function toast(message, action) {
    document.querySelector(".toast")?.remove();
    clearTimeout(toastTimer);
    const box = h(
      "div",
      { class: "toast", role: "status" },
      h("span", {}, message),
      action &&
        h("button", { type: "button", onclick: action.run }, action.label),
    );
    // Une feuille modale masque le reste de la page : le message va dedans.
    const open = [...document.querySelectorAll("dialog[open]:not(.closing)")];
    (open.at(-1) || document.body).append(box);
    if (!action) toastTimer = setTimeout(() => box.remove(), 3500);
  }
  /** Panneau montant du bas. Unique motif de navigation secondaire de Tempo. */
  function sheet({ title, body = [], footer, kind = "", onclose } = {}) {
    const content = h("div", { class: "sheet-body" }, body);
    const foot = h("div", { class: "sheet-foot" });
    const heading = h("h2", {}, title);
    const el = h(
      "dialog",
      { class: "sheet " + kind, "aria-label": title },
      h(
        "header",
        { class: "sheet-head" },
        heading,
        iconButton("close", "Fermer", () => close()),
      ),
      content,
      foot,
    );
    let closing = false;
    function close() {
      if (closing) return;
      closing = true;
      el.classList.add("closing");
      setTimeout(() => el.close(), 180);
    }
    function set(nextBody, nextFoot, nextTitle) {
      content.replaceChildren(...[nextBody].flat(Infinity).filter(Boolean));
      setFoot(nextFoot);
      if (nextTitle) {
        heading.textContent = nextTitle;
        el.setAttribute("aria-label", nextTitle);
      }
    }
    function setFoot(next) {
      const nodes = [next].flat(Infinity).filter(Boolean);
      foot.replaceChildren(...nodes);
      foot.hidden = !nodes.length;
    }
    setFoot(footer);
    el.addEventListener("cancel", (e) => {
      e.preventDefault();
      close();
    });
    el.addEventListener("click", (e) => {
      if (e.target === el) close();
    });
    el.addEventListener("close", () => {
      el.remove();
      onclose?.();
    });
    document.body.append(el);
    el.showModal();
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    return { el, close, set, setFoot, body: content };
  }
  function confirm(title, text, yes, danger = false) {
    return new Promise((resolve) => {
      let answer = false;
      const s = sheet({
        title,
        body: h("p", { class: "muted" }, text),
        footer: [
          button(
            yes,
            () => ((answer = true), s.close()),
            danger ? "danger" : "primary",
          ),
          button("Annuler", () => s.close()),
        ],
        onclose: () => resolve(answer),
      });
    });
  }
  /** Choix unique. options : [[valeur, libellé], …] */
  function segmented(label, options, value, onchange) {
    const box = h("div", {
      class: "segmented",
      role: "radiogroup",
      "aria-label": label,
    });
    const paint = (v) =>
      box.replaceChildren(
        ...options.map(([key, text]) =>
          h(
            "button",
            {
              type: "button",
              role: "radio",
              "aria-checked": String(key === v),
              onclick: () => {
                if (key === v) return;
                paint(key);
                onchange(key);
              },
            },
            text,
          ),
        ),
      );
    paint(value);
    return box;
  }
  /** Jours de la semaine, plusieurs choix possibles. Rend les indices triés, 0 lundi. */
  function weekdays(label, names, selected, onchange) {
    const picked = new Set(selected);
    return h(
      "div",
      { class: "weekdays", role: "group", "aria-label": label },
      names.map((name, i) =>
        h(
          "button",
          {
            type: "button",
            "aria-label": name,
            "aria-pressed": String(picked.has(i)),
            onclick: (e) => {
              if (!picked.delete(i)) picked.add(i);
              e.currentTarget.setAttribute("aria-pressed", picked.has(i));
              onchange([...picked].sort());
            },
          },
          name.slice(0, 3),
        ),
      ),
    );
  }
  function toggle(label, hint, checked, onchange) {
    return h(
      "label",
      { class: "row" },
      h(
        "span",
        { class: "row-text" },
        h("b", {}, label),
        hint && h("small", {}, hint),
      ),
      h("input", {
        type: "checkbox",
        class: "switch",
        role: "switch",
        checked,
        onchange: (e) => onchange(e.target.checked),
      }),
    );
  }
  function row(label, hint, onclick, value) {
    return h(
      "button",
      { type: "button", class: "row", onclick },
      h(
        "span",
        { class: "row-text" },
        h("b", {}, label),
        hint && h("small", {}, hint),
      ),
      value && h("span", { class: "row-value" }, value),
      icon("next"),
    );
  }
  const group = (title, ...rows) =>
    h(
      "section",
      { class: "group" },
      title && h("h2", {}, title),
      h("div", { class: "card rows" }, rows),
    );
  const field = (label, control, hint) =>
    h(
      "label",
      { class: "field" },
      h("span", {}, label),
      control,
      hint && h("small", {}, hint),
    );
  const input = (type, value, props = {}) =>
    h("input", { type, value: value ?? "", ...props });
  /** Champ décimal : accepte la virgule et le point, clavier numérique sur iPhone. */
  const decimal = (value, props = {}) =>
    input(
      "text",
      value === "" || value == null ? "" : String(value).replace(".", ","),
      {
        inputmode: "decimal",
        autocomplete: "off",
        ...props,
      },
    );
  /** Lit un champ décimal. null si vide, NaN si hors limites ou illisible. */
  function readDecimal(control, min, max, digits = 1) {
    const text = control.value.replace(/\s/g, "");
    if (!text) return null;
    const value = Number(text.replace(",", "."));
    return new RegExp(`^\\d+([.,]\\d{1,${digits}})?$`).test(text) &&
      value >= min &&
      value <= max
      ? value
      : NaN;
  }
  const number = (x) =>
    Number(x).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const day = (
    iso,
    options = { weekday: "long", day: "numeric", month: "long" },
  ) => {
    const text = new Date(iso + "T12:00").toLocaleDateString("fr-FR", options);
    return text[0].toUpperCase() + text.slice(1);
  };
  const shortDay = (iso) => day(iso, { day: "numeric", month: "short" });
  const plural = (n, word, many = word + "s") => `${n} ${n > 1 ? many : word}`;
  /** Deux barres obliques par semaine, reprises du logo. */
  const slashes = (states) =>
    h(
      "span",
      { class: "slashes", "aria-hidden": "true" },
      states.map((s) => h("i", { class: s })),
    );
  function download(text, name, type) {
    const url = URL.createObjectURL(
      text instanceof Blob ? text : new Blob([text], { type }),
    );
    h("a", { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  return {
    icon,
    button,
    iconButton,
    toast,
    sheet,
    confirm,
    segmented,
    weekdays,
    toggle,
    row,
    group,
    field,
    input,
    decimal,
    readDecimal,
    number,
    day,
    shortDay,
    plural,
    slashes,
    download,
  };
})();
