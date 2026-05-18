const historyList = document.getElementById("historyList");
const chatBox = document.getElementById("chat");
const input = document.getElementById("text");

let chats = JSON.parse(localStorage.getItem("chats")) || [];
let activeChatIndex = 0;

/* ================= INIT ================= */
if (chats.length === 0) {
  chats = [[]];
}

async function send() {

  const text = input.value.trim();
  if (!text) return;

  const lower = text.toLowerCase();

  if (!chats[activeChatIndex]) {
    chats[activeChatIndex] = [];
  }

  // ================= NORMAL CHAT =================
  add(text, "user");
  showTyping();
  input.value = "";

  try {

    const res = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text })
    });

    const data = await res.json();

    removeTyping();

    const reply = addSmartEmojis(data.reply);

    add(reply, "bot");

    chats[activeChatIndex].push({ role: "user", text });
    chats[activeChatIndex].push({ role: "bot", text: data.reply });

    save();

  } catch (err) {
    removeTyping();
    add("Server error ❌", "bot");
  }
}

/* ================= ADD MESSAGE ================= */
function add(text, type) {

  const div = document.createElement("div");
  div.classList.add("msg", type);

  const textDiv = document.createElement("div");
  textDiv.classList.add("text");

  text = formatLinks(text);
  let formatted = formatUltraProAI(text);

  if (text.includes("<img")) {
    textDiv.innerHTML = text;
  } else {
    textDiv.innerHTML = formatCode(formatted);
  }

  div.appendChild(textDiv);

  if (type === "bot") {

    const btn = document.createElement("button");
    btn.innerText = "⬇ Download";
    btn.classList.add("download-btn");
    btn.onclick = () => downloadAI(text);
    div.appendChild(btn);

    const copyBtn = document.createElement("button");
    copyBtn.innerText = "Copy";
    copyBtn.classList.add("copy-btn");

    copyBtn.onclick = () => {
      navigator.clipboard.writeText(text);
      copyBtn.innerText = "Copied ✓";
      setTimeout(() => copyBtn.innerText = "Copy", 1000);
    };

    div.appendChild(copyBtn);
  }

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;

  Prism.highlightAll();
}

/* ================= SAVE ================= */
function save() {
  localStorage.setItem("chats", JSON.stringify(chats));
  renderHistory();
}

/* ================= HISTORY ================= */
function renderHistory() {
  historyList.innerHTML = "";

  chats.forEach((chat, index) => {

    const item = document.createElement("div");
    item.classList.add("history-item");

    // TITLE
    const title = document.createElement("span");
    title.innerText = getChatTitle(chat);
    title.style.flex = "1";
    title.onclick = () => loadChat(index);

    // DELETE BUTTON (ALWAYS CREATED)
    const delBtn = document.createElement("button");
    delBtn.innerText = "❌";
    delBtn.classList.add("delete-chat");

    delBtn.onclick = (e) => {
      e.stopPropagation();

      chats.splice(index, 1);

      // prevent empty crash
      if (chats.length === 0) {
        chats = [[]];
      }

      // reset active index safely
      activeChatIndex = Math.min(activeChatIndex, chats.length - 1);

      chatBox.innerHTML = "";
      loadChat(activeChatIndex);
      save();
    };

    item.appendChild(title);
    item.appendChild(delBtn);

    historyList.appendChild(item);
  });
}

/* ================= LOAD CHAT ================= */
function loadChat(index) {
  chatBox.innerHTML = "";
  activeChatIndex = index;

  chats[index].forEach(msg => {
    add(msg.text, msg.role);
  });
}

/* ================= NEW CHAT ================= */
document.getElementById("newChatBtn").onclick = () => {
  chats.unshift([]);
  activeChatIndex = 0;
  chatBox.innerHTML = "";
  save();
};

/* ================= ENTER KEY ================= */
input.addEventListener("keypress", (e) => {
  if (e.key === "Enter") send();
});

/* ================= INIT ================= */
renderHistory();
loadChat(activeChatIndex);

/* ================= VOICE ================= */
const micBtn = document.getElementById("micBtn");

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

if (SpeechRecognition) {
  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.lang = "en-US";

  micBtn.onclick = () => recognition.start();

  recognition.onresult = (event) => {
    input.value = event.results[0][0].transcript;
  };

  recognition.onerror = (err) => {
    console.log("Voice error:", err);
  };
} else {
  micBtn.disabled = true;
  micBtn.innerText = "❌";
}

/* ================= UPLOAD ================= */
async function uploadFile() {

  const file = document.getElementById("fileInput").files[0];

  if (!file) return alert("Select a file first");

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch("/upload", {
    method: "POST",
    body: formData,
  });

  const data = await response.json();

  add(`📄 ${data.text.substring(0, 1000)}`, "bot");
}

/* ================= DOWNLOAD ================= */
function downloadAI(text) {

  const blob = new Blob([text], { type: "text/plain" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "zyrox-ai-response.txt";
  a.click();

  URL.revokeObjectURL(url);
}

/* ================= EMOJIS ================= */
function addSmartEmojis(text) {

  let t = text.toLowerCase();

  if (t.includes("error") || t.includes("fail"))
    return "⚠️ " + text + " 😬";

  if (t.includes("success") || t.includes("done"))
    return "🎉 " + text + " 🚀";

  if (t.includes("help") || t.includes("how"))
    return "💡 " + text + " 🧠";

  if (t.includes("hello") || t.includes("hi"))
    return "👋 " + text + " 😊";

  return text + " 🤖";
}

/* ================= TYPING ================= */
function showTyping() {

  const div = document.createElement("div");
  div.classList.add("msg", "bot", "typing");
  div.innerText = "ZYROX AI is typing...";
  div.id = "typing";

  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function removeTyping() {
  const t = document.getElementById("typing");
  if (t) t.remove();
}

/* ================= CODE FORMAT ================= */
function formatCode(text) {

  return text.replace(/```(\w+)?\n([\s\S]*?)```/g,
    (match, lang, code) => {

      const id = "code_" + Math.random().toString(36).substr(2, 9);

      return `
<div class="code-block">
  <button class="copy-code-btn" onclick="copyCode('${id}')">Copy</button>
  <pre><code id="${id}" class="language-${lang || "javascript"}">
${escapeHtml(code)}
  </code></pre>
</div>
`;
    });
}

/* ================= COPY CODE ================= */
function copyCode(id) {
  const code = document.getElementById(id).innerText;
  navigator.clipboard.writeText(code);
}

/* ================= ESCAPE HTML ================= */
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* ================= LINKS ================= */
function formatLinks(text) {
  return text.replace(
    /(https?:\/\/[^\s]+)/g,
    (url) => `<a href="${url}" target="_blank">${url}</a>`
  );
}

/* ================= CHAT TITLE ================= */
function getChatTitle(chat) {

  if (!chat || chat.length === 0) return "New Chat";

  for (let msg of chat) {

    if (msg.role === "user") {

      let text = msg.text.trim().toLowerCase();

      if (["hi", "hello", "hey", "yo"].includes(text))
        continue;

      return msg.text.length > 35
        ? msg.text.substring(0, 35) + "..."
        : msg.text;
    }
  }

  return "New Chat";
}

/* ================= ULTRA FORMAT ================= */
function formatUltraProAI(text) {

  let t = text;

  t = t.replace(/\n/g, "<br>");

  t = t.replace(/Step\s*\d+[:.]?/gi,
    "<b style='color:#4ea1ff;'>$&</b>");

  t = t.replace(/(Explanation|Solution|Answer|Result|Overview):/gi,
    "<b style='color:#00d084;'>$1:</b>");

  t = t.replace(/Bonus:/gi,
    "<br><b style='color:#ffb400;'>⭐ Bonus:</b>");

  t = t.replace(/Tip:/gi,
    "<b style='color:#4ea1ff;'>💡 Tip:</b>");

  t = t.replace(/Important:/gi,
    "<b style='color:#ff4d4d;'>⚠ Important:</b>");

  t = t.replace(/Conclusion:/gi,
    "<b style='color:#b36bff;'>📌 Conclusion:</b>");

  t = t.replace(/^\s*[-*]\s+/gm, "• ");

  t = t.replace(/^\d+\.\s/gm, (m) => "<br><b>" + m + "</b>");

  return t;
}
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.querySelector(".sidebar");
const overlay = document.getElementById("overlay");

menuBtn.addEventListener("click", () => {
  sidebar.classList.add("active");
  overlay.classList.add("active");
});

overlay.addEventListener("click", () => {
  sidebar.classList.remove("active");
  overlay.classList.remove("active");
});
let isDragging = false;

let offsetX, offsetY;

menuBtn.addEventListener("touchstart", (e) => {

  isDragging = true;

  offsetX = e.touches[0].clientX - menuBtn.offsetLeft;
  offsetY = e.touches[0].clientY - menuBtn.offsetTop;

});

document.addEventListener("touchmove", (e) => {

  if (!isDragging) return;

  let x = e.touches[0].clientX - offsetX;
  let y = e.touches[0].clientY - offsetY;

  // SCREEN LIMITS
  const maxX = window.innerWidth - menuBtn.offsetWidth;
  const maxY = window.innerHeight - menuBtn.offsetHeight;

  x = Math.max(0, Math.min(x, maxX));
  y = Math.max(0, Math.min(y, maxY));

  menuBtn.style.left = x + "px";
  menuBtn.style.top = y + "px";

});

document.addEventListener("touchend", () => {

  isDragging = false;

}); document.querySelectorAll(".historyItem").forEach(item => {

  item.addEventListener("click", () => {

    if (window.innerWidth <= 768) {

      sidebar.classList.remove("active");
      overlay.classList.remove("active");

    }

  });

});