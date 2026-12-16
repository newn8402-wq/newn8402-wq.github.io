/* =========================================================
   CalcKit — Threads 글자수·바이트 체크 로직
   Pure functions only (no DOM).

   Rules used (Meta for Developers, Threads posts API, checked 2026-12):
     · 텍스트 게시물은 500자 제한
     · 이모지는 UTF-8 바이트 수로 계산
     · 그 밖의 글자(한글·영문·숫자·공백·줄바꿈)는 1자
   그래서 "Threads 기준" = 글자(그래핌) 1개당 1, 이모지 덩어리는 UTF-8 바이트 수.
   ========================================================= */
(function (global) {
  "use strict";

  var LIMIT = 500;
  var TOPIC_MIN = 1;
  var TOPIC_MAX = 50;

  var hasPropEscapes = true;
  var PICTO_RE = null;
  var RI_RE = null;
  try {
    PICTO_RE = new RegExp("\\p{Extended_Pictographic}", "u");
    RI_RE = new RegExp("\\p{Regional_Indicator}", "u");
  } catch (e) {
    hasPropEscapes = false;
  }

  function codePoints(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        var d = str.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) {
          out.push(str.substr(i, 2));
          i++;
          continue;
        }
      }
      out.push(str.charAt(i));
    }
    return out;
  }

  function cpValue(ch) {
    return ch.codePointAt ? ch.codePointAt(0) : ch.charCodeAt(0);
  }

  function isRegional(cp) { return cp >= 0x1f1e6 && cp <= 0x1f1ff; }
  function isSkinTone(cp) { return cp >= 0x1f3fb && cp <= 0x1f3ff; }
  function isCombining(cp) {
    return (cp >= 0x0300 && cp <= 0x036f) || (cp >= 0x1ab0 && cp <= 0x1aff) ||
      (cp >= 0x1dc0 && cp <= 0x1dff) || (cp >= 0x20d0 && cp <= 0x20ff) ||
      (cp >= 0xfe20 && cp <= 0xfe2f);
  }
  function isVariationSelector(cp) { return cp === 0xfe0e || cp === 0xfe0f; }
  function isKeycap(cp) { return cp === 0x20e3; }
  function isTagChar(cp) { return cp >= 0xe0020 && cp <= 0xe007f; }
  function isZwj(cp) { return cp === 0x200d; }

  function isPictographic(ch) {
    if (PICTO_RE) return PICTO_RE.test(ch);
    var cp = cpValue(ch);
    return (cp >= 0x1f000 && cp <= 0x1faff) || (cp >= 0x2600 && cp <= 0x27bf) ||
      (cp >= 0x2b00 && cp <= 0x2bff) || (cp >= 0x2190 && cp <= 0x21ff) ||
      (cp >= 0x2300 && cp <= 0x23ff) || (cp >= 0x25a0 && cp <= 0x25ff) ||
      cp === 0x00a9 || cp === 0x00ae || cp === 0x2122 || cp === 0x203c || cp === 0x2049 ||
      cp === 0x2139 || cp === 0x3030 || cp === 0x303d || cp === 0x3297 || cp === 0x3299;
  }

  function isRegionalChar(ch) {
    if (RI_RE) return RI_RE.test(ch);
    return isRegional(cpValue(ch));
  }

  /* --- 그래핌(사람이 보는 글자) 단위로 나누기 --- */
  function graphemes(str) {
    var text = String(str == null ? "" : str);
    if (!text) return [];

    if (typeof Intl !== "undefined" && Intl && typeof Intl.Segmenter === "function") {
      try {
        var seg = new Intl.Segmenter("ko", { granularity: "grapheme" });
        var it = seg.segment(text);
        var list = [];
        var iter = it[Symbol.iterator]();
        var step = iter.next();
        while (!step.done) {
          list.push(step.value.segment);
          step = iter.next();
        }
        return list;
      } catch (e) {
        /* fall through to manual segmentation */
      }
    }
    return manualGraphemes(text);
  }

  function manualGraphemes(text) {
    var cps = codePoints(text);
    var out = [];
    var i = 0;
    while (i < cps.length) {
      var cluster = cps[i];
      var cp = cpValue(cps[i]);
      i++;
      /* CRLF */
      if (cp === 0x0d && i < cps.length && cpValue(cps[i]) === 0x0a) {
        cluster += cps[i];
        i++;
        out.push(cluster);
        continue;
      }
      /* 국가 국기: 지역 표시 문자 2개 */
      if (isRegional(cp) && i < cps.length && isRegional(cpValue(cps[i]))) {
        cluster += cps[i];
        i++;
      }
      /* 이모지 결합: ZWJ · 변형 선택자 · 피부색 · 키캡 · 태그 */
      var guard = 0;
      while (i < cps.length && guard++ < 32) {
        var next = cpValue(cps[i]);
        if (isZwj(next)) {
          cluster += cps[i];
          i++;
          if (i < cps.length) {
            cluster += cps[i];
            i++;
          }
          continue;
        }
        if (isVariationSelector(next) || isSkinTone(next) || isKeycap(next) || isTagChar(next) || isCombining(next)) {
          cluster += cps[i];
          i++;
          continue;
        }
        break;
      }
      out.push(cluster);
    }
    return out;
  }

  /* --- 이모지 덩어리인가 --- */
  function isEmojiCluster(cluster) {
    var cps = codePoints(cluster);
    if (!cps.length) return false;
    for (var i = 0; i < cps.length; i++) {
      var cp = cpValue(cps[i]);
      if (isRegional(cp) || isKeycap(cp) || isVariationSelector(cp)) return true;
      if (isPictographic(cps[i])) return true;
    }
    return false;
  }

  /* --- UTF-8 바이트 수 --- */
  function utf8Length(str) {
    var cps = codePoints(str);
    var total = 0;
    for (var i = 0; i < cps.length; i++) {
      var cp = cpValue(cps[i]);
      if (cp < 0x80) total += 1;
      else if (cp < 0x800) total += 2;
      else if (cp < 0x10000) total += 3;
      else total += 4;
    }
    return total;
  }

  function clusterCost(cluster) {
    return isEmojiCluster(cluster) ? utf8Length(cluster) : 1;
  }

  function threadsCount(str) {
    var list = graphemes(str);
    var total = 0;
    for (var i = 0; i < list.length; i++) total += clusterCost(list[i]);
    return total;
  }

  function countNonSpace(str) {
    var list = graphemes(str);
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\u00a0" || c === "\u3000") continue;
      total += clusterCost(c);
    }
    return total;
  }

  function words(str) {
    var trimmed = String(str || "").trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }

  function lineCount(str) {
    if (!str) return 0;
    var normalized = String(str).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    return normalized.split("\n").length;
  }

  function countMatches(str, re) {
    var m = String(str || "").match(re);
    return m ? m.length : 0;
  }

  function analyze(text, opts) {
    var str = String(text == null ? "" : text);
    var o = opts || {};
    var limit = o.limit || LIMIT;
    var list = graphemes(str);
    var used = 0;
    var emojiMap = {};
    var emojiOrder = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var cost = clusterCost(c);
      used += cost;
      if (isEmojiCluster(c)) {
        if (!Object.prototype.hasOwnProperty.call(emojiMap, c)) {
          emojiMap[c] = { glyph: c, count: 0, bytes: utf8Length(c) };
          emojiOrder.push(c);
        }
        emojiMap[c].count += 1;
      }
    }

    var emoji = [];
    for (var j = 0; j < emojiOrder.length; j++) emoji.push(emojiMap[emojiOrder[j]]);
    var emojiTotal = 0;
    for (var k = 0; k < emoji.length; k++) emojiTotal += emoji[k].count;

    var topicTag = String(o.topicTag == null ? "" : o.topicTag).trim();
    var topicTagBody = topicTag.replace(/^#/, "");
    /* 스레드 토픽 태그: 1~50자, 마침표(.)와 & 는 사용할 수 없음. 띄어쓰기는 허용됩니다. */
    var topicTagValid = topicTagBody.length >= TOPIC_MIN && topicTagBody.length <= TOPIC_MAX &&
      !/[.&]/.test(topicTagBody);

    var remaining = limit - used;
    var status = used > limit ? "over" : used > limit * 0.94 ? "warn" : "ok";

    return {
      isEmpty: str.length === 0,
      limit: limit,
      used: used,
      remaining: remaining,
      percent: limit > 0 ? Math.min(100, (used / limit) * 100) : 0,
      status: status,
      graphemes: list.length,
      codePoints: codePoints(str).length,
      utf16: str.length,
      utf8Bytes: utf8Length(str),
      nonSpace: countNonSpace(str),
      words: words(str),
      lines: lineCount(str),
      links: countMatches(str, /https?:\/\/[^\s]+/g),
      mentions: countMatches(str, /(^|[^A-Za-z0-9._%+-])@[A-Za-z0-9._]+/g),
      hashtags: countMatches(str, /(^|\s)#[^\s#]+/g),
      emoji: emoji,
      emojiCount: emojiTotal,
      emojiBytes: emoji.length ? used - (list.length - emojiTotal) : 0,
      topicTag: topicTag,
      topicTagLength: topicTagBody.length,
      topicTagValid: topicTag ? topicTagValid : null,
      clipped: remaining < 0 ? str : ""
    };
  }

  /* --- 500자 넘을 때 게시물 나누기 --- */
  function splitToPosts(text, limit) {
    var max = limit || LIMIT;
    var rest = String(text == null ? "" : text);
    var out = [];
    var guard = 0;
    while (rest.length && guard++ < 80) {
      if (threadsCount(rest) <= max) {
        out.push(rest.replace(/\s+$/, ""));
        break;
      }
      var list = graphemes(rest);
      var acc = 0;
      var pos = 0;
      var lastSpace = 0;
      var lastSentence = 0;
      var hardCut = 0;
      for (var i = 0; i < list.length; i++) {
        var cost = clusterCost(list[i]);
        if (acc + cost > max) break;
        acc += cost;
        pos += list[i].length;
        hardCut = pos;
        if (/[.!?。！？…]/.test(list[i])) lastSentence = pos;
        else if (/[\s]/.test(list[i])) lastSpace = pos;
      }
      var cut = hardCut;
      if (lastSentence > max * 0.35) cut = lastSentence;
      else if (lastSpace > 0) cut = lastSpace;
      if (cut <= 0) cut = pos;
      var piece = rest.slice(0, cut).replace(/\s+$/, "");
      if (!piece) break;
      out.push(piece);
      rest = rest.slice(cut).replace(/^\s+/, "");
    }
    return out;
  }

  var api = {
    LIMIT: LIMIT,
    TOPIC_MIN: TOPIC_MIN,
    TOPIC_MAX: TOPIC_MAX,
    graphemes: graphemes,
    isEmojiCluster: isEmojiCluster,
    utf8Length: utf8Length,
    clusterCost: clusterCost,
    threadsCount: threadsCount,
    analyze: analyze,
    splitToPosts: splitToPosts
  };

  global.CalcThreads = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
