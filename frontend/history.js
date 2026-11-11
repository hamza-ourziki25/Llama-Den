const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
const searchWrap = document.getElementById("search-wrap");
const countEl = document.getElementById("count");
const clearAllBtn = document.getElementById("clear-all");

const dateFmt = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });

function formatWhen(ts) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return "Today, " + timeFmt.format(d);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday, " + timeFmt.format(d);
  return dateFmt.format(d) + ", " + timeFmt.format(d);
}

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function buildItem(chat, index) {
  const item = el("div", "item");
  item.style.setProperty("--i", Math.min(index, 8));

  const link = el("a", "item-main");
  link.href = "index.html?chat=" + encodeURIComponent(chat.id);

  const last = chat.messages[chat.messages.length - 1];
  const count = chat.messages.length;

  link.append(
    el("span", "item-title", chat.title),
    el("span", "item-preview", last ? last.content : ""),
    el("span", "item-meta", formatWhen(chat.updatedAt) + " · " + count + (count === 1 ? " message" : " messages"))
  );

  // two-step delete: first click asks, second click deletes
  const del = el("button", "del", "Delete");
  del.type = "button";
  del.setAttribute("aria-label", "Delete chat: " + chat.title);
  let armed = false, timer;
  del.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      del.textContent = "Sure?";
      del.classList.add("armed");
      timer = setTimeout(() => {
        armed = false;
        del.textContent = "Delete";
        del.classList.remove("armed");
      }, 2500);
      return;
    }
    clearTimeout(timer);
    item.classList.add("leaving");
    item.addEventListener("animationend", () => {
      ChatStore.remove(chat.id);
      render();
    }, { once: true });
  });

  item.append(link, del);
  return item;
}

function emptyState(title, sub, withLink) {
  const box = el("div", "empty");
  box.append(el("p", "empty-title", title), el("p", "empty-sub", sub));
  if (withLink) {
    const a = el("a", "ghost cta", "Start a chat");
    a.href = "index.html";
    box.append(a);
  }
  return box;
}

function render() {
  const all = ChatStore.all();
  const q = searchEl.value.trim().toLowerCase();

  const shown = q
    ? all.filter((c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q)))
    : all;

  countEl.textContent = all.length + (all.length === 1 ? " chat" : " chats") + " saved on this device";
  clearAllBtn.hidden = all.length === 0;
  searchWrap.hidden = all.length === 0;

  listEl.replaceChildren();
  if (all.length === 0) {
    listEl.append(emptyState("No chats yet", "Your conversations will show up here.", true));
  } else if (shown.length === 0) {
    listEl.append(emptyState("Nothing found", "No chat matches “" + searchEl.value.trim() + "”.", false));
  } else {
    shown.forEach((c, i) => listEl.append(buildItem(c, i)));
  }
}

searchEl.addEventListener("input", render);

// two-step "Delete all"
let armedAll = false, timerAll;
clearAllBtn.addEventListener("click", () => {
  if (!armedAll) {
    armedAll = true;
    clearAllBtn.textContent = "Click again to confirm";
    timerAll = setTimeout(() => {
      armedAll = false;
      clearAllBtn.textContent = "Delete all";
    }, 3000);
    return;
  }
  clearTimeout(timerAll);
  armedAll = false;
  clearAllBtn.textContent = "Delete all";
  ChatStore.clearAll();
  render();
});

render();