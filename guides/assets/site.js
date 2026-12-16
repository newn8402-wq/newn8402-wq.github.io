/* CalcKit Guides — 최소 스크립트 (외부 요청 0건)
   - 본문 스크롤에 맞춰 목차 하이라이트
   - '링크 복사' 버튼
   자바스크립트가 없어도 목차·본문·링크는 모두 동작한다. */
(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  /* ---------- TOC scroll-spy ---------- */
  function initToc() {
    var toc = document.querySelector("[data-toc]");
    if (!toc) return;
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    if (!links.length) return;

    var heads = links
      .map(function (a) {
        var id = decodeURIComponent(a.getAttribute("href").slice(1));
        var el = document.getElementById(id);
        return el ? { link: a, el: el } : null;
      })
      .filter(Boolean);
    if (!heads.length) return;

    function setActive(active) {
      links.forEach(function (a) { a.classList.remove("is-active"); });
      if (active) active.classList.add("is-active");
    }

    if ("IntersectionObserver" in window) {
      var current = null;
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (e) {
            if (e.isIntersecting) current = e.target;
          });
          var hit = heads.filter(function (h) { return h.el === current; })[0];
          if (hit) setActive(hit.link);
        },
        { rootMargin: "-84px 0px -70% 0px", threshold: 0 }
      );
      heads.forEach(function (h) { io.observe(h.el); });
    }

    /* 스크롤 진행률 */
    var prog = toc.querySelector("[data-toc-progress]");
    if (prog) {
      var article = document.querySelector(".prose");
      var update = function () {
        if (!article) return;
        var top = article.getBoundingClientRect().top + window.pageYOffset;
        var total = article.offsetHeight;
        var seen = window.pageYOffset + window.innerHeight - 120 - top;
        var pct = Math.max(0, Math.min(100, Math.round((seen / total) * 100)));
        prog.textContent = "읽은 분량 " + pct + "%";
      };
      window.addEventListener("scroll", update, { passive: true });
      window.addEventListener("resize", update);
      update();
    }
  }

  /* ---------- copy link ---------- */
  function toast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("is-on");
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove("is-on"); }, 1800);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    return Promise.resolve();
  }

  function initCopy() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest("[data-copy-link]") : null;
      if (!btn) return;
      e.preventDefault();
      copyText(window.location.href).then(function () { toast("링크를 복사했습니다"); });
    });
  }

  onReady(function () {
    initToc();
    initCopy();
  });
})();
