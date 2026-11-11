const chatEl = document.getElementById("chat");
const form = document.getElementById("form");
const input = document.getElementById("input");
const sendBtn = document.getElementById("send");
const clearBtn = document.getElementById("clear");
const empty = document.getElementById("empty");
const orb = document.getElementById("orb");

// The chat on screen. Stays in memory until the first message, then it is saved.
let current = null;

function scrollToBottom(smooth = true) {
  chatEl.scrollTo({ top: chatEl.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}

function addMsg(text, cls, animate = true) {
  empty.classList.add("hidden");
  const d = document.createElement("div");
  d.className = "msg " + cls + (animate ? "" : " restored");
  if (cls === "bot") d.innerHTML = renderMarkdown(text);
  else d.textContent = text;
  chatEl.appendChild(d);
  scrollToBottom(animate);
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
  scrollToBottom(false);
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
  setBusy(true);

  addMsg(text, "user");
  current.messages.push({ role: "user", content: text, time: Date.now() });
  persist(); // saved right away, so nothing is lost if the page closes mid-reply

  const botDiv = addTyping();
  let reply = "";

  try {
    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // the server only needs role + content
      body: JSON.stringify({
        messages: current.messages.map(({ role, content }) => ({ role, content }))
      })
    });
    if (!res.ok) throw new Error("Bad response");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      reply += decoder.decode(value, { stream: true });
      botDiv.innerHTML = renderMarkdown(reply);
      chatEl.scrollTop = chatEl.scrollHeight;
    }
    current.messages.push({ role: "assistant", content: reply, time: Date.now() });
  } catch (err) {
    botDiv.classList.add("error");
    botDiv.textContent = "Couldn't reach the server. Check that it's running and try again.";
    current.messages.pop(); // drop the unanswered user message
  }

  persist();
  setBusy(false);
  input.focus();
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