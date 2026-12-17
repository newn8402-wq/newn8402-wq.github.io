/* =========================================================
   CalcKit — QR 코드 생성기 (순수 JS, 외부 라이브러리 없음)
   byte 모드 / 버전 1~10 / 오류정정 L·M·Q·H / 마스크 8종 자동 선택

   참고한 표준: ISO/IEC 18004 (QR Code Model 2)
     · RS 블록 표: 버전·오류정정별 (ec 코드워드 수, 블록 수, 블록당 데이터 코드워드 수)
     · 형식 정보 BCH(15,5) 생성다항식 0x537, 마스크 0x5412
     · 버전 정보 BCH(18,6) 생성다항식 0x1F25
   ========================================================= */
(function (global) {
  "use strict";

  /* ---------- GF(256) ---------- */
  var GF_EXP = new Array(512);
  var GF_LOG = new Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) GF_EXP[j] = GF_EXP[j - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  /* ---------- RS 오류정정 ---------- */
  function generatorPoly(degree) {
    var poly = [1];
    for (var i = 0; i < degree; i++) {
      var next = new Array(poly.length + 1);
      for (var k = 0; k < next.length; k++) next[k] = 0;
      for (var j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, degree) {
    var gen = generatorPoly(degree);
    var res = new Array(data.length + degree);
    var i, j;
    for (i = 0; i < data.length; i++) res[i] = data[i];
    for (i = data.length; i < res.length; i++) res[i] = 0;
    for (i = 0; i < data.length; i++) {
      var factor = res[i];
      if (factor !== 0) {
        for (j = 1; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return res.slice(data.length);
  }

  /* ---------- 버전·오류정정 표 (버전 1~10) ---------- */
  /* [ecPerBlock, blocks1, data1, blocks2, data2] */
  var TABLE = {
    1: {
      L: [7, 1, 19, 0, 0], M: [10, 1, 16, 0, 0], Q: [13, 1, 13, 0, 0], H: [17, 1, 9, 0, 0]
    },
    2: {
      L: [10, 1, 34, 0, 0], M: [16, 1, 28, 0, 0], Q: [22, 1, 22, 0, 0], H: [28, 1, 16, 0, 0]
    },
    3: {
      L: [15, 1, 55, 0, 0], M: [26, 1, 44, 0, 0], Q: [18, 2, 17, 0, 0], H: [22, 2, 13, 0, 0]
    },
    4: {
      L: [20, 1, 80, 0, 0], M: [18, 2, 32, 0, 0], Q: [26, 2, 24, 0, 0], H: [16, 4, 9, 0, 0]
    },
    5: {
      L: [26, 1, 108, 0, 0], M: [24, 2, 43, 0, 0], Q: [18, 2, 15, 2, 16], H: [22, 2, 11, 2, 12]
    },
    6: {
      L: [18, 2, 68, 0, 0], M: [16, 4, 27, 0, 0], Q: [24, 4, 19, 0, 0], H: [28, 4, 15, 0, 0]
    },
    7: {
      L: [20, 2, 78, 0, 0], M: [18, 4, 31, 0, 0], Q: [18, 2, 14, 4, 15], H: [26, 4, 13, 1, 14]
    },
    8: {
      L: [24, 2, 97, 0, 0], M: [22, 2, 38, 2, 39], Q: [22, 4, 18, 2, 19], H: [26, 4, 14, 2, 15]
    },
    9: {
      L: [30, 2, 116, 0, 0], M: [22, 3, 36, 2, 37], Q: [20, 4, 16, 4, 17], H: [24, 4, 12, 4, 13]
    },
    10: {
      L: [18, 2, 68, 2, 69], M: [26, 4, 43, 1, 44], Q: [24, 6, 19, 2, 20], H: [28, 6, 15, 2, 16]
    }
  };

  var ALIGN = {
    1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30],
    6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50]
  };

  var EC_BITS = { L: 1, M: 0, Q: 3, H: 2 };   /* 형식 정보에 들어가는 2비트 값 */
  var EC_NAMES = ["L", "M", "Q", "H"];
  var MAX_VERSION = 10;

  function spec(version, ec) {
    var t = TABLE[version];
    if (!t) return null;
    var row = t[ec];
    if (!row) return null;
    return {
      ecPerBlock: row[0],
      blocks1: row[1],
      data1: row[2],
      blocks2: row[3],
      data2: row[4],
      dataCodewords: row[1] * row[2] + row[3] * row[4]
    };
  }

  /* ---------- UTF-8 ---------- */
  function utf8Bytes(text) {
    var out = [];
    var s = String(text == null ? "" : text);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          var cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
          i++;
        } else {
          out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        }
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return out;
  }

  function byteLength(text) {
    return utf8Bytes(text).length;
  }

  /* 텍스트를 넣을 수 있는 가장 작은 버전 */
  function pickVersion(textOrBytes, ec) {
    var len = typeof textOrBytes === "number" ? textOrBytes : byteLength(textOrBytes);
    for (var v = 1; v <= MAX_VERSION; v++) {
      var sp = spec(v, ec);
      if (!sp) continue;
      var ccBits = v < 10 ? 8 : 16;
      var need = 4 + ccBits + len * 8;
      if (need <= sp.dataCodewords * 8) return v;
    }
    return null;
  }

  /* ---------- 데이터 코드워드 ---------- */
  function buildDataCodewords(bytes, version, ec) {
    var sp = spec(version, ec);
    var bits = [];
    function push(value, length) {
      for (var i = length - 1; i >= 0; i--) bits.push((value >> i) & 1);
    }
    push(0x4, 4);                                  /* byte 모드 */
    push(bytes.length, version < 10 ? 8 : 16);
    for (var i = 0; i < bytes.length; i++) push(bytes[i], 8);

    var capacityBits = sp.dataCodewords * 8;
    var terminator = Math.min(4, capacityBits - bits.length);
    for (var t = 0; t < terminator; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    var codewords = [];
    for (var b = 0; b < bits.length; b += 8) {
      var byteVal = 0;
      for (var k = 0; k < 8; k++) byteVal = (byteVal << 1) | bits[b + k];
      codewords.push(byteVal);
    }
    var pad = [0xec, 0x11];
    var p = 0;
    while (codewords.length < sp.dataCodewords) {
      codewords.push(pad[p % 2]);
      p++;
    }
    return codewords;
  }

  /* 블록 분할 + RS + 인터리브 */
  function buildFinalCodewords(dataCodewords, version, ec) {
    var sp = spec(version, ec);
    var blocks = [];
    var pos = 0;
    var i;
    for (i = 0; i < sp.blocks1; i++) {
      blocks.push(dataCodewords.slice(pos, pos + sp.data1));
      pos += sp.data1;
    }
    for (i = 0; i < sp.blocks2; i++) {
      blocks.push(dataCodewords.slice(pos, pos + sp.data2));
      pos += sp.data2;
    }

    var ecBlocks = [];
    for (i = 0; i < blocks.length; i++) ecBlocks.push(rsRemainder(blocks[i], sp.ecPerBlock));

    var out = [];
    var maxLen = 0;
    for (i = 0; i < blocks.length; i++) maxLen = Math.max(maxLen, blocks[i].length);
    for (var c = 0; c < maxLen; c++) {
      for (i = 0; i < blocks.length; i++) {
        if (c < blocks[i].length) out.push(blocks[i][c]);
      }
    }
    for (var e = 0; e < sp.ecPerBlock; e++) {
      for (i = 0; i < ecBlocks.length; i++) out.push(ecBlocks[i][e]);
    }
    return out;
  }

  /* ---------- 행렬 ---------- */
  function QrMatrix(version, ec) {
    this.version = version;
    this.ec = ec;
    this.size = version * 4 + 17;
    this.modules = [];
    this.isFunction = [];
    for (var y = 0; y < this.size; y++) {
      var row = [];
      var frow = [];
      for (var x = 0; x < this.size; x++) {
        row.push(0);
        frow.push(false);
      }
      this.modules.push(row);
      this.isFunction.push(frow);
    }
  }

  QrMatrix.prototype.set = function (x, y, dark) {
    this.modules[y][x] = dark ? 1 : 0;
    this.isFunction[y][x] = true;
  };

  QrMatrix.prototype.drawFinder = function (cx, cy) {
    var size = this.size;
    for (var dy = -4; dy <= 4; dy++) {
      for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy));
        var x = cx + dx;
        var y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) {
          this.set(x, y, dist !== 2 && dist !== 4);
        }
      }
    }
  };

  QrMatrix.prototype.drawAlignment = function (cx, cy) {
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        this.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  };

  QrMatrix.prototype.drawFunctionPatterns = function () {
    var size = this.size;
    var i, j;
    for (i = 0; i < size; i++) {
      this.set(6, i, i % 2 === 0);
      this.set(i, 6, i % 2 === 0);
    }
    this.drawFinder(3, 3);
    this.drawFinder(size - 4, 3);
    this.drawFinder(3, size - 4);

    var pos = ALIGN[this.version] || [];
    for (i = 0; i < pos.length; i++) {
      for (j = 0; j < pos.length; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === pos.length - 1) || (i === pos.length - 1 && j === 0)) continue;
        this.drawAlignment(pos[i], pos[j]);
      }
    }

    /* 형식 정보 영역을 미리 예약 (값은 마스크 확정 후 다시 그림) */
    this.drawFormatBits(0);
    this.drawVersion();
  };

  function getBit(x, i) {
    return ((x >> i) & 1) !== 0;
  }

  QrMatrix.prototype.drawFormatBits = function (mask) {
    var size = this.size;
    var data = (EC_BITS[this.ec] << 3) | mask;
    var rem = data;
    for (var i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    var bits = ((data << 10) | rem) ^ 0x5412;

    for (var a = 0; a <= 5; a++) this.set(8, a, getBit(bits, a));
    this.set(8, 7, getBit(bits, 6));
    this.set(8, 8, getBit(bits, 7));
    this.set(7, 8, getBit(bits, 8));
    for (var b = 9; b < 15; b++) this.set(14 - b, 8, getBit(bits, b));

    for (var c = 0; c < 8; c++) this.set(size - 1 - c, 8, getBit(bits, c));
    for (var d = 8; d < 15; d++) this.set(8, size - 15 + d, getBit(bits, d));
    this.set(8, size - 8, true);   /* dark module */
  };

  QrMatrix.prototype.drawVersion = function () {
    if (this.version < 7) return;
    var size = this.size;
    var rem = this.version;
    for (var i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    var bits = (this.version << 12) | rem;
    for (var b = 0; b < 18; b++) {
      var bit = getBit(bits, b);
      var a = size - 11 + (b % 3);
      var c = Math.floor(b / 3);
      this.set(a, c, bit);
      this.set(c, a, bit);
    }
  };

  QrMatrix.prototype.drawCodewords = function (codewords) {
    var size = this.size;
    var totalBits = codewords.length * 8;
    var i = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j = 0; j < 2; j++) {
          var x = right - j;
          var upward = ((right + 1) & 2) === 0;
          var y = upward ? size - 1 - vert : vert;
          if (!this.isFunction[y][x] && i < totalBits) {
            this.modules[y][x] = getBit(codewords[i >> 3], 7 - (i & 7)) ? 1 : 0;
            i++;
          }
        }
      }
    }
  };

  QrMatrix.prototype.maskCondition = function (mask, x, y) {
    switch (mask) {
      case 0: return (x + y) % 2 === 0;
      case 1: return y % 2 === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
      case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
      case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
      case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      default: return false;
    }
  };

  QrMatrix.prototype.applyMask = function (mask) {
    for (var y = 0; y < this.size; y++) {
      for (var x = 0; x < this.size; x++) {
        if (!this.isFunction[y][x] && this.maskCondition(mask, x, y)) {
          this.modules[y][x] ^= 1;
        }
      }
    }
  };

  /* 마스크 평가 점수 (ISO/IEC 18004 §8.8.2) — 낮을수록 좋음 */
  QrMatrix.prototype.penalty = function () {
    var size = this.size;
    var m = this.modules;
    var score = 0;
    var x, y, run, color, i;

    /* 규칙 1: 같은 색 5칸 이상 */
    for (y = 0; y < size; y++) {
      run = 1;
      color = m[y][0];
      for (x = 1; x < size; x++) {
        if (m[y][x] === color) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          color = m[y][x];
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (x = 0; x < size; x++) {
      run = 1;
      color = m[0][x];
      for (y = 1; y < size; y++) {
        if (m[y][x] === color) {
          run++;
        } else {
          if (run >= 5) score += 3 + (run - 5);
          color = m[y][x];
          run = 1;
        }
      }
      if (run >= 5) score += 3 + (run - 5);
    }

    /* 규칙 2: 2×2 같은 색 블록 */
    for (y = 0; y < size - 1; y++) {
      for (x = 0; x < size - 1; x++) {
        var c = m[y][x];
        if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) score += 3;
      }
    }

    /* 규칙 3: 파인더 모양과 같은 1:1:3:1:1 패턴 */
    var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function matches(arr, start, pat) {
      for (var k = 0; k < pat.length; k++) {
        if (arr[start + k] !== pat[k]) return false;
      }
      return true;
    }
    for (y = 0; y < size; y++) {
      for (x = 0; x <= size - 11; x++) {
        var rowSlice = [];
        for (i = 0; i < 11; i++) rowSlice.push(m[y][x + i]);
        if (matches(rowSlice, 0, pat1) || matches(rowSlice, 0, pat2)) score += 40;
      }
    }
    for (x = 0; x < size; x++) {
      for (y = 0; y <= size - 11; y++) {
        var colSlice = [];
        for (i = 0; i < 11; i++) colSlice.push(m[y + i][x]);
        if (matches(colSlice, 0, pat1) || matches(colSlice, 0, pat2)) score += 40;
      }
    }

    /* 규칙 4: 검은 칸 비율 */
    var dark = 0;
    for (y = 0; y < size; y++) {
      for (x = 0; x < size; x++) dark += m[y][x];
    }
    var total = size * size;
    var percent = (dark * 100) / total;
    var k5 = Math.floor(Math.abs(percent - 50) / 5);
    score += k5 * 10;

    return score;
  };

  QrMatrix.prototype.clone = function () {
    var copy = new QrMatrix(this.version, this.ec);
    for (var y = 0; y < this.size; y++) {
      for (var x = 0; x < this.size; x++) {
        copy.modules[y][x] = this.modules[y][x];
        copy.isFunction[y][x] = this.isFunction[y][x];
      }
    }
    return copy;
  };

  /* ---------- 공개 API ---------- */
  /**
   * @param {string} text
   * @param {Object} opts { ec:'L'|'M'|'Q'|'H', version:1~10, mask:0~7 }
   * @returns {{size:number, modules:number[][], version:number, ec:string, mask:number, bytes:number}}
   */
  function encode(text, opts) {
    var o = opts || {};
    var ec = EC_NAMES.indexOf(o.ec) >= 0 ? o.ec : "M";
    var bytes = utf8Bytes(text);
    var version = o.version && TABLE[o.version] ? o.version : pickVersion(bytes.length, ec);
    if (!version) throw new Error("QR_TOO_LONG");
    var sp = spec(version, ec);
    var ccBits = version < 10 ? 8 : 16;
    if (4 + ccBits + bytes.length * 8 > sp.dataCodewords * 8) throw new Error("QR_TOO_LONG");

    var dataCodewords = buildDataCodewords(bytes, version, ec);
    var finalCodewords = buildFinalCodewords(dataCodewords, version, ec);

    var base = new QrMatrix(version, ec);
    base.drawFunctionPatterns();
    base.drawCodewords(finalCodewords);

    var chosen = typeof o.mask === "number" ? o.mask : -1;
    var best = null;
    var bestScore = Infinity;
    var limit = chosen >= 0 ? chosen + 1 : 8;
    for (var mask = chosen >= 0 ? chosen : 0; mask < limit; mask++) {
      var candidate = base.clone();
      candidate.applyMask(mask);
      candidate.drawFormatBits(mask);
      var score = candidate.penalty();
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
        best.maskValue = mask;
      }
    }
    best.mask = best.maskValue;

    return {
      size: best.size,
      modules: best.modules,
      version: version,
      ec: ec,
      mask: best.mask,
      bytes: bytes.length,
      text: String(text == null ? "" : text)
    };
  }

  /* 데이터 용량(바이트) 안내 */
  function capacity(version, ec) {
    var sp = spec(version, ec);
    if (!sp) return 0;
    var ccBits = version < 10 ? 8 : 16;
    return Math.floor((sp.dataCodewords * 8 - 4 - ccBits) / 8);
  }

  var api = {
    EC_NAMES: EC_NAMES,
    MAX_VERSION: MAX_VERSION,
    utf8Bytes: utf8Bytes,
    byteLength: byteLength,
    pickVersion: pickVersion,
    capacity: capacity,
    spec: spec,
    encode: encode,
    rsRemainder: rsRemainder
  };

  global.CalcQr = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
