(function () {
  function clamp(v, min, max) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(min, Math.min(max, n));
  }

  function normalizeOpts(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    return {
      brightness: clamp(o.brightness, -50, 50),
      contrast: clamp(o.contrast, -50, 50),
      saturation: clamp(o.saturation, -50, 50),
      sharpness: clamp(o.sharpness, 0, 100),
      warmth: clamp(o.warmth, 0, 60),
      vignette: clamp(o.vignette, 0, 100),
      rotate: (((Number(o.rotate) || 0) % 360) + 360) % 360,
      flipX: Boolean(o.flipX)
    };
  }

  function applyCanvasAdjustments(dataUrl, opts, cb) {
    var safeOpts = normalizeOpts(opts);
    var done = typeof cb === "function" ? cb : function () {};

    if (!dataUrl || typeof dataUrl !== "string") {
      done(dataUrl || null);
      return;
    }

    var img = new Image();
    if (!dataUrl.startsWith("data:") && !dataUrl.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }

    img.onerror = function () {
      done(dataUrl);
    };

    img.onload = function () {
      var angle = safeOpts.rotate;
      var swap = angle === 90 || angle === 270;
      var w = swap ? img.height : img.width;
      var h = swap ? img.width : img.height;

      var canvas = document.createElement("canvas");
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      var ctx = canvas.getContext("2d");

      var bright = 100 + safeOpts.brightness;
      var contrast = 100 + safeOpts.contrast;
      var sat = 100 + safeOpts.saturation;
      var sepia = safeOpts.warmth;

      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((angle * Math.PI) / 180);
      if (safeOpts.flipX) ctx.scale(-1, 1);

      ctx.filter =
        "brightness(" + bright + "%) " +
        "contrast(" + contrast + "%) " +
        "saturate(" + sat + "%) " +
        (sepia ? "sepia(" + sepia + "%) " : "");

      ctx.drawImage(img, -img.width / 2, -img.height / 2, img.width, img.height);
      ctx.restore();

      var sharp = safeOpts.sharpness;
      if (sharp > 0) {
        var sCanvas = document.createElement("canvas");
        sCanvas.width = canvas.width;
        sCanvas.height = canvas.height;
        var sCtx = sCanvas.getContext("2d");
        sCtx.filter = "contrast(" + (100 + sharp * 0.25) + "%)";
        sCtx.drawImage(canvas, 0, 0);
        ctx.save();
        ctx.globalAlpha = Math.min(0.45, sharp / 220);
        ctx.drawImage(sCanvas, 0, 0);
        ctx.restore();
      }

      var vignette = safeOpts.vignette;
      if (vignette > 0) {
        var cx = canvas.width / 2;
        var cy = canvas.height / 2;
        var rOuter = Math.hypot(cx, cy);
        var grad = ctx.createRadialGradient(cx, cy, rOuter * 0.35, cx, cy, rOuter);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, "rgba(0,0,0," + (vignette / 100) * 0.72 + ")");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      try {
        done(canvas.toDataURL("image/png"));
      } catch (_) {
        done(dataUrl);
      }
    };

    img.src = dataUrl;
  }

  function optimizeForWorker(dataUrl, maxDim, quality, cb) {
    var done = typeof cb === "function" ? cb : function () {};
    var limit = Math.max(512, Number(maxDim) || 1280);
    var q = Math.max(0.5, Math.min(0.95, Number(quality) || 0.84));
    if (!dataUrl || typeof dataUrl !== "string") {
      done(null);
      return;
    }

    var img = new Image();
    if (!dataUrl.startsWith("data:") && !dataUrl.startsWith("blob:")) {
      img.crossOrigin = "anonymous";
    }
    img.onerror = function () { done(null); };
    img.onload = function () {
      var scale = Math.min(1, limit / Math.max(img.width || 1, img.height || 1));
      var c = document.createElement("canvas");
      c.width = Math.max(1, Math.round((img.width || 1) * scale));
      c.height = Math.max(1, Math.round((img.height || 1) * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      var outUrl = c.toDataURL("image/jpeg", q);
      var idx = outUrl.indexOf("base64,");
      done({
        dataUrl: outUrl,
        base64: idx !== -1 ? outUrl.slice(idx + 7) : "",
        mimeType: "image/jpeg"
      });
    };
    img.src = dataUrl;
  }

  function presetToOpts(preset) {
    switch (preset) {
      case "retouch":
        return { brightness: 6, contrast: 8, saturation: 6, sharpness: 15, warmth: 5, vignette: 8 };
      case "studio-light":
        return { brightness: 12, contrast: 18, saturation: 4, sharpness: 25, warmth: 0, vignette: 18 };
      case "cinematic":
        return { brightness: -4, contrast: 22, saturation: -10, sharpness: 20, warmth: 18, vignette: 35 };
      case "color":
        return { brightness: 5, contrast: 12, saturation: 24, sharpness: 15, warmth: 8, vignette: 0 };
      case "bw":
        return { brightness: 4, contrast: 24, saturation: -100, sharpness: 20, warmth: 0, vignette: 20 };
      default:
        return { brightness: 0, contrast: 0, saturation: 0, sharpness: 0, warmth: 0, vignette: 0 };
    }
  }

  function extractBase64(raw) {
    if (!raw || typeof raw !== "string") return "";
    var idx = raw.indexOf("base64,");
    return idx !== -1 ? raw.slice(idx + 7).trim() : raw.trim();
  }

  function readStudioExtras() {
    var ext = window.NEXUS_STUDIO_EXT;
    if (!ext || typeof ext.getPayloadExtras !== "function") {
      return { layers: [], maskBase64: "", maskMimeType: "" };
    }
    try {
      var ex = ext.getPayloadExtras() || {};
      return {
        layers: Array.isArray(ex.layers) ? ex.layers : [],
        maskBase64: extractBase64(ex.maskBase64 || ""),
        maskMimeType: ex.maskMimeType || (ex.maskBase64 ? "image/png" : "")
      };
    } catch (_) {
      return { layers: [], maskBase64: "", maskMimeType: "" };
    }
  }

  function normalizeEditType(editType, instruction, extraBase64, maskBase64) {
    var raw = String(editType || "").toLowerCase().trim();
    if (raw === "clothing" || raw === "cloth" || raw === "tryon") return "clothing";
    if (raw === "background" || raw === "bg") return "background";
    if (raw === "studio" || raw === "photoshop-edit" || raw === "masked-studio") return "studio";
    var text = String(instruction || "").toLowerCase();
    if (extraBase64 || /(kıyafet|elbise|ceket|tişört|kombin|giydir)/.test(text)) return "clothing";
    if (/(arka\s*plan|arkaplan|fon|manzara|sahne)/.test(text)) return "background";
    return "studio";
  }

  function buildWorkerEditPayload(mainImg, extraImg, instruction, opts) {
    var norm = normalizeOpts(opts);
    var extras = readStudioExtras();
    var o = opts && typeof opts === "object" ? opts : {};
    var mainBase64 = mainImg ? extractBase64(mainImg.base64 || mainImg.dataUrl || "") : "";
    var mainMime = (mainImg && mainImg.mimeType) || "image/jpeg";
    var extraBase64 = extraImg ? extractBase64(extraImg.base64 || extraImg.dataUrl || "") : "";
    var extraMime = extraImg ? (extraImg.mimeType || "image/png") : "";
    var maskBase64 = extractBase64(o.maskBase64 || "") || extras.maskBase64;
    var maskMimeType = o.maskMimeType || extras.maskMimeType || (maskBase64 ? "image/png" : "");
    var layers = Array.isArray(o.layers) ? o.layers : extras.layers;
    var cleanInstruction = String(
      instruction ||
      "Doğal yüz rötuşu, hafif makyaj, saç/sakal veya istenen kıyafet/stil düzenlemesi yap."
    ).trim();
    var editType = normalizeEditType(o.editType || o.mode, cleanInstruction, extraBase64, maskBase64);

    return {
      action: "photoshop-edit",
      editType: editType,
      mode: editType,
      modelHint: "gemini-3.1-flash-image",
      instruction: cleanInstruction,
      query: String(o.query || cleanInstruction).trim(),
      imageBase64: mainBase64,
      mimeType: mainMime,
      extraImageBase64: extraBase64,
      extraMimeType: extraBase64 ? extraMime : "",
      maskBase64: maskBase64,
      maskMimeType: maskBase64 ? maskMimeType : "",
      layers: layers,
      localAdjustments: norm
    };
  }

  window.NEXUS_LOCAL_PHOTOSHOP = {
    apply: applyCanvasAdjustments,
    presetToOpts: presetToOpts,
    normalizeOpts: normalizeOpts,
    optimizeForWorker: optimizeForWorker,
    buildWorkerEditPayload: buildWorkerEditPayload
  };
})();
