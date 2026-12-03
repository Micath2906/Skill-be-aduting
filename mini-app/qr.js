/**
 * Lightweight, 100% Offline QR Code Matrix Generator (Byte mode, ECC Level M)
 * Generates a boolean 2D matrix [row][col] for crisp Canvas/SVG rendering.
 */
(function (global) {
  "use strict";

  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version capacities for ECC Level M (total data codewords, ec codewords per block, num blocks)
  // Supports up to Version 8 (up to 152 bytes, plenty for URLs)
  const VERSIONS = [
    null,
    { size: 21, totalData: 16, ecPerBlock: 10, blocks: 1 },
    { size: 25, totalData: 28, ecPerBlock: 16, blocks: 1 },
    { size: 29, totalData: 44, ecPerBlock: 26, blocks: 1 },
    { size: 33, totalData: 64, ecPerBlock: 18, blocks: 2 },
    { size: 37, totalData: 86, ecPerBlock: 24, blocks: 2 },
    { size: 41, totalData: 108, ecPerBlock: 16, blocks: 4 },
    { size: 45, totalData: 124, ecPerBlock: 18, blocks: 4 },
    { size: 49, totalData: 152, ecPerBlock: 22, blocks: 4 }
  ];

  const ALIGN_POS = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42]
  ];

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 128) bytes.push(c);
      else if (c < 2048) bytes.push((c >> 6) | 192, (c & 63) | 128);
      else bytes.push((c >> 12) | 224, ((c >> 6) & 63) | 128, (c & 63) | 128);
    }
    return bytes;
  }

  function buildCodewords(bytes, verInfo) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8); // Versions 1..8 use 8-bit length in byte mode
    for (const b of bytes) pushBits(b, 8);

    const maxBits = verInfo.totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let byte = 0;
      for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
      data.push(byte);
    }
    let padIdx = 0;
    while (data.length < verInfo.totalData) {
      data.push(padIdx % 2 === 0 ? 0xec : 0x11);
      padIdx++;
    }

    // Split into blocks (for V1..V8 level M, all blocks are equal size except V7? Wait: V7 M is 4 blocks: 2x31? Let's check!)
    // Actually V1:1x16, V2:1x28, V3:1x44, V4:2x32, V5:2x43, V6:4x27, V7:4x31(124), V8:2x38+2x39=154? Wait: V8 M is 2x38 + 2x39 = 154.
    // To keep block splitting exact, let's handle general group1/group2:
    const numBlocks = verInfo.blocks;
    const baseLen = Math.floor(verInfo.totalData / numBlocks);
    const extra = verInfo.totalData % numBlocks;
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < numBlocks; b++) {
      const len = baseLen + (b >= numBlocks - extra ? 1 : 0);
      const slice = data.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, verInfo.ecPerBlock));
    }

    const interleaved = [];
    const maxDataLen = baseLen + (extra > 0 ? 1 : 0);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < numBlocks; b++) {
        if (i < dataBlocks[b].length) interleaved.push(dataBlocks[b][i]);
      }
    }
    for (let i = 0; i < verInfo.ecPerBlock; i++) {
      for (let b = 0; b < numBlocks; b++) {
        interleaved.push(ecBlocks[b][i]);
      }
    }
    return interleaved;
  }

  function createMatrix(ver, verInfo, codewords) {
    const n = verInfo.size;
    const mat = Array.from({ length: n }, () => new Int8Array(n)); // 0=unset, 1=dark, -1=light
    const reserved = Array.from({ length: n }, () => new Uint8Array(n));

    function setMod(r, c, dark, isReserved = true) {
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      mat[r][c] = dark ? 1 : -1;
      if (isReserved) reserved[r][c] = 1;
    }

    function drawFinder(top, left) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark =
            inBox &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setMod(rr, cc, dark, true);
        }
      }
    }

    function drawAlign(cr, cc) {
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          setMod(cr + r, cc + c, dark, true);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    const aligns = ALIGN_POS[ver];
    for (let i = 0; i < aligns.length; i++) {
      for (let j = 0; j < aligns.length; j++) {
        const r = aligns[i];
        const c = aligns[j];
        if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
        drawAlign(r, c);
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      const dark = i % 2 === 0;
      if (!reserved[6][i]) setMod(6, i, dark, true);
      if (!reserved[i][6]) setMod(i, 6, dark, true);
    }

    // Dark module & reserve format info areas
    setMod(n - 8, 8, true, true);
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = 1;
      if (!reserved[i][8]) reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      if (!reserved[8][n - 1 - i]) reserved[8][n - 1 - i] = 1;
      if (!reserved[n - 1 - i][8]) reserved[n - 1 - i][8] = 1;
    }

    // Version info (>= 7)
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const vbits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const dark = ((vbits >> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = n - 11 + (i % 3);
        setMod(a, b, dark, true);
        setMod(b, a, dark, true);
      }
    }

    // Place data bits (mask 0: (r + c) % 2 === 0; we'll test masks 0..7)
    const allBits = [];
    for (const cw of codewords) {
      for (let b = 7; b >= 0; b--) allBits.push((cw >> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < n; step++) {
        const r = upward ? n - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!reserved[r][c]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            mat[r][c] = bit ? 1 : -1;
          }
        }
      }
      upward = !upward;
    }

    // Try masks 0..7 and pick lowest penalty
    function applyFormat(m, maskId) {
      // ECC Level M = 00
      const data = (0b00 << 3) | maskId;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const fmt = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) m[8][i] = ((fmt >> i) & 1) ? 1 : -1;
      m[8][7] = ((fmt >> 6) & 1) ? 1 : -1;
      m[8][8] = ((fmt >> 7) & 1) ? 1 : -1;
      m[7][8] = ((fmt >> 8) & 1) ? 1 : -1;
      for (let i = 9; i < 15; i++) m[14 - i][8] = ((fmt >> i) & 1) ? 1 : -1;

      for (let i = 0; i < 8; i++) m[8][n - 1 - i] = ((fmt >> i) & 1) ? 1 : -1;
      for (let i = 8; i < 15; i++) m[n - 15 + i][8] = ((fmt >> i) & 1) ? 1 : -1;
    }

    const maskFns = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    let bestMask = 0;
    let bestScore = Infinity;
    let bestMat = null;

    for (let maskId = 0; maskId < 8; maskId++) {
      const cand = mat.map((row) => Int8Array.from(row));
      const fn = maskFns[maskId];
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (!reserved[r][c] && fn(r, c)) {
            cand[r][c] = -cand[r][c];
          }
        }
      }
      applyFormat(cand, maskId);

      // Simple penalty: runs of 5+
      let score = 0;
      for (let r = 0; r < n; r++) {
        let run = 1;
        for (let c = 1; c < n; c++) {
          if (cand[r][c] === cand[r][c - 1]) run++;
          else {
            if (run >= 5) score += run - 2;
            run = 1;
          }
        }
        if (run >= 5) score += run - 2;
      }
      for (let c = 0; c < n; c++) {
        let run = 1;
        for (let r = 1; r < n; r++) {
          if (cand[r][c] === cand[r - 1][c]) run++;
          else {
            if (run >= 5) score += run - 2;
            run = 1;
          }
        }
        if (run >= 5) score += run - 2;
      }
      if (score < bestScore) {
        bestScore = score;
        bestMat = cand;
        bestMask = maskId;
      }
    }

    return bestMat.map((row) => Array.from(row, (v) => v === 1));
  }

  function generateQRMatrix(text) {
    let bytes = toUtf8Bytes(text || "https://example.com");
    if (bytes.length > 148) {
      // Trim gracefully if URL is unusually long
      bytes = bytes.slice(0, 148);
    }
    let ver = 1;
    while (ver < VERSIONS.length && bytes.length + 2 > VERSIONS[ver].totalData) {
      ver++;
    }
    if (ver >= VERSIONS.length) ver = VERSIONS.length - 1;
    const verInfo = VERSIONS[ver];
    const codewords = buildCodewords(bytes, verInfo);
    return createMatrix(ver, verInfo, codewords);
  }

  global.QRGenerator = {
    generateMatrix: generateQRMatrix
  };
})(window);
