/* =========================================================
   CalcKit — 이미지 변환·리사이즈·압축 페이지 UI
   계산 도우미는 assets/calc-image.js (CalcImage), 변환은 브라우저 Canvas.
   이미지는 서버로 전송되지 않습니다.
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcImage;

  var state = {
    format: "webp",
    quality: 0.8,
    maxWidth: 1600,
    maxHeight: 1600,
    items: []
  };

  var idSeed = 0;

  function $(id) { return document.getElementById(id); }

  function setSeg(containerId, attr, value) {
    var box = $(containerId);
    if (!box) return;
    var buttons = box.querySelectorAll("button[data-" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-" + attr) === value ? "true" : "false");
    }
  }

  function updateOptions() {
    var w = $("maxWidth");
    var h = $("maxHeight");
    if (w && String(w.value).trim() !== "") state.maxWidth = Math.max(0, CK.parseNum(w.value));
    if (h && String(h.value).trim() !== "") state.maxHeight = Math.max(0, CK.parseNum(h.value));
    var q = $("qualityRange");
    if (q && String(q.value).trim() !== "") state.quality = Calc.clampQuality(CK.parseNum(q.value));
    CK.setText("qualityValue", Math.round(state.quality * 100) + "%");
    var lossy = Calc.FORMATS[state.format].lossy;
    CK.show("qualityField", lossy);
  }

  function paintSummary() {
    var origTotal = 0;
    var outTotal = 0;
    for (var i = 0; i < state.items.length; i++) {
      origTotal += state.items[i].originalBytes;
      outTotal += state.items[i].outputBytes;
    }
    var s = Calc.savings(origTotal, outTotal);
    CK.setText("imgCount", String(state.items.length));
    CK.setText("imgOrig", Calc.formatBytes(origTotal));
    CK.setText("imgOut", Calc.formatBytes(outTotal));
    CK.setText("imgSaved", state.items.length ? CK.pct(s.pct, 1) : "—");
    var bar = $("imgSavedBar");
    if (bar) {
      var pct = Math.max(0, Math.min(100, s.pct * 100));
      bar.style.width = pct.toFixed(1) + "%";
    }
    CK.show("imageEmpty", state.items.length === 0);
  }

  function removeItem(id) {
    var next = [];
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].id !== id) next.push(state.items[i]);
    }
    state.items = next;
    renderList();
    paintSummary();
  }

  function makeRow(item) {
    var wrap = document.createElement("div");
    wrap.className = "file-row";

    var thumb = document.createElement("img");
    thumb.className = "file-row__thumb";
    thumb.alt = "";
    thumb.src = item.previewUrl;
    wrap.appendChild(thumb);

    var main = document.createElement("div");
    main.className = "file-row__main";

    var name = document.createElement("div");
    name.className = "file-row__name";
    name.textContent = item.outputName;
    main.appendChild(name);

    var meta = document.createElement("div");
    meta.className = "file-row__meta";
    var parts = [];
    parts.push(item.width + "×" + item.height);
    parts.push(Calc.formatBytes(item.originalBytes) + " → " + Calc.formatBytes(item.outputBytes));
    var saved = Calc.savings(item.originalBytes, item.outputBytes);
    parts.push(saved.smaller
      ? CK.t("image.row.saved").replace("{pct}", CK.pct(saved.pct, 1))
      : CK.t("image.row.bigger"));
    meta.textContent = parts.join(" · ");
    main.appendChild(meta);

    wrap.appendChild(main);

    var actions = document.createElement("div");
    actions.className = "file-row__actions";

    var dl = document.createElement("a");
    dl.className = "btn btn--sm btn--primary";
    dl.href = item.downloadUrl;
    dl.setAttribute("download", item.outputName);
    dl.textContent = CK.t("image.row.download");
    actions.appendChild(dl);

    var rm = document.createElement("button");
    rm.type = "button";
    rm.className = "btn btn--sm";
    rm.textContent = CK.t("image.row.remove");
    rm.addEventListener("click", function () { removeItem(item.id); });
    actions.appendChild(rm);

    wrap.appendChild(actions);
    return wrap;
  }

  function renderList() {
    var list = $("imageList");
    if (!list) return;
    list.innerHTML = "";
    for (var i = 0; i < state.items.length; i++) {
      list.appendChild(makeRow(state.items[i]));
    }
  }

  function clearAll() {
    for (var i = 0; i < state.items.length; i++) {
      if (state.items[i].previewUrl && global.URL && global.URL.revokeObjectURL) {
        global.URL.revokeObjectURL(state.items[i].previewUrl);
      }
    }
    state.items = [];
    renderList();
    paintSummary();
  }

  function addError(message) {
    var box = $("imageError");
    if (!box) return;
    box.textContent = message;
    box.removeAttribute("hidden");
  }

  function clearError() {
    var box = $("imageError");
    if (!box) return;
    box.textContent = "";
    box.setAttribute("hidden", "");
  }

  /* 파일 1장 변환 */
  function convertFile(file) {
    return new Promise(function (resolve) {
      if (!Calc.isSupportedType(file.type)) {
        addError(CK.t("image.error.type").replace("{name}", file.name));
        resolve(false);
        return;
      }
      var url = global.URL ? global.URL.createObjectURL(file) : "";
      var img = new global.Image();
      img.onload = function () {
        try {
          var fit = Calc.fitDimensions(img.naturalWidth || img.width, img.naturalHeight || img.height,
            state.maxWidth, state.maxHeight);
          var canvas = document.createElement("canvas");
          canvas.width = fit.width;
          canvas.height = fit.height;
          var ctx = canvas.getContext("2d");
          if (state.format === "jpeg") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          var mime = Calc.mimeFor(state.format);
          var quality = state.format === "png" ? undefined : state.quality;
          canvas.toBlob(function (blob) {
            if (!blob) {
              addError(CK.t("image.error.failed").replace("{name}", file.name));
              resolve(false);
              return;
            }
            idSeed++;
            var item = {
              id: "f" + idSeed,
              outputName: Calc.outputName(file.name, state.format),
              originalBytes: file.size,
              outputBytes: blob.size,
              width: canvas.width,
              height: canvas.height,
              previewUrl: global.URL ? global.URL.createObjectURL(blob) : "",
              downloadUrl: global.URL ? global.URL.createObjectURL(blob) : ""
            };
            if (item.downloadUrl && !item.previewUrl) item.previewUrl = item.downloadUrl;
            state.items.push(item);
            resolve(true);
          }, mime, quality);
        } catch (e) {
          addError(CK.t("image.error.failed").replace("{name}", file.name));
          resolve(false);
        }
      };
      img.onerror = function () {
        addError(CK.t("image.error.failed").replace("{name}", file.name));
        resolve(false);
      };
      img.src = url;
    });
  }

  function handleFiles(files) {
    if (!files || !files.length) return;
    clearError();
    var list = [];
    for (var i = 0; i < files.length; i++) list.push(files[i]);
    var chain = Promise.resolve();
    list.forEach(function (file) {
      chain = chain.then(function () { return convertFile(file); });
    });
    chain.then(function () {
      renderList();
      paintSummary();
      if (state.items.length) CK.toast(CK.t("image.done"));
    });
  }

  function setFormat(format) {
    state.format = Calc.formatFor(format);
    setSeg("formatSeg", "format", state.format);
    updateOptions();
    var note = $("formatNote");
    if (note) note.textContent = CK.t("image.format.note." + state.format);
    if (state.items.length) {
      CK.toast(CK.t("image.format.reset"));
      clearAll();
    }
  }

  function wire() {
    var input = $("fileInput");
    if (input) {
      input.addEventListener("change", function (ev) {
        handleFiles(ev.target && ev.target.files);
      });
    }

    var drop = $("dropZone");
    if (drop) {
      ["dragenter", "dragover"].forEach(function (type) {
        drop.addEventListener(type, function (ev) {
          if (ev.preventDefault) ev.preventDefault();
          drop.classList.add("is-over");
        });
      });
      ["dragleave", "drop"].forEach(function (type) {
        drop.addEventListener(type, function (ev) {
          if (ev.preventDefault) ev.preventDefault();
          drop.classList.remove("is-over");
        });
      });
      drop.addEventListener("drop", function (ev) {
        if (ev.dataTransfer && ev.dataTransfer.files) handleFiles(ev.dataTransfer.files);
      });
    }

    var box = $("formatSeg");
    if (box) {
      var buttons = box.querySelectorAll("button[data-format]");
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].addEventListener("click", function (ev) {
          setFormat(ev.currentTarget.getAttribute("data-format"));
        });
      }
    }

    var q = $("qualityRange");
    if (q) {
      q.addEventListener("input", updateOptions);
      q.addEventListener("change", updateOptions);
    }
    var w = $("maxWidth");
    if (w) {
      CK.attachNumField(w);
      w.addEventListener("input", updateOptions);
      w.addEventListener("change", updateOptions);
    }
    var h = $("maxHeight");
    if (h) {
      CK.attachNumField(h);
      h.addEventListener("input", updateOptions);
      h.addEventListener("change", updateOptions);
    }

    var clearBtn = $("clearBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        clearAll();
        CK.toast(CK.t("image.cleared"));
      });
    }

    var pickBtn = $("pickBtn");
    if (pickBtn && input) {
      pickBtn.addEventListener("click", function () { input.click(); });
    }
  }

  function init() {
    setSeg("formatSeg", "format", state.format);
    updateOptions();
    var note = $("formatNote");
    if (note) note.textContent = CK.t("image.format.note." + state.format);
    wire();
    paintSummary();
    CK.onLangChange(function () {
      setSeg("formatSeg", "format", state.format);
      updateOptions();
      renderList();
      paintSummary();
      var n = $("formatNote");
      if (n) n.textContent = CK.t("image.format.note." + state.format);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitImage = { state: state, clearAll: clearAll };
})(typeof window !== "undefined" ? window : globalThis);
