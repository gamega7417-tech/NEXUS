(function () {
  function initNexusPhotoshop(ctx) {
    if (!ctx) return;

    var psBtn = document.getElementById("ps-btn");
    var psPanel = document.getElementById("ps-panel");
    var psCloseBtn = document.getElementById("ps-close");
    var psResetBtn = document.getElementById("ps-reset");
    var psFromMainBtn = document.getElementById("ps-from-main");
    var psFromSketchBtn = document.getElementById("ps-from-sketch");
    var psPromptEl = document.getElementById("ps-prompt");
    var psRunBtn = document.getElementById("ps-run-btn");

    var psBright = document.getElementById("ps-bright");
    var psContrast = document.getElementById("ps-contrast");
    var psSat = document.getElementById("ps-sat");
    var psSharp = document.getElementById("ps-sharp");
    var psBrightVal = document.getElementById("ps-bright-val");
    var psContrastVal = document.getElementById("ps-contrast-val");
    var psSatVal = document.getElementById("ps-sat-val");
    var psSharpVal = document.getElementById("ps-sharp-val");

    function syncLabels() {
      if (psBrightVal && psBright) psBrightVal.textContent = psBright.value;
      if (psContrastVal && psContrast) psContrastVal.textContent = psContrast.value;
      if (psSatVal && psSat) psSatVal.textContent = psSat.value;
      if (psSharpVal && psSharp) psSharpVal.textContent = psSharp.value;
    }

    [psBright, psContrast, psSat, psSharp].forEach(function (el) {
      if (el) el.addEventListener("input", syncLabels);
    });
    syncLabels();

    function openPanel() {
      if (psPanel) psPanel.classList.add("active");
    }

    function togglePanel() {
      if (psPanel) psPanel.classList.toggle("active");
    }

    if (psBtn) psBtn.addEventListener("click", togglePanel);
    if (psCloseBtn && psPanel) {
      psCloseBtn.addEventListener("click", function () {
        psPanel.classList.remove("active");
      });
    }

    if (psResetBtn) {
      psResetBtn.addEventListener("click", function () {
        if (psBright) psBright.value = "0";
        if (psContrast) psContrast.value = "0";
        if (psSat) psSat.value = "0";
        if (psSharp) psSharp.value = "0";
        if (psPromptEl) psPromptEl.value = "";
        syncLabels();
        ctx.setStatus("Photoshop sıfırlandı");
      });
    }

    if (psFromMainBtn) {
      psFromMainBtn.addEventListener("click", function () {
        var mainImg = ctx.getMainImg();
        var lastEdited = ctx.getLastEditedImageDataUrl();
        if (!mainImg && lastEdited) {
          var ext = ctx.extractBase64FromDataUrl(lastEdited);
          if (ext) {
            ctx.setMainImg({
              dataUrl: lastEdited,
              base64: ext.base64,
              mimeType: ext.mimeType
            });
          }
        }
        ctx.renderAttachBar();
        ctx.setStatus(ctx.getMainImg() ? "Ana görsel hazır" : "Önce görsel ekle");
      });
    }

    if (psFromSketchBtn && ctx.sketchCanvas) {
      psFromSketchBtn.addEventListener("click", function () {
        var dataUrl = ctx.sketchCanvas.toDataURL("image/png");
        ctx.setMainImg({
          dataUrl: dataUrl,
          base64: dataUrl.split(",")[1] || "",
          mimeType: "image/png"
        });
        ctx.renderAttachBar();
        ctx.setStatus("Eskiz Photoshop'a aktarıldı");
      });
    }

    if (psPanel) {
      psPanel.addEventListener("click", function (e) {
        var presetBtn = e.target && e.target.closest ? e.target.closest("[data-ps-preset]") : null;
        if (!presetBtn) return;
        if (psPromptEl) psPromptEl.value = presetBtn.getAttribute("data-ps-preset") || "";
      });
    }

    function buildInstruction() {
      var userPrompt = psPromptEl ? String(psPromptEl.value || "").trim() : "";
      var b = psBright ? Number(psBright.value) : 0;
      var c = psContrast ? Number(psContrast.value) : 0;
      var s = psSat ? Number(psSat.value) : 0;
      var sh = psSharp ? Number(psSharp.value) : 0;
      var adj = [];
      if (b) adj.push("parlaklık " + (b > 0 ? "+" + b : b));
      if (c) adj.push("kontrast " + (c > 0 ? "+" + c : c));
      if (s) adj.push("doygunluk " + (s > 0 ? "+" + s : s));
      if (sh) adj.push("netlik +" + sh);
      var base = userPrompt || "Görseli profesyonel Photoshop kalitesinde düzenle";
      return adj.length ? base + " (" + adj.join(", ") + ")" : base;
    }

    if (psRunBtn) {
      psRunBtn.addEventListener("click", function () {
        var src = ctx.getMainImg() || (ctx.getLastEditedImageDataUrl() ? ctx.extractBase64FromDataUrl(ctx.getLastEditedImageDataUrl()) : null);
        if (!src && ctx.sketchCanvas) {
          var d = ctx.sketchCanvas.toDataURL("image/png");
          ctx.setMainImg({
            dataUrl: d,
            base64: d.split(",")[1] || "",
            mimeType: "image/png"
          });
          ctx.renderAttachBar();
        }
        var instruction = buildInstruction();
        if (psPanel) psPanel.classList.remove("active");
        ctx.handleUserMessage(instruction);
      });
    }

    window.NEXUS_PHOTOSHOP = {
      open: openPanel,
      toggle: togglePanel,
      buildInstruction: buildInstruction
    };
  }

  window.initNexusPhotoshop = initNexusPhotoshop;
})();
