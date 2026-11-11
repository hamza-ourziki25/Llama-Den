// Tiny, safe markdown renderer for bot replies.
// Escapes all HTML first, so model output can never inject markup.
function renderMarkdown(src) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  function inline(s) {
    const codes = [];
    s = s.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return "\u0001" + (codes.length - 1) + "\u0001"; });
    s = s.replace(/\\\*/g, "\u0002");                                  // \* -> literal *
    s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^*\w])\*(?!\s)(.+?)(?<!\s)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/\u0002/g, "*");
    return s.replace(/\u0001(\d+)\u0001/g, (_, i) => "<code>" + codes[i] + "</code>");
  }

  // pull out fenced code blocks first (also works while the reply is still streaming)
  const blocks = [];
  let text = src.replace(/\r\n/g, "\n").replace(/```[^\n]*\n([\s\S]*?)(```|$)/g, (_, code) => {
    blocks.push(code.replace(/\n$/, ""));
    return "\n\u0000" + (blocks.length - 1) + "\u0000\n";
  });
  text = esc(text);

  const out = [];
  let para = [], list = null;
  const flushPara = () => {
    if (para.length) out.push("<p>" + para.map(inline).join("<br>") + "</p>");
    para = [];
  };
  const flushList = () => {
    if (list) out.push("<" + list.t + ">" + list.items.map((i) => "<li>" + inline(i) + "</li>").join("") + "</" + list.t + ">");
    list = null;
  };
  const addItem = (t, content) => {
    flushPara();
    if (!list || list.t !== t) { flushList(); list = { t, items: [] }; }
    list.items.push(content);
  };

  for (const line of text.split("\n")) {
    let m;
    if ((m = line.match(/^\u0000(\d+)\u0000$/))) {
      flushPara(); flushList();
      out.push("<pre><code>" + esc(blocks[m[1]]) + "</code></pre>");
    } else if ((m = line.match(/^#{1,6}\s+(.*)$/))) {
      flushPara(); flushList();
      out.push("<h3>" + inline(m[1]) + "</h3>");
    } else if ((m = line.match(/^\s*[*-]\s+(.*)$/))) {
      addItem("ul", m[1]);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) {
      addItem("ol", m[1]);
    } else if (line.trim() === "") {
      flushPara(); flushList();
    } else {
      flushList(); para.push(line);
    }
  }
  flushPara(); flushList();
  return out.join("");
}