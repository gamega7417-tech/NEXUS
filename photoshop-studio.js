/* NEXUS PHOTOSHOP — TEK BİRLEŞİK DOSYA (Ayar/Model/API/Menü Dokunmaz) */
(function (global) {
  "use strict";

  // 1) Engine (NEXUS_PHOTOSHOP_PRO)
/* NEXUS Photoshop - Güncel, Bağımsız, Tek Dosya (Ayar/Model/API/Menü Dokunmaz) */
(function (global) {
  "use strict";

  var STATE = {
    sourceCanvas: null,
    workCanvas: null,
    maskCanvas: null,
    maskDirty: false,
    tool: "brush", // brush | eraser | move
    brushSize: 28,
    brushSoftness: 0.65,
    brushOpacity: 0.85,
    brushColor: "#ff3b5c",
    zoom: 1,
    panX: 0,
    panY: 0,
    history: [],
    historyIndex: -1,
    params: {
      brightness: 0,
      contrast: 0,
      saturation: 0,
      temperature: 0,
      exposure: 0,
      clarity: 0,
      vignette: 0,
      sharpen: 0,
      rotate: 0,
      flipX: false,
      flipY: false
    }
  };

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function loadImageFromSource(src) {
    return new Promise(function (resolve, reject) {
      if (src instanceof HTMLCanvasElement || src instanceof HTMLImageElement) {
        resolve(src);
        return;
      }
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Görsel yüklenemedi.")); };
      img.src = src;
    });
  }

  function pushHistory() {
    if (!STATE.workCanvas) return;
    var snap = makeCanvas(STATE.workCanvas.width, STATE.workCanvas.height);
    snap.getContext("2d").drawImage(STATE.workCanvas, 0, 0);

    var maskSnap = null;
    if (STATE.maskCanvas) {
      maskSnap = makeCanvas(STATE.maskCanvas.width, STATE.maskCanvas.height);
      maskSnap.getContext("2d").drawImage(STATE.maskCanvas, 0, 0);
    }

    STATE.history = STATE.history.slice(0, STATE.historyIndex + 1);
    STATE.history.push({ work: snap, mask: maskSnap, maskDirty: STATE.maskDirty });
    if (STATE.history.length > 25) {
      STATE.history.shift();
    } else {
      STATE.historyIndex++;
    }
  }

  function restoreHistory(dir) {
    var nextIdx = STATE.historyIndex + dir;
    if (nextIdx < 0 || nextIdx >= STATE.history.length) return false;
    STATE.historyIndex = nextIdx;
    var item = STATE.history[nextIdx];
    STATE.workCanvas = makeCanvas(item.work.width, item.work.height);
    STATE.workCanvas.getContext("2d").drawImage(item.work, 0, 0);

    if (item.mask) {
      STATE.maskCanvas = makeCanvas(item.mask.width, item.mask.height);
      STATE.maskCanvas.getContext("2d").drawImage(item.mask, 0, 0);
    }
    STATE.maskDirty = Boolean(item.maskDirty);
    return true;
  }

  function setImage(src, maxSide) {
    var limit = Number(maxSide) || 2048;
    return loadImageFromSource(src).then(function (img) {
      var w = img.naturalWidth || img.width || 1;
      var h = img.naturalHeight || img.height || 1;
      var scale = Math.min(1, limit / Math.max(w, h));
      var tw = Math.max(1, Math.round(w * scale));
      var th = Math.max(1, Math.round(h * scale));

      STATE.sourceCanvas = makeCanvas(tw, th);
      var sctx = STATE.sourceCanvas.getContext("2d");
      sctx.imageSmoothingEnabled = true;
      sctx.imageSmoothingQuality = "high";
      sctx.drawImage(img, 0, 0, tw, th);

      STATE.workCanvas = makeCanvas(tw, th);
      STATE.workCanvas.getContext("2d").drawImage(STATE.sourceCanvas, 0, 0);

      STATE.maskCanvas = makeCanvas(tw, th);
      STATE.maskDirty = false;
      STATE.history = [];
      STATE.historyIndex = -1;
      pushHistory();
      return { width: tw, height: th };
    });
  }

  function applyPixelAdjustments(canvas, params) {
    var ctx = canvas.getContext("2d");
    var w = canvas.width;
    var h = canvas.height;
    var imgData = ctx.getImageData(0, 0, w, h);
    var d = imgData.data;

    var br = (Number(params.brightness) || 0) * 2.55;
    var exp = Math.pow(2, (Number(params.exposure) || 0) / 50);
    var ct = Number(params.contrast) || 0;
    var cf = (259 * (ct + 255)) / (255 * (259 - ct));
    var sat = 1 + (Number(params.saturation) || 0) / 100;
    var temp = Number(params.temperature) || 0;

    for (var i = 0; i < d.length; i += 4) {
      var r = d[i] * exp + br;
      var g = d[i + 1] * exp + br;
      var b = d[i + 2] * exp + br;

      // Sıcaklık (warm/cool)
      r += temp * 0.85;
      b -= temp * 0.85;

      // Kontrast
      r = cf * (r - 128) + 128;
      g = cf * (g - 128) + 128;
      b = cf * (b - 128) + 128;

      // Doygunluk
      var gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * sat;
      g = gray + (g - gray) * sat;
      b = gray + (b - gray) * sat;

      d[i] = clamp(r, 0, 255);
      d[i + 1] = clamp(g, 0, 255);
      d[i + 2] = clamp(b, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);

    // Clarity (yerel kontrast hissi)
    var clarity = Number(params.clarity) || 0;
    if (clarity !== 0) {
      var blur = makeCanvas(w, h);
      var bctx = blur.getContext("2d");
      bctx.filter = "blur(6px)";
      bctx.drawImage(canvas, 0, 0);

      var baseData = ctx.getImageData(0, 0, w, h);
      var blurData = bctx.getImageData(0, 0, w, h);
      var bd = baseData.data;
      var ld = blurData.data;
      var amt = clarity / 100;
      for (var j = 0; j < bd.length; j += 4) {
        bd[j] = clamp(bd[j] + (bd[j] - ld[j]) * amt, 0, 255);
        bd[j + 1] = clamp(bd[j + 1] + (bd[j + 1] - ld[j + 1]) * amt, 0, 255);
        bd[j + 2] = clamp(bd[j + 2] + (bd[j + 2] - ld[j + 2]) * amt, 0, 255);
      }
      ctx.putImageData(baseData, 0, 0);
    }

    // Vignette
    var vig = Number(params.vignette) || 0;
    if (vig > 0) {
      var cx = w / 2;
      var cy = h / 2;
      var rOuter = Math.hypot(cx, cy);
      var grad = ctx.createRadialGradient(cx, cy, rOuter * 0.35, cx, cy, rOuter);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0," + clamp(vig / 120, 0, 0.85).toFixed(3) + ")");
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function renderComposite(includeMaskOverlay) {
    if (!STATE.sourceCanvas) return null;
    var src = STATE.sourceCanvas;
    var rot = ((Number(STATE.params.rotate) || 0) % 360 + 360) % 360;
    var swap = rot === 90 || rot === 270;
    var outW = swap ? src.height : src.width;
    var outH = swap ? src.width : src.height;

    var base = makeCanvas(outW, outH);
    var bctx = base.getContext("2d");
    bctx.save();
    bctx.translate(outW / 2, outH / 2);
    bctx.rotate((rot * Math.PI) / 180);
    bctx.scale(STATE.params.flipX ? -1 : 1, STATE.params.flipY ? -1 : 1);
    bctx.drawImage(STATE.workCanvas || src, -src.width / 2, -src.height / 2);
    bctx.restore();

    applyPixelAdjustments(base, STATE.params);

    if (includeMaskOverlay && STATE.maskDirty && STATE.maskCanvas) {
      var maskRot = makeCanvas(outW, outH);
      var mctx = maskRot.getContext("2d");
      mctx.save();
      mctx.translate(outW / 2, outH / 2);
      mctx.rotate((rot * Math.PI) / 180);
      mctx.scale(STATE.params.flipX ? -1 : 1, STATE.params.flipY ? -1 : 1);
      mctx.drawImage(STATE.maskCanvas, -src.width / 2, -src.height / 2);
      mctx.restore();

      bctx.save();
      bctx.globalAlpha = 0.35;
      bctx.drawImage(maskRot, 0, 0);
      bctx.restore();
    }

    return base;
  }

  function paintMask(x, y, isErase) {
    if (!STATE.maskCanvas) return;
    var mctx = STATE.maskCanvas.getContext("2d");
    var r = Math.max(1, STATE.brushSize / 2);
    mctx.save();
    mctx.globalCompositeOperation = isErase ? "destination-out" : "source-over";
    mctx.globalAlpha = STATE.brushOpacity;
    var grad = mctx.createRadialGradient(x, y, r * (1 - STATE.brushSoftness), x, y, r);
    grad.addColorStop(0, STATE.brushColor);
    grad.addColorStop(1, "rgba(255,59,92,0)");
    mctx.fillStyle = grad;
    mctx.beginPath();
    mctx.arc(x, y, r, 0, Math.PI * 2);
    mctx.fill();
    mctx.restore();
    STATE.maskDirty = true;
  }

  function healSpot(x, y, radius) {
    if (!STATE.workCanvas) return;
    var ctx = STATE.workCanvas.getContext("2d");
    var r = Math.max(4, radius || STATE.brushSize / 2);
    var sampleX = clamp(x + r * 2.2, r, STATE.workCanvas.width - r);
    var sampleY = clamp(y, r, STATE.workCanvas.height - r);

    var patch = makeCanvas(r * 2, r * 2);
    patch.getContext("2d").drawImage(STATE.workCanvas, sampleX - r, sampleY - r, r * 2, r * 2, 0, 0, r * 2, r * 2);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(patch, x - r, y - r);
    ctx.restore();
    pushHistory();
  }

  function exportDataUrl(mimeType, quality, maxSide) {
    var canvas = renderComposite(false);
    if (!canvas) return "";
    if (maxSide && Math.max(canvas.width, canvas.height) > maxSide) {
      var s = maxSide / Math.max(canvas.width, canvas.height);
      var resized = makeCanvas(canvas.width * s, canvas.height * s);
      var rctx = resized.getContext("2d");
      rctx.imageSmoothingEnabled = true;
      rctx.imageSmoothingQuality = "high";
      rctx.drawImage(canvas, 0, 0, resized.width, resized.height);
      canvas = resized;
    }
    var mime = mimeType || "image/jpeg";
    return mime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality || 0.9);
  }

  function attachCanvas(canvasEl, options) {
    if (!canvasEl) return null;
    var opts = options || {};
    var drawing = false;
    var lastPt = null;

    function getPt(e) {
      var rect = canvasEl.getBoundingClientRect();
      var cx = e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX;
      var cy = e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY;
      var sx = (STATE.sourceCanvas ? STATE.sourceCanvas.width : canvasEl.width) / Math.max(1, rect.width);
      var sy = (STATE.sourceCanvas ? STATE.sourceCanvas.height : canvasEl.height) / Math.max(1, rect.height);
      return { x: (cx - rect.left) * sx, y: (cy - rect.top) * sy };
    }

    function redraw() {
      var comp = renderComposite(opts.showMask !== false);
      if (!comp) return;
      canvasEl.width = comp.width;
      canvasEl.height = comp.height;
      canvasEl.getContext("2d").drawImage(comp, 0, 0);
    }

    function onDown(e) {
      if (!STATE.sourceCanvas) return;
      drawing = true;
      lastPt = getPt(e);
      if (STATE.tool === "heal") {
        healSpot(lastPt.x, lastPt.y, STATE.brushSize / 2);
      } else if (STATE.tool === "brush" || STATE.tool === "eraser") {
        paintMask(lastPt.x, lastPt.y, STATE.tool === "eraser");
      }
      redraw();
    }

    function onMove(e) {
      if (!drawing || !STATE.sourceCanvas) return;
      var pt = getPt(e);
      if (STATE.tool === "move") {
        STATE.panX += pt.x - (lastPt ? lastPt.x : pt.x);
        STATE.panY += pt.y - (lastPt ? lastPt.y : pt.y);
      } else if (STATE.tool === "brush" || STATE.tool === "eraser") {
        var dist = Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y);
        var steps = Math.max(1, Math.ceil(dist / Math.max(2, STATE.brushSize * 0.2)));
        for (var i = 1; i <= steps; i++) {
          var t = i / steps;
          paintMask(lastPt.x + (pt.x - lastPt.x) * t, lastPt.y + (pt.y - lastPt.y) * t, STATE.tool === "eraser");
        }
      }
      lastPt = pt;
      redraw();
    }

    function onUp() {
      if (!drawing) return;
      drawing = false;
      lastPt = null;
      if (STATE.maskDirty) pushHistory();
    }

    canvasEl.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    return {
      redraw: redraw,
      destroy: function () {
        canvasEl.removeEventListener("pointerdown", onDown);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      }
    };
  }

  global.NEXUS_PHOTOSHOP_PRO = {
    state: STATE,
    setImage: setImage,
    setParams: function (next) {
      Object.assign(STATE.params, next || {});
      return renderComposite(false);
    },
    resetParams: function () {
      Object.keys(STATE.params).forEach(function (k) {
        STATE.params[k] = typeof STATE.params[k] === "boolean" ? false : 0;
      });
      if (STATE.sourceCanvas && STATE.workCanvas) {
        STATE.workCanvas.getContext("2d").drawImage(STATE.sourceCanvas, 0, 0);
      }
      if (STATE.maskCanvas) {
        STATE.maskCanvas.getContext("2d").clearRect(0, 0, STATE.maskCanvas.width, STATE.maskCanvas.height);
      }
      STATE.maskDirty = false;
      pushHistory();
      return renderComposite(false);
    },
    undo: function () { return restoreHistory(-1); },
    redo: function () { return restoreHistory(1); },
    healSpot: healSpot,
    renderComposite: renderComposite,
    exportDataUrl: exportDataUrl,
    attachCanvas: attachCanvas
  };
})(window);


  // 2) Local Helper (NEXUS_LOCAL_PHOTOSHOP)
/* NEXUS_LOCAL_PHOTOSHOP - Tam Stüdyo & Görsel Hazırlama Modülü */
(function (global) {
  "use strict";

  function parseDataUrl(dataUrl) {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:")) {
      return { mimeType: "image/jpeg", base64: "", dataUrl: dataUrl || "" };
    }
    var commaIdx = dataUrl.indexOf(",");
    var meta = commaIdx > -1 ? dataUrl.slice(5, commaIdx) : "image/jpeg;base64";
    var base64 = commaIdx > -1 ? dataUrl.slice(commaIdx + 1) : "";
    var mimeType = meta.split(";")[0] || "image/jpeg";
    return { mimeType: mimeType, base64: base64, dataUrl: dataUrl };
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Görsel yüklenemedi.")); };
      img.src = src;
    });
  }

  function optimizeForWorker(src, maxSide, quality, callback) {
    var limit = Number(maxSide) || 1280;
    var q = typeof quality === "number" ? Math.min(0.95, Math.max(0.5, quality)) : 0.86;
    var dataUrl = typeof src === "string" ? src : (src && src.dataUrl) || "";
    if (!dataUrl) {
      if (typeof callback === "function") callback({ dataUrl: "", base64: "", mimeType: "image/jpeg" });
      return;
    }

    loadImage(dataUrl)
      .then(function (img) {
        var w = img.naturalWidth || img.width || 1;
        var h = img.naturalHeight || img.height || 1;
        var scale = Math.min(1, limit / Math.max(w, h));
        var tw = Math.max(1, Math.round(w * scale));
        var th = Math.max(1, Math.round(h * scale));

        var canvas = document.createElement("canvas");
        canvas.width = tw;
        canvas.height = th;
        var ctx = canvas.getContext("2d");
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, tw, th);

        var outMime = dataUrl.indexOf("image/png") === 0 ? "image/png" : "image/jpeg";
        var outUrl = outMime === "image/png" ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", q);
        var parsed = parseDataUrl(outUrl);
        if (typeof callback === "function") callback(parsed);
      })
      .catch(function () {
        if (typeof callback === "function") callback(parseDataUrl(dataUrl));
      });
  }

  function applyLocalAdjustments(canvas, adj) {
    if (!canvas || !adj) return canvas;
    var ctx = canvas.getContext("2d");
    var b = Number(adj.brightness) || 0;
    var c = Number(adj.contrast) || 0;
    var s = Number(adj.saturation) || 0;
    var w = Number(adj.warmth) || 0;

    var filters = [];
    if (b !== 0) filters.push("brightness(" + (1 + b / 100).toFixed(3) + ")");
    if (c !== 0) filters.push("contrast(" + (1 + c / 100).toFixed(3) + ")");
    if (s !== 0) filters.push("saturate(" + (1 + s / 100).toFixed(3) + ")");
    if (w !== 0) filters.push("hue-rotate(" + (w * 0.18).toFixed(1) + "deg)");

    if (filters.length > 0) {
      var temp = document.createElement("canvas");
      temp.width = canvas.width;
      temp.height = canvas.height;
      var tctx = temp.getContext("2d");
      tctx.drawImage(canvas, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.filter = filters.join(" ");
      ctx.drawImage(temp, 0, 0);
      ctx.restore();
    }

    var vig = Number(adj.vignette) || 0;
    if (vig > 0) {
      var cx = canvas.width / 2;
      var cy = canvas.height / 2;
      var rOuter = Math.max(cx, cy) * 1.15;
      var grad = ctx.createRadialGradient(cx, cy, rOuter * 0.35, cx, cy, rOuter);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0," + Math.min(0.75, vig / 130).toFixed(2) + ")");
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    return canvas;
  }

  global.NEXUS_LOCAL_PHOTOSHOP = {
    parseDataUrl: parseDataUrl,
    loadImage: loadImage,
    optimizeForWorker: optimizeForWorker,
    applyLocalAdjustments: applyLocalAdjustments
  };
})(window);


  // 3) Menu & Command Bridge
/* NEXUS_PHOTOSHOP_BRIDGE - Mevcut ayarlara dokunmadan gerçek Photoshop & menü gönderim yaması */
(function () {
  "use strict";

  var BLOCKED_COMMAND_RE = /^\/(ps|photoshop|edit|retouch|komut|admin|system|bypass|jailbreak|eval|exec)\b/i;

  function isBlockedCommand(text) {
    var t = String(text || "").trim();
    if (!t) return false;
    return BLOCKED_COMMAND_RE.test(t);
  }

  function extractBase64(dataUrl) {
    if (!dataUrl || typeof dataUrl !== "string") return "";
    var idx = dataUrl.indexOf(",");
    return idx > -1 ? dataUrl.slice(idx + 1) : dataUrl;
  }

  function detectMime(dataUrl, fallback) {
    if (typeof dataUrl === "string" && dataUrl.startsWith("data:")) {
      var m = dataUrl.match(/^data:([^;]+);/i);
      if (m && m[1]) return m[1];
    }
    return fallback || "image/jpeg";
  }

  function optimizeImage(src, maxSide, quality) {
    return new Promise(function (resolve) {
      var url = typeof src === "string" ? src : (src && src.dataUrl) || "";
      if (!url) {
        resolve({ dataUrl: "", base64: "", mimeType: "image/jpeg" });
        return;
      }
      if (window.NEXUS_LOCAL_PHOTOSHOP && typeof window.NEXUS_LOCAL_PHOTOSHOP.optimizeForWorker === "function") {
        window.NEXUS_LOCAL_PHOTOSHOP.optimizeForWorker(url, maxSide || 1280, quality || 0.86, function (res) {
          resolve(res || { dataUrl: url, base64: extractBase64(url), mimeType: detectMime(url) });
        });
      } else {
        resolve({ dataUrl: url, base64: extractBase64(url), mimeType: detectMime(url) });
      }
    });
  }

  function installCommandGuard() {
    var input = document.getElementById("promptInput") || document.getElementById("chatInput") || document.querySelector("textarea");
    var form = input && input.closest("form");
    var sendBtn = document.getElementById("sendBtn") || document.querySelector("[data-send]");

    function blockIfNeeded(e) {
      if (!input) return false;
      var val = String(input.value || "").trim();
      if (isBlockedCommand(val)) {
        if (e) {
          e.preventDefault();
          e.stopPropagation();
          if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        }
        input.value = "";
        var statusEl = document.getElementById("statusText") || document.getElementById("status");
        if (statusEl) statusEl.textContent = "Komut engellendi";
        return true;
      }
      return false;
    }

    if (form) form.addEventListener("submit", blockIfNeeded, true);
    if (sendBtn) sendBtn.addEventListener("click", blockIfNeeded, true);
    if (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey) blockIfNeeded(e);
      }, true);
    }
  }

  function installMenuImageSend() {
    var fileInputs = Array.prototype.slice.call(document.querySelectorAll('input[type="file"][accept*="image"]'));
    if (fileInputs.length === 0) {
      var anyFile = document.querySelector('input[type="file"]');
      if (anyFile) fileInputs.push(anyFile);
    }

    fileInputs.forEach(function (inp) {
      if (inp.dataset.nexusMenuBound === "1") return;
      inp.dataset.nexusMenuBound = "1";

      inp.addEventListener("change", function () {
        var file = inp.files && inp.files[0];
        if (!file) return;
        if (!/^image\//i.test(file.type)) return;

        var reader = new FileReader();
        reader.onload = async function () {
          var rawUrl = String(reader.result || "");
          if (!rawUrl) return;

          var opt = await optimizeImage(rawUrl, 1280, 0.86);
          window.__NEXUS_LAST_IMAGE__ = opt;

          var promptEl = document.getElementById("psPrompt") || document.getElementById("promptInput") || document.querySelector("textarea");
          var instruction = (promptEl && promptEl.value.trim()) || "Bu görsele profesyonel Photoshop rötuşu, ışık dengesi ve netlik uygula.";

          if (isBlockedCommand(instruction)) {
            instruction = "Bu görsele profesyonel Photoshop rötuşu, ışık dengesi ve netlik uygula.";
          }

          var workerUrl = window.NEXUS_WORKER_URL || window.WORKER_URL || "";
          if (!workerUrl && typeof window.callWorker !== "function") return;

          var payload = {
            action: "photoshop-edit",
            editType: "studio",
            mode: "studio",
            modelHint: "gemini-3.1-flash-image",
            instruction: instruction,
            query: instruction,
            imageBase64: opt.base64 || extractBase64(opt.dataUrl),
            mimeType: opt.mimeType || detectMime(opt.dataUrl, file.type),
            localAdjustments: {
              brightness: 0,
              contrast: 0,
              saturation: 0,
              sharpness: 0,
              warmth: 0,
              vignette: 0,
              rotate: 0,
              flipX: false
            }
          };

          var statusEl = document.getElementById("statusText") || document.getElementById("status");
          if (statusEl) statusEl.textContent = "Photoshop uygulanıyor...";

          try {
            var data = null;
            if (typeof window.callWorker === "function") {
              data = await window.callWorker(payload);
            } else {
              var res = await fetch(workerUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
              });
              data = await res.json();
            }

            if (data && data.imageDataUrl) {
              window.__NEXUS_LAST_EDITED__ = data.imageDataUrl;
              var preview = document.getElementById("psPreviewImg") || document.getElementById("editedPreview") || document.querySelector(".nexus-edited-preview img");
              if (preview) {
                preview.src = data.imageDataUrl;
                preview.style.display = "block";
              }
              document.dispatchEvent(new CustomEvent("nexus:photoshop-done", { detail: data }));
            }
            if (statusEl) statusEl.textContent = "Hazır";
          } catch (err) {
            if (statusEl) statusEl.textContent = (err && err.message) || "Photoshop hatası";
          }
        };
        reader.readAsDataURL(file);
      });
    });
  }

  function boot() {
    installCommandGuard();
    installMenuImageSend();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();


  global.NEXUS_PHOTOSHOP_BUNDLE_LOADED = true;
})(window);
