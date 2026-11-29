const chatEl = document.getElementById("chat");
const form = document.getElementById("form");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");
const clearBtn = document.getElementById("clear");
const empty = document.getElementById("empty");
const orb = document.getElementById("orb");

// The chat on screen. Stays in memory until the first message, then it is saved.
let current = null;

// Auto-follow only while the user is near the bottom
let stickToBottom = true;

chatEl.addEventListener("scroll", () => {
  stickToBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 80;
});

function scrollToBottom(force = false) {
  if (force || stickToBottom) {
    chatEl.scrollTop = chatEl.scrollHeight;
    stickToBottom = true;
  }
}

function autoResize() {
  input.style.height = "auto";
  const cs = getComputedStyle(input);
  const line = parseFloat(cs.lineHeight);
  const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const max = line * 3 + pad;                       // exactly 3 lines
  input.style.height = Math.min(input.scrollHeight, max) + "px";
}

function addMsg(text, cls, animate = true) {
  empty.classList.add("hidden");
  const d = document.createElement("div");
  d.className = "msg " + cls + (animate ? "" : " restored");
  if (cls === "bot") d.innerHTML = renderMarkdown(text);
  else d.textContent = text;
  chatEl.appendChild(d);
  scrollToBottom(true);
  return d;
}

function addTyping() {
  const d = addMsg("", "bot");
  d.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
  return d;
}

function setBusy(busy) {
  sendBtn.disabled = busy;
  orb.classList.toggle("busy", busy);
}

function clearScreen() {
  chatEl.querySelectorAll(".msg").forEach((m) => m.remove());
  empty.classList.remove("hidden");
}

function startNewChat() {
  current = ChatStore.create();
  ChatStore.setCurrent(null);
  clearScreen();
}

function openChat(chat) {
  current = chat;
  ChatStore.setCurrent(chat.id);
  clearScreen();
  chat.messages.forEach((m) =>
    addMsg(m.content, m.role === "user" ? "user" : "bot", false)
  );
  scrollToBottom(true);
}

// Persist the current chat (only once it has messages)
function persist() {
  if (!current || current.messages.length === 0) return;
  ChatStore.save(current);
  ChatStore.setCurrent(current.id);
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  autoResize();
  setBusy(true);

  addMsg(text, "user");
  current.messages.push({ role: "user", content: text, time: Date.now() });
  persist(); // saved right away, so nothing is lost if the page closes mid-reply

  const botDiv = addTyping();
  let reply = "";

  try {
    const { provider, model } = ModelPicker.get();
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        model,
        // the server only needs role + content
        messages: current.messages.map(({ role, content }) => ({ role, content }))
      })
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const err = new Error(data.error || "Bad response");
      err.fromServer = true;
      throw err;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      reply += decoder.decode(value, { stream: true });
      botDiv.innerHTML = renderMarkdown(reply);
      scrollToBottom(); // only follows if you're at the bottom
    }
    current.messages.push({ role: "assistant", content: reply, time: Date.now() });
  } catch (err) {
    botDiv.classList.add("error");
    botDiv.textContent = err.fromServer
      ? err.message
      : "Couldn't reach the server. Check that it's running and try again.";
    current.messages.pop(); // drop the unanswered user message
  }

  persist();
  setBusy(false);
  input.focus();
});

// Textarea: auto-grow, Enter = send, Shift+Enter = new line
input.addEventListener("input", autoResize);
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    if (sendBtn.disabled || !input.value.trim()) return; // busy or empty
    form.requestSubmit();
  }
});

clearBtn.addEventListener("click", () => {
  startNewChat();
  input.focus();
});

// On load: open ?chat=<id> if given (for the history page), else the last chat
(function init() {
  const wanted = new URLSearchParams(location.search).get("chat") || ChatStore.currentId();
  const saved = wanted ? ChatStore.get(wanted) : null;
  if (saved) openChat(saved);
  else startNewChat();
  input.focus();
})();