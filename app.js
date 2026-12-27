(function () {
  if (window.__NEXUS_INLINE_READY__) return;
  window.__NEXUS_INLINE_READY__ = true;

  const FALLBACK_AVATAR_SVG =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" rx="20" fill="#121218"/><circle cx="64" cy="50" r="22" fill="#ef4444"/><path d="M24 110c6-22 23-32 40-32s34 10 40 32" fill="#38bdf8"/></svg>'
    );

  function installImageFallbacks() {
    const applyFallback = (img) => {
      if (!img || img.dataset.nexusFallbackDone === "1") return;
      img.dataset.nexusFallbackDone = "1";
      img.src = FALLBACK_AVATAR_SVG;
    };

    document.querySelectorAll("img").forEach((img) => {
      img.addEventListener("error", () => applyFallback(img), { once: true });
      if (img.complete && img.naturalWidth === 0) applyFallback(img);
    });

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of m.addedNodes) {
          if (!node || node.nodeType !== 1) continue;
          if (node.tagName === "IMG") {
            node.addEventListener("error", () => applyFallback(node), { once: true });
          } else if (typeof node.querySelectorAll === "function") {
            node.querySelectorAll("img").forEach((img) => {
              img.addEventListener("error", () => applyFallback(img), { once: true });
            });
          }
        }
      }
    });

    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  installImageFallbacks();

  const promptBox = document.getElementById("prompt") || document.getElementById("msg-input");
  const chat = document.getElementById("chat");
  const hero = document.getElementById("hero") || document.getElementById("neon-stage");
  const statusText = document.getElementById("status");
  const mic = document.getElementById("mic") || document.getElementById("mic-btn");
  const settings = document.getElementById("settingsDialog");
  const sendBtn = document.getElementById("send") || document.getElementById("send-btn");
  const settingsBtn = document.getElementById("settingsBtn");
  const clearBtn = document.getElementById("clear-btn");
  const voiceSelect = document.getElementById("voiceSelect");
  const rateInput = document.getElementById("rate");
  const settingsCard = document.querySelector(".settings-card");

  const pickFemaleBtn = document.getElementById("pick-neon-female");
  const pickMaleBtn = document.getElementById("pick-neon-male");
  const neonCharName = document.getElementById("neon-char-name");
  const neonStateText = document.getElementById("neon-state-text");
  const neonAvatarWrap = document.getElementById("neon-avatar-wrap");

  const attachBar = document.getElementById("attach-bar");
  const photoInput = document.getElementById("photo-input");
  const pickPhotoBtn = document.getElementById("pick-photo-btn");
  const attachInfo = document.getElementById("attach-info");

  const psPanel = document.getElementById("ps-panel");
  const psPrompt = document.getElementById("ps-prompt");
  const psRunBtn = document.getElementById("ps-run-btn");
  const psCloseBtn = document.getElementById("ps-close-btn");

  const WORKER_URL = "https://soft-frog-f051nexus-proxy.gamega7417.workers.dev";
  const HISTORY_STORAGE_KEY = "nexus_chat_history_v13";
  const USER_NAME_STORAGE_KEY = "nexus_active_user_name_v1";
  const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
  const SPECIAL_SONG_URL = "https://youtu.be/LrTUMiyjqVA?si=fmSMA2m3s3kcR0WV";
  const SPECIAL_SONG_NOTE =
    "Bu şarkıyı söyleyen bana ismimi katmaya ilham olan adam ilerde çok güzel projelere imza atacak keyifle dinleyeceğine eminim.";
  const SONG_TRIGGER = /(şarkı|parça|müzik)\s*(çal|dinlet|söyle|aç|bul)|bana\s*(şarkı|parça|müzik)\s*(söyle|çal|dinlet)/i;
  const PHOTOSHOP_TRIGGER = /^(photoshop|fotoğraf\s*düzenle|fotograf\s*duzenle|görsel\s*düzenle|gorsel\s*duzenle|arka\s*plan\s*(sil|değiştir|degistir)|saç\s*rengi|sac\s*rengi|kıyafet\s*rengi|kiyafet\s*rengi|nesne\s*(kaldır|kaldir|sil|ekle))/i;
  const CHAT_COMMAND_TRIGGER = /^(sohbet\s*et|sesli\s*sohbet|konuşalım|sohbete\s*başla)$/i;
  const FEMALE_VOICE_CMD = /^(kadın\s*(sesi|karakter|ol)|kadın\s*sesiyle\s*konuş)$/i;
  const MALE_VOICE_CMD = /^(erkek\s*(sesi|karakter|ol)|erkek\s*sesiyle\s*konuş)$/i;

  let recognition = null;
  let listening = false;
  let selectedVoice = "female";
  let speechRate = 1;
  let voiceChatActive = false;
  let availableVoices = [];
  let chatHistory = loadHistory();
  let lastEditedImageDataUrl = null;
  let attachedImage = null;
  let knownUserName = loadUserName();
  let isBusy = false;

  function loadUserName() {
    try {
      return (localStorage.getItem(USER_NAME_STORAGE_KEY) || "").trim();
    } catch (_) {
      return "";
    }
  }

  function saveUserName(name) {
    knownUserName = String(name || "").trim();
    try {
      if (knownUserName) localStorage.setItem(USER_NAME_STORAGE_KEY, knownUserName);
      else localStorage.removeItem(USER_NAME_STORAGE_KEY);
    } catch (_) {}
  }

  function detectUserNameFromText(text) {
    const clean = String(text || "").trim();
    if (!clean) return "";
    if (/gamze\s*bulluk/i.test(clean)) return "Gamze Bulluk";

    const match = clean.match(
      /(?:ben\s+|adım\s+|ismim\s+|benim\s+adım\s+)([a-zçğıöşü]+(?:\s+[a-zçğıöşü]+)?)/i
    );
    if (match && match[1]) {
      const candidate = match[1].trim();
      if (!/kim|ne|nasıl|burada|hazır|kurucu|anne/i.test(candidate)) {
        return candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toLocaleUpperCase("tr-TR") + w.slice(1).toLocaleLowerCase("tr-TR"))
          .join(" ");
      }
    }
    return "";
  }

  function appendNameToReply(reply) {
    const text = String(reply || "").trim();
    if (!text) return text;
    if (!knownUserName) {
      return `${text} — Kiminle konuştuğumu da söylersen sevinirim.`;
    }
    const escaped = knownUserName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`\\b${escaped}\\b`, "i").test(text)) return text;
    return `${text} — ${knownUserName}`;
  }

  function refreshVoices() {
    if (!("speechSynthesis" in window)) return;
    availableVoices = window.speechSynthesis.getVoices() || [];
  }

  if ("speechSynthesis" in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }

  function applyCharacter(gender, speakConfirm = false) {
    selectedVoice = gender === "male" ? "male" : "female";
    document.body.dataset.nexusCharacter = selectedVoice;

    if (neonCharName) {
      neonCharName.textContent = selectedVoice === "male" ? "Neon Erkek #1" : "Neon Kadın #1";
    }
    if (voiceSelect) voiceSelect.value = selectedVoice;
    if (pickFemaleBtn) pickFemaleBtn.classList.toggle("active", selectedVoice === "female");
    if (pickMaleBtn) pickMaleBtn.classList.toggle("active", selectedVoice === "male");

    if (speakConfirm) {
      const base =
        selectedVoice === "male"
          ? "Erkek karakter ve erkek sesi aktif."
          : "Kadın karakter ve kadın sesi aktif.";
      const msg = appendNameToReply(base);
      addBubble(msg, "");
      say(msg);
    }
  }

  function setVoiceChatActive(active) {
    voiceChatActive = Boolean(active);
    document.body.dataset.nexusVoiceActive = voiceChatActive ? "true" : "false";
    if (voiceChatActive && hero) hero.style.display = "flex";
    if (neonStateText) {
      neonStateText.textContent = voiceChatActive ? "Sesli sohbet aktif" : "Sohbete hazır";
    }
  }

  function stopVoiceSession() {
    if (recognition && listening) {
      try { recognition.stop(); } catch (_) {}
    }
    listening = false;
    setVoiceChatActive(false);
    setSpeakingState(false);
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    setStatus("Hazır");
  }

  function setSpeakingState(active) {
    const on = Boolean(active);
    document.body.classList.toggle("is-speaking", on);
    if (neonAvatarWrap) neonAvatarWrap.classList.toggle("speaking", on);
    if (neonStateText) {
      neonStateText.textContent = on
        ? "Konuşuyor..."
        : voiceChatActive
        ? "Sesli sohbet aktif"
        : "Sohbete hazır";
    }
  }

  function setWorkingState(active) {
    isBusy = Boolean(active);
    document.body.classList.toggle("is-working", isBusy);
    if (sendBtn) sendBtn.disabled = isBusy;
    if (psRunBtn) psRunBtn.disabled = isBusy;
  }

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
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(chatHistory.slice(-20)));
    } catch (_) {}
  }

  function setStatus(msg) {
    if (statusText) statusText.textContent = msg;
  }

  function pickVoiceByGender(gender) {
    if (!availableVoices.length) refreshVoices();
    const trVoices = availableVoices.filter((v) => v && /tr/i.test(v.lang || ""));
    const pool = trVoices.length ? trVoices : availableVoices;
    if (!pool.length) return null;

    const femaleRegex = /(female|kadın|woman|gamze|didem|gizem|yelda|seda|deniz|zeynep|siri|google türkçe)/i;
    const maleRegex = /(male|erkek|man|ahmet|mehmet|tolga|cem|emre|burak)/i;

    if (gender === "male") {
      return (
        pool.find((v) => maleRegex.test(v.name || "")) ||
        pool.find((v) => !femaleRegex.test(v.name || "")) ||
        null
      );
    }
    return (
      pool.find((v) => femaleRegex.test(v.name || "")) ||
      pool.find((v) => !maleRegex.test(v.name || "")) ||
      null
    );
  }

  function say(text) {
    if (!("speechSynthesis" in window)) return;
    try {
      const gender = document.body.dataset.nexusCharacter === "male" ? "male" : "female";
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(String(text || "").slice(0, 500));
      utterance.lang = "tr-TR";
      utterance.rate = speechRate;
      utterance.pitch = gender === "male" ? 0.8 : 1.2;

      const chosen = pickVoiceByGender(gender);
      if (chosen) utterance.voice = chosen;

      utterance.onstart = () => setSpeakingState(true);
      utterance.onend = () => setSpeakingState(false);
      utterance.onerror = () => setSpeakingState(false);

      setTimeout(() => {
        try {
          if (window.speechSynthesis.paused) window.speechSynthesis.resume();
          window.speechSynthesis.speak(utterance);
        } catch (_) {
          setSpeakingState(false);
        }
      }, 30);
    } catch (_) {
      setSpeakingState(false);
    }
  }

  function scrollChatToBottom(smooth = true) {
    if (!chat) return;
    chat.scrollTo({
      top: chat.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  }

  function addBubble(text, who, smoothScroll = true) {
    if (!voiceChatActive && hero && hero.id === "hero") hero.style.display = "none";
    if (!chat) return;
    const div = document.createElement("div");
    div.className = who ? `bubble ${who}` : "bubble";
    div.textContent = text;
    chat.appendChild(div);
    scrollChatToBottom(smoothScroll);
  }

  function addSafetyActionsBubble(safetyMeta) {
    if (!chat || !safetyMeta || !safetyMeta.emergency) return;
    const div = document.createElement("div");
    div.className = "bubble";

    const info = document.createElement("div");
    info.textContent = "Acil destek yönlendirmesi (155 hattı 112 çatısında birleşmiştir):";
    div.appendChild(info);

    const bar = document.createElement("div");
    bar.className = "msg-history-bar";

    const call112 = document.createElement("a");
    call112.href = "tel:112";
    call112.textContent = "112 Acil Ara";
    call112.className = "nexus-link";
    bar.appendChild(call112);

    const kadesLink = document.createElement("a");
    kadesLink.href = "https://www.egm.gov.tr/kades";
    kadesLink.target = "_blank";
    kadesLink.rel = "noopener noreferrer";
    kadesLink.textContent = "KADES Bilgisi";
    kadesLink.className = "nexus-link";
    bar.appendChild(kadesLink);

    const alo183 = document.createElement("a");
    alo183.href = "tel:183";
    alo183.textContent = "ALO 183 / ŞÖNİM";
    alo183.className = "nexus-link";
    bar.appendChild(alo183);

    div.appendChild(bar);
    chat.appendChild(div);
    scrollChatToBottom(true);
  }

  function addEditedImageBubble(replyText, imageDataUrl, previousImageDataUrl) {
    if (!chat || !imageDataUrl) return;
    const div = document.createElement("div");
    div.className = "bubble";

    const textNode = document.createElement("div");
    textNode.textContent = appendNameToReply(replyText || "Görsel düzenleme tamamlandı.");
    div.appendChild(textNode);

    const img = document.createElement("img");
    img.src = imageDataUrl;
    img.alt = "Düzenlenmiş Görsel";
    img.className = "msg-thumb";
    div.appendChild(img);

    const bar = document.createElement("div");
    bar.className = "msg-history-bar";

    const dl = document.createElement("a");
    dl.href = imageDataUrl;
    dl.download = "nexus-duzenlenmis.png";
    dl.textContent = "Görseli İndir (PNG)";
    dl.className = "nexus-link";
    bar.appendChild(dl);

    if (previousImageDataUrl) {
      let showingPrev = false;
      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "ghost";
      toggleBtn.textContent = "Önceki Halini Gör";
      toggleBtn.addEventListener("click", () => {
        showingPrev = !showingPrev;
        img.src = showingPrev ? previousImageDataUrl : imageDataUrl;
        toggleBtn.textContent = showingPrev ? "Düzenlenmiş Hali" : "Önceki Halini Gör";
      });
      bar.appendChild(toggleBtn);
    }

    div.appendChild(bar);
    chat.appendChild(div);
    scrollChatToBottom(true);
  }

  function addSongBubble() {
    if (!voiceChatActive && hero && hero.id === "hero") hero.style.display = "none";
    if (!chat) return;
    const div = document.createElement("div");
    div.className = "bubble";

    const textNode = document.createElement("div");
    textNode.textContent = appendNameToReply(SPECIAL_SONG_NOTE);
    div.appendChild(textNode);

    const link = document.createElement("a");
    link.href = SPECIAL_SONG_URL;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "Şarkıyı YouTube'da Aç";
    link.style.display = "inline-block";
    link.style.marginTop = "8px";
    link.style.fontWeight = "700";
    div.appendChild(link);

    chat.appendChild(div);
    scrollChatToBottom(true);
    say(textNode.textContent);
  }

  function restoreHistoryBubbles() {
    if (!Array.isArray(chatHistory) || !chatHistory.length) return;
    chatHistory.forEach((item) => {
      const text = Array.isArray(item.parts)
        ? item.parts.map((p) => p.text || "").join("").trim()
        : "";
      if (!text) return;
      addBubble(text, item.role === "user" ? "user" : "", false);
    });
    scrollChatToBottom(false);
  }

  async function sendPhotoshopEdit(instructionText, imageBase64, mimeType = "image/png", preset = "") {
    let base64 = imageBase64;
    let mime = mimeType;
    let prevDataUrl = null;

    if (!base64 && lastEditedImageDataUrl) {
      const idx = lastEditedImageDataUrl.indexOf("base64,");
      if (idx !== -1) {
        const match = lastEditedImageDataUrl.slice(0, idx).match(/data:([^;]+)/i);
        mime = match ? match[1] : "image/png";
        base64 = lastEditedImageDataUrl.slice(idx + 7);
        prevDataUrl = lastEditedImageDataUrl;
      }
    }

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 45000) : null;

    try {
      const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller ? controller.signal : undefined,
        body: JSON.stringify({
          action: "photoshop-edit",
          instruction: String(instructionText || "").trim(),
          preset,
          imageBase64: base64,
          mimeType: mime,
        }),
      });

      const rawText = await response.text();
      let data = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch (_) { data = null; }

      if (!response.ok || !data || data.ok === false || !data.imageDataUrl) {
        const errMsg =
          (data && data.error) ||
          "Model görsel çıktısı üretmedi veya işlem tamamlanamadı.";
        throw new Error(String(errMsg).slice(0, 260));
      }

      lastEditedImageDataUrl = data.imageDataUrl;
      addEditedImageBubble(data.reply, data.imageDataUrl, prevDataUrl);
      return data;
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error("Görsel düzenleme zaman aşımına uğradı.");
      }
      throw err;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async function askNexus(userMessage) {
    if (typeof fetch !== "function") {
      throw new Error("Tarayıcı fetch desteğini engelliyor.");
    }

    const requestHistory = chatHistory.slice(-8);
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 30000) : null;
    const isFounderMother = /gamze\s*bulluk/i.test(knownUserName);

    try {
      const payload = {
        query: userMessage,
        prompt: userMessage,
        message: userMessage,
        knownUserName,
        userRole: isFounderMother ? "founder_mother" : "guest",
        character: document.body.dataset.nexusCharacter || selectedVoice,
        voiceActive: document.body.dataset.nexusVoiceActive === "true",
        history: [...requestHistory, { role: "user", parts: [{ text: userMessage }] }],
      };

      if (attachedImage && attachedImage.base64) {
        payload.imageBase64 = attachedImage.base64;
        payload.mimeType = attachedImage.mimeType || "image/png";
      }

      const response = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller ? controller.signal : undefined,
        body: JSON.stringify(payload),
      });

      const rawText = await response.text();
      let data = null;
      try { data = rawText ? JSON.parse(rawText) : null; } catch (_) { data = null; }

      if (!response.ok || (data && data.ok === false)) {
        const retrySec = Number(data?.retryAfterSec || 0);
        const baseErr =
          data?.error?.message ||
          data?.error ||
          rawText ||
          `API hatası (${response.status})`;
        const suffix = retrySec > 0 && !/sn/i.test(String(baseErr)) ? ` (~${retrySec} sn)` : "";
        const err = new Error(String(baseErr + suffix).slice(0, 240));
        err.retryAfterSec = retrySec;
        err.status = response.status;
        throw err;
      }

      let reply = "";
      if (data) {
        if (typeof data.reply === "string") reply = data.reply;
        else if (typeof data.response === "string") reply = data.response;
        else if (typeof data.text === "string") reply = data.text;
        else if (Array.isArray(data.candidates?.[0]?.content?.parts)) {
          reply = data.candidates[0].content.parts.map((p) => p.text || "").join("");
        }
      }

      reply = reply.trim();
      if (!reply && !data?.imageDataUrl) {
        throw new Error("Worker'dan boş yanıt döndü.");
      }

      chatHistory.push(
        { role: "user", parts: [{ text: userMessage }] },
        { role: "model", parts: [{ text: reply || "Görsel hazırlandı." }] }
      );
      chatHistory = chatHistory.slice(-20);
      saveHistory();

      return {
        reply: reply || "Görsel hazırlandı.",
        imageDataUrl: data?.imageDataUrl || "",
        safetyMeta: data?.safetyMeta || null,
      };
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error("İstek zaman aşımına uğradı.");
      }
      throw err;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async function respond(text) {
    const detected = detectUserNameFromText(text);
    if (detected) saveUserName(detected);

    if (FEMALE_VOICE_CMD.test(text)) {
      setStatus("Hazır");
      applyCharacter("female", true);
      return;
    }
    if (MALE_VOICE_CMD.test(text)) {
      setStatus("Hazır");
      applyCharacter("male", true);
      return;
    }
    if (CHAT_COMMAND_TRIGGER.test(text)) {
      setVoiceChatActive(true);
      const introBase =
        selectedVoice === "female"
          ? "Kadın karakter ile sesli sohbet açıldı, seni dinliyorum."
          : "Erkek karakter ile sesli sohbet açıldı, seni dinliyorum.";
      const intro = appendNameToReply(introBase);
      setStatus("Sesli sohbet aktif");
      addBubble(intro, "");
      say(intro);
      return;
    }
    if (SONG_TRIGGER.test(text)) {
      setStatus("Hazır");
      addSongBubble();
      return;
    }
    if (PHOTOSHOP_TRIGGER.test(text)) {
      if (attachBar) attachBar.classList.add("active");
      if (psPanel) psPanel.classList.add("active");
      if (psPrompt) {
        psPrompt.value = text;
        psPrompt.focus();
      }
      setStatus("AI Photoshop hazır");
      addBubble(
        appendNameToReply("AI Photoshop paneli açıldı; düzenleyeceğin fotoğrafı yükleyip komutu onaylayabilirsin."),
        ""
      );
      return;
    }

    setStatus("NEXUS düşünüyor…");
    setWorkingState(true);
    try {
      const result = await askNexus(text);
      const finalReply = appendNameToReply(result.reply);
      setStatus("Hazır");
      if (result.imageDataUrl) {
        const prev = lastEditedImageDataUrl;
        lastEditedImageDataUrl = result.imageDataUrl;
        addEditedImageBubble(finalReply, result.imageDataUrl, prev);
      } else {
        addBubble(finalReply, "");
      }
      if (result.safetyMeta && result.safetyMeta.emergency) {
        addSafetyActionsBubble(result.safetyMeta);
      }
      say(finalReply);
    } catch (err) {
      setStatus(err?.status === 429 ? "Kota doldu (429)" : "Bağlantı hatası");
      addBubble("Hata: " + err.message, "");
    } finally {
      setWorkingState(false);
    }
  }

  function send(text = promptBox ? promptBox.value : "") {
    const clean = String(text || "").trim();
    if (!clean || isBusy) return;
    addBubble(clean, "user");
    if (promptBox) {
      promptBox.value = "";
      promptBox.style.height = "auto";
    }
    respond(clean);
  }

  if (sendBtn) sendBtn.onclick = () => send();
  if (promptBox) {
    promptBox.addEventListener("keydown", (e) => {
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

  if (clearBtn) {
    clearBtn.onclick = () => {
      chatHistory = [];
      lastEditedImageDataUrl = null;
      attachedImage = null;
      if (photoInput) photoInput.value = "";
      if (attachInfo) attachInfo.textContent = "";
      saveHistory();
      if (chat) chat.innerHTML = "";
      setStatus("Temizlendi");
    };
  }

  if (pickPhotoBtn && photoInput) {
    pickPhotoBtn.onclick = () => photoInput.click();
    photoInput.onchange = () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (file.size > MAX_PHOTO_BYTES) {
        setStatus("Görsel çok büyük (maks. 8 MB)");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || "");
        const idx = result.indexOf("base64,");
        if (idx === -1) return;
        attachedImage = {
          mimeType: file.type || "image/png",
          base64: result.slice(idx + 7),
        };
        if (attachInfo) attachInfo.textContent = file.name;
      };
      reader.readAsDataURL(file);
    };
  }

  if (psCloseBtn && psPanel) {
    psCloseBtn.onclick = () => psPanel.classList.remove("active");
  }

  if (psRunBtn) {
    psRunBtn.onclick = async () => {
      const inst = psPrompt ? psPrompt.value.trim() : "";
      if (!inst || isBusy) return;
      setStatus("Görsel düzenleniyor…");
      setWorkingState(true);
      try {
        await sendPhotoshopEdit(
          inst,
          attachedImage ? attachedImage.base64 : "",
          attachedImage ? attachedImage.mimeType : "image/png"
        );
        setStatus("Hazır");
      } catch (err) {
        setStatus("Düzenleme hatası");
        addBubble("Hata: " + err.message, "");
      } finally {
        setWorkingState(false);
      }
    };
  }

  function setupRecognition() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setStatus("Ses tanıma bu tarayıcıda desteklenmiyor.");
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
      if (statusText && statusText.textContent === "NEXUS seni dinliyor…") setStatus("Dinleme sona erdi.");
    };
    r.onerror = (e) => {
      listening = false;
      if (mic) mic.classList.remove("listening");
      setStatus("Ses tanıma hatası: " + e.error);
    };
    r.onresult = (e) => {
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
      try { recognition.start(); } catch (_) { setStatus("Mikrofon başlatılamadı."); }
    };
  }

  if (pickFemaleBtn) pickFemaleBtn.addEventListener("click", () => applyCharacter("female", false));
  if (pickMaleBtn) pickMaleBtn.addEventListener("click", () => applyCharacter("male", false));
  if (settingsBtn && settings && typeof settings.showModal === "function") settingsBtn.onclick = () => settings.showModal();
  if (voiceSelect) voiceSelect.onchange = (e) => applyCharacter(e.target.value, false);
  if (rateInput) rateInput.oninput = (e) => { speechRate = Number(e.target.value); };
  if (settingsCard) {
    settingsCard.addEventListener("submit", () => {
      if (voiceSelect) applyCharacter(voiceSelect.value, false);
      if (rateInput) speechRate = Number(rateInput.value);
      setStatus("Ses ayarların kaydedildi.");
    });
  }

  document.querySelectorAll(".tool").forEach((b) => {
    b.onclick = () => {
      if (b.dataset.mode === "voice") {
        if (mic) mic.click();
      } else if (b.dataset.mode === "photo") {
        if (attachBar) attachBar.classList.toggle("active");
        if (psPanel) psPanel.classList.toggle("active");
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

  window.NEXUS_VOICE = { stop: stopVoiceSession, applyCharacter, setVoiceChatActive };

  applyCharacter(document.body.dataset.nexusCharacter || "female", false);
  setVoiceChatActive(false);
  restoreHistoryBubbles();
})();
