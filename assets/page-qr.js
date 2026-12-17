/* =========================================================
   CalcKit — QR 코드 생성기 페이지 UI
   인코딩은 assets/calc-qr.js (CalcQr), 렌더링은 SVG·Canvas.
   입력한 텍스트는 서버로 전송되지 않습니다.
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcQr;

  var MARGIN = 4;   /* QR 규격 여백(모듈 4칸) */

  var state = {
    text: "https://newn8402-wq.github.io/",
    ec: "M",
    size: 320,
    last: null
  };

  function $(id) { return document.getElementById(id); }

  function setSeg(containerId, attr, value) {
    var box = $(containerId);
    if (!box) return;
    var buttons = box.querySelectorAll("button[data-" + attr + "]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-" + attr) === value ? "true" : "false");
    }
  }

  function svgMarkup(qr) {
    var size = qr.size;
    var path = [];
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        if (qr.modules[y][x]) path.push("M" + x + " " + y + "h1v1h-1z");
      }
    }
    var box = size + MARGIN * 2;
    return "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"" + (-MARGIN) + " " + (-MARGIN) + " " + box + " " + box +
      "\" width=\"100%\" height=\"100%\" shape-rendering=\"crispEdges\" role=\"img\" aria-label=\"QR code\">" +
      "<rect x=\"" + (-MARGIN) + "\" y=\"" + (-MARGIN) + "\" width=\"" + box + "\" height=\"" + box + "\" fill=\"#ffffff\"/>" +
      "<path d=\"" + path.join("") + "\" fill=\"#000000\"/>" +
      "</svg>";
  }

  function errorText() {
    var cap = Calc.capacity(Calc.MAX_VERSION, state.ec);
    return CK.t("qr.error.long").replace("{n}", CK.fmt(cap));
  }

  function update() {
    var el = $("qrText");
    if (el) state.text = el.value;
    var range = $("sizeRange");
    if (range) state.size = CK.clamp(CK.parseNum(range.value) || 320, 160, 640);
    CK.setText("sizeValue", CK.fmt(state.size) + "px");

    var box = $("qrSvg");
    var err = $("qrError");
    var info = $("qrInfo");

    if (!state.text) {
      if (box) box.innerHTML = "";
      if (err) err.setAttribute("hidden", "");
      if (info) info.setAttribute("hidden", "");
      state.last = null;
      setButtons(false);
      return;
    }

    var qr;
    try {
      qr = Calc.encode(state.text, { ec: state.ec });
    } catch (e) {
      if (box) box.innerHTML = "";
      if (err) {
        err.textContent = errorText();
        err.removeAttribute("hidden");
      }
      if (info) info.setAttribute("hidden", "");
      state.last = null;
      setButtons(false);
      return;
    }

    if (err) err.setAttribute("hidden", "");
    if (box) box.innerHTML = svgMarkup(qr);
    state.last = qr;
    setButtons(true);

    if (info) {
      info.removeAttribute("hidden");
      CK.setText("qrInfoVersion", "v" + qr.version);
      CK.setText("qrInfoEc", qr.ec);
      CK.setText("qrInfoBytes", CK.t("qr.info.bytesValue").replace("{n}", CK.fmt(qr.bytes)));
      CK.setText("qrInfoMask", String(qr.mask));
    }

    CK.miniResult(CK.t("qr.info.version"), "v" + qr.version + " · " + qr.ec);
  }

  function setButtons(on) {
    var ids = ["pngBtn", "svgBtn", "copyBtn"];
    for (var i = 0; i < ids.length; i++) {
      var b = $(ids[i]);
      if (!b) continue;
      if (on) b.removeAttribute("disabled");
      else b.setAttribute("disabled", "");
    }
  }

  function canvasFor(qr, scale) {
    var unit = Math.max(2, Math.round(scale || 8));
    var total = (qr.size + MARGIN * 2) * unit;
    var canvas = document.createElement("canvas");
    canvas.width = total;
    canvas.height = total;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, total, total);
    ctx.fillStyle = "#000000";
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) ctx.fillRect((x + MARGIN) * unit, (y + MARGIN) * unit, unit, unit);
      }
    }
    return canvas;
  }

  function fileName(ext) {
    var base = "qr";
    var t = (state.text || "").replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.-]+/g, "-").replace(/^-+|-+$/g, "");
    if (t) base = "qr-" + t.slice(0, 40);
    return base + "." + ext;
  }

  function download(url, name) {
    var a = document.createElement("a");
    a.href = url;
    a.setAttribute("download", name);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function downloadPng() {
    if (!state.last) return;
    var scale = Math.max(4, Math.round((state.size * 2) / (state.last.size + MARGIN * 2)));
    var canvas = canvasFor(state.last, scale);
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        if (!blob) {
          CK.toast(CK.t("qr.error.png"));
          return;
        }
        var url = global.URL.createObjectURL(blob);
        download(url, fileName("png"));
        setTimeout(function () { global.URL.revokeObjectURL(url); }, 4000);
        CK.toast(CK.t("qr.downloaded"));
      }, "image/png");
    } else {
      download(canvas.toDataURL("image/png"), fileName("png"));
      CK.toast(CK.t("qr.downloaded"));
    }
  }

  function downloadSvg() {
    if (!state.last) return;
    var svg = svgMarkup(state.last).replace("width=\"100%\" height=\"100%\"",
      "width=\"" + state.size + "\" height=\"" + state.size + "\"");
    var blob = new global.Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    var url = global.URL.createObjectURL(blob);
    download(url, fileName("svg"));
    setTimeout(function () { global.URL.revokeObjectURL(url); }, 4000);
    CK.toast(CK.t("qr.downloaded"));
  }

  function copyImage() {
    if (!state.last) return;
    if (!global.navigator || !navigator.clipboard || typeof global.ClipboardItem === "undefined") {
      CK.toast(CK.t("qr.error.clipboard"));
      return;
    }
    var canvas = canvasFor(state.last, 10);
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var item = new global.ClipboardItem({ "image/png": blob });
      navigator.clipboard.write([item]).then(function () {
        CK.toast(CK.t("qr.copied"));
      }, function () {
        CK.toast(CK.t("qr.error.clipboard"));
      });
    }, "image/png");
  }

  function wire() {
    var text = $("qrText");
    if (text) {
      text.addEventListener("input", update);
      text.addEventListener("change", update);
    }

    var chips = document.querySelectorAll("[data-qr-sample]");
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener("click", function (ev) {
        var value = ev.currentTarget.getAttribute("data-qr-sample");
        var box = $("qrText");
        if (box) box.value = value;
        update();
      });
    }

    var seg = $("ecSeg");
    if (seg) {
      var buttons = seg.querySelectorAll("button[data-ec]");
      for (var j = 0; j < buttons.length; j++) {
        buttons[j].addEventListener("click", function (ev) {
          state.ec = ev.currentTarget.getAttribute("data-ec");
          setSeg("ecSeg", "ec", state.ec);
          update();
        });
      }
    }

    var range = $("sizeRange");
    if (range) {
      range.addEventListener("input", update);
      range.addEventListener("change", update);
    }

    var png = $("pngBtn");
    if (png) png.addEventListener("click", downloadPng);
    var svg = $("svgBtn");
    if (svg) svg.addEventListener("click", downloadSvg);
    var copy = $("copyBtn");
    if (copy) copy.addEventListener("click", copyImage);

    CK.onLangChange(update);
  }

  function init() {
    var text = $("qrText");
    if (text) text.value = state.text;
    setSeg("ecSeg", "ec", state.ec);
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitQr = { state: state, update: update, svgMarkup: svgMarkup };
})(typeof window !== "undefined" ? window : globalThis);
