// Local storage for chats. Shared by the chat page and the future history page.
const ChatStore = (() => {
  const CHATS_KEY = "llama-chat:chats";
  const CURRENT_KEY = "llama-chat:current";

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("Could not save to local storage:", err);
      return false;
    }
  }

  function makeTitle(messages) {
    const first = messages.find((m) => m.role === "user");
    if (!first) return "New chat";
    const t = first.content.trim().replace(/\s+/g, " ");
    return t.length > 42 ? t.slice(0, 42) + "…" : t;
  }

  return {
    // All chats, newest activity first
    all() {
      return read(CHATS_KEY, []).sort((a, b) => b.updatedAt - a.updatedAt);
    },

    get(id) {
      return read(CHATS_KEY, []).find((c) => c.id === id) || null;
    },

    create() {
      const now = Date.now();
      return { id: "c_" + now.toString(36) + Math.random().toString(36).slice(2, 6),
               title: "New chat", createdAt: now, updatedAt: now, messages: [] };
    },

    // Insert or update a chat
    save(chat) {
      chat.updatedAt = Date.now();
      chat.title = makeTitle(chat.messages);
      const chats = read(CHATS_KEY, []);
      const i = chats.findIndex((c) => c.id === chat.id);
      if (i === -1) chats.push(chat); else chats[i] = chat;
      return write(CHATS_KEY, chats);
    },

    remove(id) {
      write(CHATS_KEY, read(CHATS_KEY, []).filter((c) => c.id !== id));
      if (this.currentId() === id) this.setCurrent(null);
    },

    clearAll() {
      try {
        localStorage.removeItem(CHATS_KEY);
        localStorage.removeItem(CURRENT_KEY);
      } catch {}
    },

    currentId() {
      return read(CURRENT_KEY, null);
    },

    setCurrent(id) {
      if (id) write(CURRENT_KEY, id);
      else { try { localStorage.removeItem(CURRENT_KEY); } catch {} }
    }
  };
})();