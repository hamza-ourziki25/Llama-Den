// Model picker: provider list on the left, models of the hovered provider on the right.
const ModelPicker = (() => {
  const KEY = "llamaden.model";
  const FALLBACK = { provider: "ollama", model: "llama3.2:1b" };
  const NAMES = { ollama: "Ollama", groq: "Groq", google: "Google", nvidia: "NVIDIA", openrouter: "OpenRouter" };
  const ORDER = ["ollama", "groq", "google", "nvidia", "openrouter"];

  const $ = (id) => document.getElementById(id);
  const picker = $("modelPicker");
  const btn = $("modelBtn");
  const label = $("modelLabel");
  const provList = $("providerList");
  const modelList = $("modelList");

  let catalog = {};
  let selected = loadSaved();
  let hovered = selected.provider;

  function loadSaved() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && s.provider && s.model) return s;
    } catch {}
    return { ...FALLBACK };
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(selected)); } catch {}
  }

  const nameOf = (p) => NAMES[p] || p;
  const badgeOf = (m) => (m.status === "limited" ? "limited" : "free");
  const findModel = (p, id) => (catalog[p] || []).find((m) => m.id === id);

  function providers() {
    const keys = Object.keys(catalog).filter((p) => catalog[p].length);
    return keys.sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }

  function updateLabel() {
    const m = findModel(selected.provider, selected.model);
    label.textContent = nameOf(selected.provider) + " · " + (m ? m.name : selected.model);
  }

  function renderProviders() {
    provList.innerHTML = "";
    providers().forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.provider = p;
      b.className = "mp-provider" + (p === selected.provider ? " current" : "");

      const n = document.createElement("span");
      n.className = "mp-pname";
      n.textContent = nameOf(p);

      const c = document.createElement("span");
      c.className = "mp-count";
      c.textContent = catalog[p].length;

      b.append(n, c);
      b.addEventListener("mouseenter", () => showProvider(p));
      b.addEventListener("click", () => showProvider(p)); // touch screens
      provList.appendChild(b);
    });
    markActive();
  }

  function markActive() {
    provList.querySelectorAll(".mp-provider").forEach((b) => {
      b.classList.toggle("active", b.dataset.provider === hovered);
    });
  }

  function showProvider(p) {
    hovered = p;
    markActive();
    modelList.innerHTML = "";
    modelList.scrollTop = 0;

    const items = catalog[p] || [];
    if (!items.length) {
      const e = document.createElement("div");
      e.className = "mp-empty";
      e.textContent = "No models";
      modelList.appendChild(e);
      return;
    }

    items.forEach((m) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mp-model" + (p === selected.provider && m.id === selected.model ? " selected" : "");
      b.title = m.id;

      const n = document.createElement("span");
      n.className = "mp-mname";
      n.textContent = m.name;

      const t = document.createElement("span");
      const kind = badgeOf(m);
      t.className = "mp-badge " + kind;
      t.textContent = kind;

      b.append(n, t);
      b.addEventListener("click", () => choose(p, m.id));
      modelList.appendChild(b);
    });
  }

  function choose(provider, model) {
    selected = { provider, model };
    save();
    updateLabel();
    renderProviders();
    close();
  }

  function open() {
    hovered = selected.provider;
    renderProviders();
    showProvider(hovered);
    picker.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
  }

  function close() {
    picker.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", () => {
    picker.classList.contains("open") ? close() : open();
  });
  document.addEventListener("click", (e) => {
    if (!picker.contains(e.target)) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  async function init() {
    try {
      const res = await fetch("/models");
      if (!res.ok) throw new Error();
      catalog = await res.json();
    } catch {
      catalog = { ollama: [{ id: FALLBACK.model, name: FALLBACK.model, status: "ok" }] };
    }
    // saved model no longer exists (file edited, key removed...) -> fall back
    if (!findModel(selected.provider, selected.model)) {
      selected = { ...FALLBACK };
    }
    updateLabel();
  }
  init();

  return { get: () => ({ ...selected }) };
})();