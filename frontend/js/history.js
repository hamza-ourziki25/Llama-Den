const KEY = "llama-chat:chats";
const listEl = document.getElementById("list");
const countEl = document.getElementById("count");
const clearAllBtn = document.getElementById("clearAll");

const modal = document.getElementById("modal");
const mTitle = document.getElementById("mTitle");
const mText = document.getElementById("mText");
const mCancel = document.getElementById("mCancel");
const mConfirm = document.getElementById("mConfirm");

function load() {
  try {
    const a = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

function save(chats) {
  localStorage.setItem(KEY, JSON.stringify(chats));
}

function lastTime(c) {
  const msgs = c.messages || [];
  const t = msgs.length ? msgs[msgs.length - 1].time : null;
  return t || c.updatedAt || c.createdAt || 0;
}

function lastModel(c) {
  const msgs = (c.messages || []).filter((m) => m.role === "assistant" && m.model);
  return msgs.length ? msgs[msgs.length - 1].model : "";
}

function fmt(t) {
  if (!t) return "";
  return new Date(t).toLocaleString([], {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
  });
}

/* ---------- confirmation popup (no alert/confirm) ---------- */
let onConfirm = null;

function askConfirm(title, text, action) {
  mTitle.textContent = title;
  mText.textContent = text;
  onConfirm = action;
  modal.hidden = false;
  mCancel.focus(); // the safe choice is focused by default
}

function closeModal() {
  modal.hidden = true;
  onConfirm = null;
}

mCancel.addEventListener("click", closeModal);
mConfirm.addEventListener("click", () => {
  const action = onConfirm;
  closeModal();
  if (action) action();
});
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal(); // click on the dark background
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.hidden) closeModal();
});

/* ---------- list ---------- */
function render() {
  const chats = load()
    .filter((c) => c && c.id)
    .sort((a, b) => lastTime(b) - lastTime(a));

  countEl.textContent = chats.length + (chats.length === 1 ? " chat" : " chats");
  clearAllBtn.hidden = chats.length === 0;
  listEl.innerHTML = "";

  if (!chats.length) {
    const e = document.createElement("p");
    e.className = "h-empty";
    e.textContent = "No chats yet. Start one and it will show up here.";
    listEl.appendChild(e);
    return;
  }

  chats.forEach((c) => {
    const row = document.createElement("div");
    row.className = "h-item";

    const open = document.createElement("a");
    open.className = "h-open";
    open.href = "/?chat=" + encodeURIComponent(c.id);

    const title = document.createElement("span");
    title.className = "h-title";
    title.textContent = c.title || "Untitled chat";

    const n = (c.messages || []).length;
    const model = lastModel(c);
    const meta = document.createElement("span");
    meta.className = "h-meta";
    meta.textContent = [fmt(lastTime(c)), n + (n === 1 ? " message" : " messages"), model]
      .filter(Boolean).join(" · ");

    open.append(title, meta);

    const del = document.createElement("button");
    del.className = "h-del";
    del.type = "button";
    del.title = "Delete chat";
    del.setAttribute("aria-label", "Delete chat");
    del.textContent = "×";
    del.addEventListener("click", () => {
      askConfirm(
        "Delete this chat?",
        "\u201C" + (c.title || "Untitled chat") + "\u201D will be removed. This cannot be undone.",
        () => {
          save(load().filter((x) => x.id !== c.id));
          render();
        }
      );
    });

    row.append(open, del);
    listEl.appendChild(row);
  });
}

clearAllBtn.addEventListener("click", () => {
  const n = load().length;
  askConfirm(
    "Delete all chats?",
    "All " + n + (n === 1 ? " chat" : " chats") + " will be removed. This cannot be undone.",
    () => {
      save([]);
      render();
    }
  );
});

render();