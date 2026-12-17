/* =========================================================
   CalcKit — 이미지 변환·리사이즈 계산 도우미 (파일 크기·비율·이름)
   Pure functions only (no DOM). Runs in the browser and in Node/QuickJS.
   실제 변환은 브라우저 Canvas에서 하고, 여기서는 숫자만 다룹니다.
   ========================================================= */
(function (global) {
  "use strict";

  var FORMATS = {
    webp: { ext: "webp", mime: "image/webp", lossy: true, label: "WebP" },
    jpeg: { ext: "jpg", mime: "image/jpeg", lossy: true, label: "JPG" },
    png: { ext: "png", mime: "image/png", lossy: false, label: "PNG" }
  };

  function n(v) {
    var x = Number(v);
    return isFinite(x) ? x : 0;
  }

  function formatFor(name) {
    return FORMATS[name] ? name : "webp";
  }

  function mimeFor(name) {
    return FORMATS[formatFor(name)].mime;
  }

  function extFor(name) {
    return FORMATS[formatFor(name)].ext;
  }

  /* 사람이 읽는 파일 크기 */
  function formatBytes(bytes) {
    var b = Math.max(0, n(bytes));
    if (b < 1024) return Math.round(b) + " B";
    var units = ["KB", "MB", "GB"];
    var value = b / 1024;
    var unit = units[0];
    for (var i = 0; i < units.length; i++) {
      unit = units[i];
      if (value < 1024 || i === units.length - 1) break;
      value = value / 1024;
    }
    var digits = value >= 100 ? 0 : value >= 10 ? 1 : 1;
    return value.toFixed(digits) + " " + unit;
  }

  /* 비율을 유지하며 최대 크기에 맞추기 (확대는 하지 않음) */
  function fitDimensions(width, height, maxWidth, maxHeight) {
    var w = Math.max(0, Math.round(n(width)));
    var h = Math.max(0, Math.round(n(height)));
    var mw = Math.max(0, Math.round(n(maxWidth)));
    var mh = Math.max(0, Math.round(n(maxHeight)));
    if (w === 0 || h === 0) return { width: 0, height: 0, scale: 0 };

    var scale = 1;
    if (mw > 0 && mh > 0) scale = Math.min(mw / w, mh / h);
    else if (mw > 0) scale = mw / w;
    else if (mh > 0) scale = mh / h;
    if (scale > 1) scale = 1;          /* 원본보다 크게 늘리지 않음 */
    if (scale < 0) scale = 0;

    return {
      width: Math.max(1, Math.round(w * scale)),
      height: Math.max(1, Math.round(h * scale)),
      scale: scale
    };
  }

  /* 품질 값 보정 (0.1 ~ 1) */
  function clampQuality(q) {
    var v = n(q);
    if (v > 1) v = v / 100;            /* 0~100 으로 들어와도 받는다 */
    if (v < 0.1) v = 0.1;
    if (v > 1) v = 1;
    return Math.round(v * 100) / 100;
  }

  /* 변환 결과 파일 이름 */
  function outputName(originalName, format) {
    var name = String(originalName || "image");
    var dot = name.lastIndexOf(".");
    var base = dot > 0 ? name.slice(0, dot) : name;
    base = base.replace(/[\\/:*?"<>|]+/g, "-").trim() || "image";
    return base + "." + extFor(format);
  }

  /* 압축률 계산 */
  function savings(originalBytes, convertedBytes) {
    var before = Math.max(0, n(originalBytes));
    var after = Math.max(0, n(convertedBytes));
    var saved = before - after;
    return {
      before: Math.round(before),
      after: Math.round(after),
      saved: Math.round(saved),
      pct: before > 0 ? saved / before : 0,
      smaller: saved > 0
    };
  }

  /* 원본 파일이 브라우저에서 열리는 형식인지 */
  function isSupportedType(type) {
    var t = String(type || "").toLowerCase();
    if (!t) return true;
    return t.indexOf("image/") === 0 && t.indexOf("heic") === -1 && t.indexOf("heif") === -1;
  }

  var api = {
    FORMATS: FORMATS,
    formatFor: formatFor,
    mimeFor: mimeFor,
    extFor: extFor,
    formatBytes: formatBytes,
    fitDimensions: fitDimensions,
    clampQuality: clampQuality,
    outputName: outputName,
    savings: savings,
    isSupportedType: isSupportedType
  };

  global.CalcImage = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
