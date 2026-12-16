/* =========================================================
   CalcKit — shared helpers (no dependencies, no network)
   Exposes window.CK
   ========================================================= */
(function (global) {
  "use strict";

  var LANG_KEY = "calckit.lang";

  var langListeners = [];
  var currentLang = "ko";

  /* ---------- numbers ---------- */

  function parseNum(value) {
    if (value === null || value === undefined) return 0;
    if (typeof value === "number") return isFinite(value) ? value : 0;
    var s = String(value).trim();
    if (!s) return 0;
    var negative = /^\(.*\)$/.test(s) || s.indexOf("-") === 0;
    s = s.replace(/[^0-9.]/g, "");
    var parts = s.split(".");
    if (parts.length > 2) s = parts[0] + "." + parts.slice(1).join("");
    var n = parseFloat(s);
    if (!isFinite(n)) return 0;
    return negative ? -n : n;
  }

  function fmt(n) {
    var v = Math.round(Number(n) || 0);
    var neg = v < 0;
    var s = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (neg ? "-" : "") + s;
  }

  function fmtDec(n, digits) {
    var d = typeof digits === "number" ? digits : 1;
    var v = Number(n) || 0;
    var fixed = Math.abs(v).toFixed(d);
    var bits = fixed.split(".");
    bits[0] = bits[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (v < 0 ? "-" : "") + bits.join(".");
  }

  function pct(n, digits) {
    return fmtDec((Number(n) || 0) * 100, typeof digits === "number" ? digits : 1) + "%";
  }

  function won(n) {
    return (currentLang === "en" ? "\u20A9" : "") + fmt(n) + (currentLang === "en" ? "" : "\uC6D0");
  }

  function clamp(n, lo, hi) {
    return Math.min(hi, Math.max(lo, n));
  }

  function roundUpTo(n, unit) {
    var u = unit || 100;
    if (!isFinite(n) || n <= 0) return 0;
    return Math.ceil(n / u) * u;
  }

  /* ---------- dom ---------- */

  function byId(id) {
    return document.getElementById(id);
  }

  function setText(id, text) {
    var el = byId(id);
    if (el) el.textContent = text;
    return el;
  }

  function setHTML(id, html) {
    var el = byId(id);
    if (el) el.innerHTML = html;
    return el;
  }

  function toggleClass(id, className, on) {
    var el = byId(id);
    if (!el || !el.classList) return;
    if (on) el.classList.add(className);
    else el.classList.remove(className);
  }

  function show(el, visible) {
    var node = typeof el === "string" ? byId(el) : el;
    if (!node) return;
    if (visible) node.removeAttribute("hidden");
    else node.setAttribute("hidden", "");
  }

  /* ---------- number fields ---------- */

  function attachNumField(el, opts) {
    if (!el) return;
    var o = opts || {};
    el.addEventListener("blur", function () {
      var n = parseNum(el.value);
      if (el.value === "" ) return;
      el.value = o.decimals ? fmtDec(n, o.decimals) : fmt(n);
    });
    el.addEventListener("focus", function () {
      el.select && el.select();
    });
  }

  /* ---------- clipboard ---------- */

  function copy(text) {
    var value = String(text == null ? "" : text);
    return new Promise(function (resolve) {
      var done = function (ok) {
        resolve(ok);
      };
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(function () { done(true); }, function () { done(fallbackCopy(value)); });
        return;
      }
      done(fallbackCopy(value));
    });
  }

  function fallbackCopy(value) {
    try {
      var ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand && document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  /* ---------- toast ---------- */

  var toastTimer = null;
  function toast(message) {
    var el = byId("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-on");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-on");
    }, 1800);
  }

  /* ---------- language ---------- */

  function dict() {
    var all = global.I18N || {};
    return all[currentLang] || all.ko || {};
  }

  function t(key) {
    var d = dict();
    return Object.prototype.hasOwnProperty.call(d, key) ? d[key] : "";
  }

  function getLang() {
    return currentLang;
  }

  function detectLang() {
    var saved = null;
    try { saved = global.localStorage && localStorage.getItem(LANG_KEY); } catch (e) { saved = null; }
    if (saved === "ko" || saved === "en") return saved;
    var nav = global.navigator && (navigator.language || (navigator.languages && navigator.languages[0]));
    if (nav && String(nav).toLowerCase().indexOf("ko") === 0) return "ko";
    return nav ? "en" : "ko";
  }

  function applyLang(lang) {
    currentLang = lang === "en" ? "en" : "ko";
    var d = dict();
    var i;

    var nodes = document.querySelectorAll("[data-i18n]");
    for (i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var key = el.getAttribute("data-i18n");
      if (!Object.prototype.hasOwnProperty.call(d, key)) continue;
      var val = d[key];
      if (el.hasAttribute("data-i18n-html")) el.innerHTML = val;
      else el.textContent = val;
    }

    var phNodes = document.querySelectorAll("[data-i18n-ph]");
    for (i = 0; i < phNodes.length; i++) {
      var phEl = phNodes[i];
      var phKey = phEl.getAttribute("data-i18n-ph");
      if (Object.prototype.hasOwnProperty.call(d, phKey)) phEl.setAttribute("placeholder", d[phKey]);
    }

    var ariaNodes = document.querySelectorAll("[data-i18n-aria]");
    for (i = 0; i < ariaNodes.length; i++) {
      var aEl = ariaNodes[i];
      var aKey = aEl.getAttribute("data-i18n-aria");
      if (Object.prototype.hasOwnProperty.call(d, aKey)) aEl.setAttribute("aria-label", d[aKey]);
    }

    var titleKey = document.body && document.body.getAttribute("data-title-key");
    if (titleKey && d[titleKey]) document.title = d[titleKey];

    var descKey = document.body && document.body.getAttribute("data-desc-key");
    var descMeta = document.querySelector('meta[name="description"]');
    if (descKey && descMeta && d[descKey]) descMeta.setAttribute("content", d[descKey]);

    document.documentElement.setAttribute("lang", currentLang);
    document.documentElement.setAttribute("data-lang", currentLang);

    var buttons = document.querySelectorAll("[data-lang-btn]");
    for (i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      b.setAttribute("aria-pressed", b.getAttribute("data-lang-btn") === currentLang ? "true" : "false");
    }

    try { if (global.localStorage) localStorage.setItem(LANG_KEY, currentLang); } catch (e) { /* private mode */ }

    for (i = 0; i < langListeners.length; i++) {
      try { langListeners[i](currentLang); } catch (e) { /* keep other listeners alive */ }
    }
  }

  function onLangChange(fn) {
    if (typeof fn === "function") langListeners.push(fn);
  }

  function wireLangButtons() {
    var buttons = document.querySelectorAll("[data-lang-btn]");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener("click", function (ev) {
        var target = ev.currentTarget || ev.target;
        var lang = target.getAttribute("data-lang-btn");
        applyLang(lang);
      });
    }
  }

  /* ---------- url state (shareable calculations) ---------- */

  function saveState(params) {
    if (!global.history || !history.replaceState || !global.location) return;
    var keys = Object.keys(params);
    var qs = [];
    for (var i = 0; i < keys.length; i++) {
      var v = params[keys[i]];
      if (v === null || v === undefined || v === "") continue;
      qs.push(encodeURIComponent(keys[i]) + "=" + encodeURIComponent(v));
    }
    var url = location.pathname + (qs.length ? "?" + qs.join("&") : "");
    try { history.replaceState(null, "", url); } catch (e) { /* file:// */ }
  }

  function readState() {
    var out = {};
    if (!global.location || !location.search) return out;
    var qs = location.search.replace(/^\?/, "").split("&");
    for (var i = 0; i < qs.length; i++) {
      if (!qs[i]) continue;
      var pair = qs[i].split("=");
      out[decodeURIComponent(pair[0])] = decodeURIComponent((pair[1] || "").replace(/\+/g, " "));
    }
    return out;
  }


  /* ---------- mobile sticky summary ---------- */

  function miniResult(label, value) {
    var bar = byId("miniResult");
    if (!bar) return;
    var k = byId("miniResultLabel");
    var v = byId("miniResultValue");
    if (k) k.textContent = label;
    if (v) v.textContent = value;
    bar.setAttribute("aria-label", (label || "") + " " + (value || ""));
    bar.classList.add("is-on");
    if (document.body && document.body.classList) document.body.classList.add("has-mini");
  }

  function wireMiniResult() {
    var bar = byId("miniResult");
    if (!bar) return;
    bar.addEventListener("click", function () {
      var target = byId("resultValue");
      if (target && target.scrollIntoView) target.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  /* ---------- boot ---------- */

  function boot() {
    wireLangButtons();
    wireMiniResult();
    applyLang(detectLang());

    var navLinks = document.querySelectorAll(".nav a[data-nav]");
    var page = document.body ? document.body.getAttribute("data-page") : "";
    for (var i = 0; i < navLinks.length; i++) {
      if (navLinks[i].getAttribute("data-nav") === page) navLinks[i].setAttribute("aria-current", "page");
    }

    var yearEls = document.querySelectorAll("[data-year]");
    for (var j = 0; j < yearEls.length; j++) yearEls[j].textContent = String(new Date().getFullYear());
  }

  global.CK = {
    parseNum: parseNum,
    fmt: fmt,
    fmtDec: fmtDec,
    pct: pct,
    won: won,
    clamp: clamp,
    roundUpTo: roundUpTo,
    byId: byId,
    setText: setText,
    setHTML: setHTML,
    toggleClass: toggleClass,
    show: show,
    attachNumField: attachNumField,
    copy: copy,
    toast: toast,
    miniResult: miniResult,
    t: t,
    getLang: getLang,
    applyLang: applyLang,
    onLangChange: onLangChange,
    saveState: saveState,
    readState: readState,
    boot: boot
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})(typeof window !== "undefined" ? window : globalThis);
