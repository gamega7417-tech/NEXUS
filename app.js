const promptBox = document.getElementById("prompt");
const chat = document.getElementById("chat");
const hero = document.getElementById("hero");
const statusText = document.getElementById("status");
const mic = document.getElementById("mic");
const settings = document.getElementById("settingsDialog");
const sendBtn = document.getElementById("send");
const settingsBtn = document.getElementById("settingsBtn");
const voiceSelect = document.getElementById("voiceSelect");
const rateInput = document.getElementById("rate");
const settingsCard = document.querySelector(".settings-card");

const WORKER_URL = "https://soft-frog-f051nexus-proxy.gamega7417.workers.dev";
const HISTORY_STORAGE_KEY = "nexus_chat_history_v1";

let recognition = null;
let listening = false;
let selectedVoice = "female";
let speechRate = 1;
let history = loadHistory();

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-20) : [];
  } catch (_) {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(-20)));
  } catch (_) {}
}

function setStatus(msg) {
  if (statusText) statusText.textContent = msg;
}

function say(text) {
  if (!("speechSynthesis" in window)) {
    setStatus("Bu tarayıcı sesli okumayı desteklemiyor.");
    return;
  }
  try {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text || "").slice(0, 500));
    utterance.lang = "tr-TR";
    utterance.rate = speechRate;
    const voices = speechSynthesis.getVoices().filter(v => v.lang && v.lang.toLowerCase().startsWith("tr"));
    if (voices.length) {
      const preferred = voices.find(v =>
        selectedVoice === "female"
          ? /female|kadın|woman|gamze|didem|gizem/i.test(v.name)
          : /male|erkek|man|ahmet|mehmet/i.test(v.name)
      );
      utterance.voice =
        preferred || voices[selectedVoice === "female" ? 0 : Math.min(1, voices.length - 1)];
    }
    speechSynthesis.speak(utterance);
  } catch (_) {}
}

function addBubble(text, who) {
  if (hero) hero.style.display = "none";
  if (!chat) return;
  const div = document.createElement("div");
  div.className = who ? `bubble ${who}` : "bubble";
  div.textContent = text;
  chat.appendChild(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
}

async function askNexus(userMessage) {
  if (typeof fetch !== "function") {
    throw new Error("Tarayıcı fetch desteğini engelliyor.");
  }

  history.push({
    role: "user",
    parts: [{ text: userMessage }]
  });
  history = history.slice(-20);

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 25000) : null;

  try {
    const response = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller ? controller.signal : undefined,
      body: JSON.stringify({
        prompt: userMessage,
        message: userMessage,
        systemInstruction: {
          parts: [
            {
              text: "Sen NEXUS adlı, Türkçe konuşan, net ve yardımcı bir yapay zekâ asistanısın. Güncel hava durumu ve canlı bilgilerde arama aracını kullan. Seni kim geliştirdi, kim yaptı veya yaratıcın kim diye sorulduğunda şu bilgiyi ver: Beni Gamze Bulluk geliştirdi; 23 Mart 1999 doğumlu, Adanalı, ağız ve diş sağlığı dental asistan ve yazılımcıdır. LinkedIn hesabı: https://tr.linkedin.com/in/gamze-bolluk-1a48a6379"
            }
          ]
        },
        contents: history.slice(-20),
        tools: [{ google_search: {} }]
      })
    });

    if (timeoutId) clearTimeout(timeoutId);

    const rawText = await response.text();
    let data = null;
    try {
      data = rawText ? JSON.parse(rawText) : null;
    } catch (_) {
      data = null;
    }

    if (!response.ok) {
      history.pop();
      const errMsg =
        data?.error?.message ||
        data?.error ||
        rawText ||
        `API hatası (${response.status})`;
      throw new Error(String(errMsg).slice(0, 240));
    }

    let reply = "";
    if (data) {
      if (typeof data.reply === "string") {
        reply = data.reply;
      } else if (typeof data.response === "string") {
        reply = data.response;
      } else if (typeof data.text === "string") {
        reply = data.text;
      } else if (Array.isArray(data.candidates?.[0]?.content?.parts)) {
        reply = data.candidates[0].content.parts.map(p => p.text || "").join("");
      }
    }

    reply = reply.trim();
    if (!reply) {
      history.pop();
      throw new Error("Worker'dan boş yanıt döndü.");
    }

    history.push({
      role: "model",
      parts: [{ text: reply }]
    });
    history = history.slice(-20);
    saveHistory();

    return reply;
  } catch (err) {
    if (timeoutId) clearTimeout(timeoutId);
    if (err?.name === "AbortError") {
      history.pop();
      throw new Error("İstek zaman aşımına uğradı.");
    }
    throw err;
  }
}

async function respond(text) {
  setStatus("NEXUS düşünüyor…");
  try {
    const answer = await askNexus(text);
    setStatus("Hazır");
    addBubble(answer, "");
    say(answer);
  } catch (err) {
    setStatus("Bağlantı hatası");
    addBubble("Hata: " + err.message, "");
  }
}

function send(text = promptBox ? promptBox.value : "") {
  const clean = String(text || "").trim();
  if (!clean) return;
  addBubble(clean, "user");
  if (promptBox) {
    promptBox.value = "";
    promptBox.style.height = "auto";
  }
  respond(clean);
}

if (sendBtn) sendBtn.onclick = () => send();

if (promptBox) {
  promptBox.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });
  promptBox.addEventListener("input", () => {
    promptBox.style.height = "auto";
    promptBox.style.height = Math.min(promptBox.scrollHeight, 120) + "px";
  });
}

function setupRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    setStatus("Ses tanıma bu tarayıcıda desteklenmiyor. Chrome veya Edge deneyebilirsin.");
    return null;
  }
  const r = new SR();
  r.lang = "tr-TR";
  r.interimResults = false;
  r.continuous = false;
  r.onstart = () => {
    listening = true;
    if (mic) mic.classList.add("listening");
    setStatus("NEXUS seni dinliyor…");
  };
  r.onend = () => {
    listening = false;
    if (mic) mic.classList.remove("listening");
    if (statusText && statusText.textContent === "NEXUS seni dinliyor…") {
      setStatus("Dinleme sona erdi.");
    }
  };
  r.onerror = e => {
    listening = false;
    if (mic) mic.classList.remove("listening");
    if (e.error === "not-allowed") {
      setStatus("Mikrofon izni verilmedi. Tarayıcı ve sistem izinlerini kontrol et.");
    } else if (e.error === "network") {
      setStatus("Ses tanıma servisine bağlanılamadı.");
    } else if (e.error === "no-speech") {
      setStatus("Ses algılanmadı. Tekrar dene.");
    } else {
      setStatus("Ses tanıma hatası: " + e.error);
    }
  };
  r.onresult = e => {
    const heard = e.results[0][0].transcript;
    if (promptBox) promptBox.value = heard;
    send(heard);
  };
  return r;
}

if (mic) {
  mic.onclick = () => {
    if (!recognition) recognition = setupRecognition();
    if (!recognition) return;
    if (listening) {
      recognition.stop();
      return;
    }
    try {
      recognition.start();
    } catch (_) {
      setStatus("Mikrofon başlatılamadı. Tekrar dene.");
    }
  };
}

if (settingsBtn && settings && typeof settings.showModal === "function") {
  settingsBtn.onclick = () => settings.showModal();
}
if (voiceSelect) {
  voiceSelect.onchange = e => {
    selectedVoice = e.target.value;
  };
}
if (rateInput) {
  rateInput.oninput = e => {
    speechRate = Number(e.target.value);
  };
}
if (settingsCard) {
  settingsCard.addEventListener("submit", () => {
    if (voiceSelect) selectedVoice = voiceSelect.value;
    if (rateInput) speechRate = Number(rateInput.value);
    setStatus("Ses ayarların kaydedildi.");
  });
}

document.querySelectorAll(".tool").forEach(b => {
  b.onclick = () => {
    if (b.dataset.mode === "voice") {
      if (mic) mic.click();
    } else if (b.dataset.mode === "search") {
      if (promptBox) {
        promptBox.value = "İnternette araştır: ";
        promptBox.focus();
      }
    } else if (promptBox) {
      promptBox.focus();
    }
  };
});

if (!window.isSecureContext && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
  setStatus("Mikrofon için güvenli bağlantı (HTTPS veya localhost) gerekir.");
}
