const promptBox = document.getElementById("prompt");
const chat = document.getElementById("chat");
const hero = document.getElementById("hero");
const statusText = document.getElementById("status");
const mic = document.getElementById("mic");
const settings = document.getElementById("settingsDialog");
let recognition = null, listening = false, selectedVoice = "female", speechRate = 1;

function say(text) {
  if (!("speechSynthesis" in window)) {
    statusText.textContent = "Bu tarayıcı sesli okumayı desteklemiyor.";
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "tr-TR";
  utterance.rate = speechRate;
  const voices = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith("tr"));
  if (voices.length) {
    const preferred = voices.find(v => selectedVoice === "female"
      ? /female|kadın|woman|gamze|didem|gizem/i.test(v.name)
      : /male|erkek|man|ahmet|mehmet/i.test(v.name));
    utterance.voice = preferred || voices[selectedVoice === "female" ? 0 : Math.min(1, voices.length - 1)];
  }
  speechSynthesis.speak(utterance);
}

function addBubble(text, who) {
  if (hero) hero.style.display = "none";
  const div = document.createElement("div");
  div.className = "bubble " + who;
  div.textContent = text;
  chat.appendChild(div);
  div.scrollIntoView({ behavior: "smooth", block: "end" });
}

const API_KEY = "";
const MODEL = "gemini-2.5-flash";
const history = [];

async function askNexus(userMessage) {
  history.push({
    role: "user",
    parts: [{ text: userMessage }]
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(API_KEY)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: "Sen NEXUS adlı, Türkçe konuşan, net ve yardımcı bir yapay zekâ asistanısın." }]
      },
      contents: history
    })
  });

  const data = await response.json();
  if (!response.ok) {
    history.pop();
    throw new Error(data.error?.message || `API hatası (${response.status})`);
  }

  const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "Yanıt alınamadı.";
  history.push({
    role: "model",
    parts: [{ text: reply }]
  });
  return reply;
}

async function respond(text) {
  statusText.textContent = "NEXUS düşünüyor…";
  try {
    const answer = await askNexus(text);
    statusText.textContent = "Hazır";
    addBubble(answer, "");
    say(answer);
  } catch (err) {
    statusText.textContent = "Bağlantı hatası";
    addBubble("Hata: " + err.message, "");
  }
}

function send(text = promptBox.value) {
  text = text.trim();
  if (!text) return;
  addBubble(text, "user");
  promptBox.value = "";
  promptBox.style.height = "auto";
  respond(text);
}

document.getElementById("send").onclick = () => send();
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

function setupRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    statusText.textContent = "Ses tanıma bu tarayıcıda desteklenmiyor. Chrome veya Edge deneyebilirsin.";
    return null;
  }
  const r = new SR();
  r.lang = "tr-TR";
  r.interimResults = false;
  r.continuous = false;
  r.onstart = () => {
    listening = true;
    mic.classList.add("listening");
    statusText.textContent = "NEXUS seni dinliyor…";
  };
  r.onend = () => {
    listening = false;
    mic.classList.remove("listening");
    if (statusText.textContent === "NEXUS seni dinliyor…") {
      statusText.textContent = "Dinleme sona erdi.";
    }
  };
  r.onerror = e => {
    listening = false;
    mic.classList.remove("listening");
    if (e.error === "not-allowed") {
      statusText.textContent = "Mikrofon izni verilmedi. Tarayıcı ve Windows izinlerini kontrol et.";
    } else if (e.error === "network") {
      statusText.textContent = "Ses tanıma servisine bağlanılamadı.";
    } else if (e.error === "no-speech") {
      statusText.textContent = "Ses algılanmadı. Tekrar dene.";
    } else {
      statusText.textContent = "Ses tanıma hatası: " + e.error;
    }
  };
  r.onresult = e => {
    const heard = e.results[0][0].transcript;
    promptBox.value = heard;
    send(heard);
  };
  return r;
}

mic.onclick = () => {
  if (!recognition) recognition = setupRecognition();
  if (!recognition) return;
  if (listening) {
    recognition.stop();
    return;
  }
  try {
    recognition.start();
  } catch (e) {
    statusText.textContent = "Mikrofon başlatılamadı. Tekrar dene.";
  }
};

document.getElementById("settingsBtn").onclick = () => settings.showModal();
document.getElementById("voiceSelect").onchange = e => selectedVoice = e.target.value;
document.getElementById("rate").oninput = e => speechRate = Number(e.target.value);
document.querySelector(".settings-card").addEventListener("submit", () => {
  selectedVoice = document.getElementById("voiceSelect").value;
  speechRate = Number(document.getElementById("rate").value);
  statusText.textContent = "Ses ayarların kaydedildi.";
});
document.querySelectorAll(".tool").forEach(b => b.onclick = () => {
  if (b.dataset.mode === "voice") mic.click();
  else if (b.dataset.mode === "search") {
    promptBox.value = "İnternette araştır: ";
    promptBox.focus();
  } else promptBox.focus();
});

if (!window.isSecureContext && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
  statusText.textContent = "Mikrofon için güvenli bağlantı (HTTPS veya localhost) gerekir.";
}
```[cite: 10]

<Steps>
  <Step subtitle="1. Adım" title="GitHub'da app.js dosyasını oluştur">
    `gamega7417-tech/NEXUS` deposunda **Code** sekmesine gir, **Add file > Create new file** seçeneğine tıkla, dosya adına `app.js` yaz, yukarıdaki kodu yapıştır ve **Commit changes** butonuna bas.
    *Verification:* Secret scanning engeli çıkmadan `app.js` depo ana dizininde görünür.
  </Step>
  <Step subtitle="2. Adım" title="Yeni API anahtarını app.js içine ekle">
    Depodaki `app.js` dosyasına tıklayıp sağ üstteki kalem (**Edit this file**) simgesine bas; `const API_KEY = "";` satırının tırnakları arasına yeni anahtarını yaz ve **Commit changes** de.
    *Verification:* Dosya kaydedilir ve `[https://gamega7417-tech.github.io/NEXUS/](https://gamega7417-tech.github.io/NEXUS/)` adresinde mesaj gönderdiğinde hata yerine yanıt gelir.
  </Step>
</Steps>
