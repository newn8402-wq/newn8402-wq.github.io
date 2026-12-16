/* =========================================================
   CalcKit — Threads 글자수 체크기 페이지 UI
   계산 로직은 assets/calc-threads.js (CalcThreads) 사용
   ========================================================= */
(function (global) {
  "use strict";

  var CK = global.CK;
  var Calc = global.CalcThreads;

  var EXAMPLES = {
    ko: "프리랜서 3.3% 원천징수,\n5월에 얼마나 돌려받는지 계산해 보셨나요? 🎉\n\n매출 3,000만 원 · 경비율 60%면 답이 달라집니다.\n👉 https://newninja6.gumroad.com",
    en: "Freelancers: how much of your 3.3% withholding\ncomes back in May? 🎉\n\nOn ₩30M of revenue with 60% expenses, the answer changes.\n👉 https://newninja6.gumroad.com"
  };

  function $(id) { return document.getElementById(id); }

  function setCounter(id, value) {
    var el = $(id);
    if (el) el.textContent = String(value);
  }

  function renderEmoji(info) {
    var box = $("emojiList");
    if (!box) return;
    if (!info.emoji.length) {
      box.innerHTML = "<div class=\"emoji-list__row emoji-list__row--none\">" + CK.t("threads.emoji.none") + "</div>";
      return;
    }
    var html = "";
    for (var i = 0; i < info.emoji.length; i++) {
      var e = info.emoji[i];
      html += "<div class=\"emoji-list__row\">" +
        "<span class=\"emoji-list__glyph\">" + e.glyph + "</span>" +
        "<span class=\"emoji-list__meta\">" + CK.t("threads.emoji.count").replace("{n}", e.count) + " · UTF-8 " + e.bytes + "B</span>" +
        "<span class=\"emoji-list__cost\">" + (e.bytes * e.count) + CK.t("threads.emoji.byte").replace("{n}", "") + "</span>" +
        "</div>";
    }
    box.innerHTML = html;
  }

  function renderHooks() {
    var box = $("hookList");
    if (!box) return;
    var hooks = CK.t("threads.hooks");
    if (!hooks || !hooks.length) return;
    var html = "";
    for (var i = 0; i < hooks.length; i++) {
      html += "<div class=\"hook\">" +
        "<div class=\"hook__head\"><span class=\"hook__name\">" + hooks[i].name + "</span></div>" +
        "<p class=\"hook__text\">" + hooks[i].text + "</p>" +
        "<div class=\"hook__actions\">" +
        "<button type=\"button\" class=\"btn btn--sm\" data-hook-copy=\"" + i + "\">" + CK.t("threads.hooks.copy") + "</button>" +
        "<button type=\"button\" class=\"btn btn--sm btn--ghost\" data-hook-use=\"" + i + "\">" + CK.t("threads.hooks.use") + "</button>" +
        "</div></div>";
    }
    box.innerHTML = html;
  }

  function currentText() {
    var ed = $("editor");
    return ed ? ed.value : "";
  }

  function update() {
    var text = currentText();
    var topicInput = $("topicInput");
    var info = Calc.analyze(text, { topicTag: topicInput ? topicInput.value : "" });

    /* 배지 & 게이지 */
    var badge = $("editorBadge");
    if (badge) {
      badge.textContent = info.remaining >= 0
        ? CK.t("threads.badge.remain").replace("{n}", CK.fmt(info.remaining))
        : CK.t("threads.badge.over").replace("{n}", CK.fmt(Math.abs(info.remaining)));
      badge.classList.remove("is-warn", "is-over");
      if (info.status === "over") badge.classList.add("is-over");
      else if (info.status === "warn") badge.classList.add("is-warn");
    }
    var fill = $("gaugeFill");
    if (fill) {
      fill.style.width = Math.min(100, info.percent).toFixed(2) + "%";
      fill.classList.remove("is-warn", "is-over");
      if (info.status === "over") fill.classList.add("is-over");
      else if (info.status === "warn") fill.classList.add("is-warn");
    }
    var statusEl = $("statusBadge");
    if (statusEl) {
      statusEl.textContent = CK.t("threads.status." + info.status);
      statusEl.className = "notice" + (info.status === "over" ? " notice--danger" : info.status === "warn" ? " notice--warn" : "");
      statusEl.innerHTML = "<span class=\"notice__icon\" aria-hidden=\"true\">" + (info.status === "ok" ? "✓" : "!") + "</span><span>" +
        CK.t("threads.status." + info.status) + " · " + CK.fmt(info.used) + " / " + CK.fmt(info.limit) + "</span>";
    }

    /* 카운터 */
    setCounter("cThreads", info.used);
    setCounter("cGraphemes", info.graphemes);
    setCounter("cCodePoints", info.codePoints);
    setCounter("cUtf16", info.utf16);
    setCounter("cBytes", info.utf8Bytes);
    setCounter("cNonSpace", info.nonSpace);
    setCounter("cWords", info.words);
    setCounter("cLines", info.lines);
    setCounter("cLinks", info.links);
    setCounter("cEmoji", info.emojiCount);

    renderEmoji(info);
    renderTopic(info);
    syncUrl();
  }

  function renderTopic(info) {
    var status = $("topicStatus");
    if (!status) return;
    if (!info.topicTag) {
      status.textContent = CK.t("threads.topic.empty");
      status.className = "field__hint";
      return;
    }
    if (info.topicTagValid) {
      status.textContent = CK.t("threads.topic.ok").replace("{n}", info.topicTagLength);
      status.className = "field__hint";
      status.style.color = "var(--accent-ink)";
    } else {
      var reason;
      if (/[.&]/.test(info.topicTag.replace(/^#/, ""))) reason = CK.t("threads.topic.reason.char");
      else reason = CK.t("threads.topic.reason.length").replace("{n}", info.topicTagLength);
      status.textContent = CK.t("threads.topic.bad").replace("{reason}", reason);
      status.className = "field__hint";
      status.style.color = "var(--danger)";
    }
  }

  function split() {
    var text = currentText();
    var parts = Calc.splitToPosts(text, Calc.LIMIT);
    var box = $("splitList");
    var section = $("splitSection");
    if (!box || !section) return;
    if (parts.length <= 1) {
      box.innerHTML = "<p class=\"fineprint\">" + CK.t("threads.split.none") + "</p>";
      section.removeAttribute("hidden");
      return;
    }
    box.innerHTML = "";
    for (var i = 0; i < parts.length; i++) {
      var card = document.createElement("div");
      card.className = "hook";
      var head = document.createElement("div");
      head.className = "hook__head";
      var name = document.createElement("span");
      name.className = "hook__name";
      name.textContent = CK.t("threads.split.part").replace("{i}", i + 1).replace("{total}", parts.length);
      var meta = document.createElement("span");
      meta.className = "small muted";
      meta.textContent = CK.fmt(Calc.threadsCount(parts[i])) + " / " + Calc.LIMIT;
      head.appendChild(name);
      head.appendChild(meta);
      var body = document.createElement("p");
      body.className = "hook__text";
      body.textContent = parts[i];
      var actions = document.createElement("div");
      actions.className = "hook__actions";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn--sm";
      btn.textContent = CK.t("threads.split.copy");
      (function (value) {
        btn.addEventListener("click", function () {
          CK.copy(value).then(function (ok) { CK.toast(CK.t(ok ? "ui.copied" : "ui.copyFailed")); });
        });
      })(parts[i]);
      actions.appendChild(btn);
      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(actions);
      box.appendChild(card);
    }
    section.removeAttribute("hidden");
  }

  function clearAll() {
    var ed = $("editor");
    if (ed) ed.value = "";
    update();
    if (ed && ed.focus) ed.focus();
  }

  function loadExample() {
    var ed = $("editor");
    if (!ed) return;
    ed.value = EXAMPLES[CK.getLang()] || EXAMPLES.ko;
    update();
  }

  function syncUrl() {
    var text = currentText();
    if (text && text.length > 300) {
      /* 긴 본문은 주소에 담지 않습니다. */
      CK.saveState({ t: "" });
      return;
    }
    CK.saveState({ t: text });
  }

  function loadFromUrl() {
    var q = CK.readState();
    var ed = $("editor");
    if (!ed) return;
    if (q.t) ed.value = q.t;
  }

  function wire() {
    var ed = $("editor");
    if (ed) {
      ed.addEventListener("input", update);
      ed.addEventListener("change", update);
      ed.addEventListener("compositionend", update);
    }
    var topic = $("topicInput");
    if (topic) {
      topic.addEventListener("input", update);
      topic.addEventListener("change", update);
    }
    var copyBtn = $("copyBtn");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      CK.copy(currentText()).then(function (ok) { CK.toast(CK.t(ok ? "ui.copied" : "ui.copyFailed")); });
    });
    var clearBtn = $("clearBtn");
    if (clearBtn) clearBtn.addEventListener("click", clearAll);
    var exampleBtn = $("exampleBtn");
    if (exampleBtn) exampleBtn.addEventListener("click", loadExample);
    var splitBtn = $("splitBtn");
    if (splitBtn) splitBtn.addEventListener("click", split);

    var hookBox = $("hookList");
    if (hookBox) {
      hookBox.addEventListener("click", function (ev) {
        var target = ev.target;
        while (target && target !== hookBox && !target.getAttribute) target = target.parentNode;
        if (!target || !target.getAttribute) return;
        var copyIdx = target.getAttribute("data-hook-copy");
        var useIdx = target.getAttribute("data-hook-use");
        var hooks = CK.t("threads.hooks") || [];
        if (copyIdx !== null && copyIdx !== undefined && copyIdx !== "") {
          var hook = hooks[parseInt(copyIdx, 10)];
          if (hook) CK.copy(hook.text).then(function (ok) { CK.toast(CK.t(ok ? "threads.hooks.copied" : "ui.copyFailed")); });
        } else if (useIdx !== null && useIdx !== undefined && useIdx !== "") {
          var h = hooks[parseInt(useIdx, 10)];
          var editor = $("editor");
          if (h && editor) {
            editor.value = h.text;
            update();
            if (editor.focus) editor.focus();
          }
        }
      });
    }

    CK.onLangChange(function () {
      renderHooks();
      update();
    });
  }

  function init() {
    loadFromUrl();
    renderHooks();
    wire();
    update();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  global.CalcKitThreads = { update: update };
})(typeof window !== "undefined" ? window : globalThis);
