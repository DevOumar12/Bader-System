// Compact ISO/IEC 18004 QR Code Generator (Version 2-M, 25x25, up to 26 bytes)
// Zero external dependencies — 100% Chrome Extension Manifest V3 CSP compliant.
(() => {
  const SIZE = 25; // QR Version 2
  const DATA_CODEWORDS = 28; // Version 2-M
  const EC_CODEWORDS = 16; // Version 2-M

  // GF(256) with primitive polynomial 0x11D
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function computeEcBytes(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Uint8Array(ecCount);
    for (const byte of data) {
      const factor = byte ^ rem[0];
      rem.copyWithin(0, 1);
      rem[ecCount - 1] = 0;
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return Array.from(rem);
  }

  function encodeByteData(text) {
    const bytes = Array.from(new TextEncoder().encode(text)).slice(0, DATA_CODEWORDS - 2);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };

    // Byte mode indicator (0100) + 8-bit length
    pushBits(0b0100, 4);
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    // Terminator up to 4 zero bits
    const maxBits = DATA_CODEWORDS * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }

    const padBytes = [0xec, 0x11];
    let p = 0;
    while (codewords.length < DATA_CODEWORDS) {
      codewords.push(padBytes[p % 2]);
      p++;
    }

    return codewords.concat(computeEcBytes(codewords, EC_CODEWORDS));
  }

  function buildQrMatrix(text) {
    const modules = Array.from({ length: SIZE }, () => new Int8Array(SIZE).fill(-1));
    const isFunc = Array.from({ length: SIZE }, () => new Uint8Array(SIZE));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) {
        modules[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
          const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inBox && (border || inner));
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, SIZE - 7);
    drawFinder(SIZE - 7, 0);

    // Alignment pattern for Version 2 at (18, 18)
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunc(18 + dr, 18 + dc, dist !== 1);
      }
    }

    // Timing patterns
    for (let i = 8; i < SIZE - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module
    setFunc(SIZE - 8, 8, 1);

    // Reserve format info bits
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = SIZE - 8; i < SIZE; i++) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }

    // Place data bits (mask 0: (r + c) % 2 === 0)
    const allBytes = encodeByteData(text);
    const bitStream = [];
    for (const byte of allBytes) {
      for (let i = 7; i >= 0; i--) bitStream.push((byte >> i) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = SIZE - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < SIZE; step++) {
        const r = upward ? SIZE - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[r][c]) {
            const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
            const masked = (r + c) % 2 === 0 ? bit ^ 1 : bit;
            modules[r][c] = masked;
          }
        }
      }
      upward = !upward;
    }

    // Format string for EC Level M (00) + Mask 0 (000) -> 15-bit BCH + XOR 0x5412 = 0x5412
    const formatBits = 0x5412;
    const getFmtBit = (i) => (formatBits >> i) & 1;

    // Around top-left finder
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = tlCoords[i];
      modules[r][c] = getFmtBit(14 - i);
    }

    // Bottom-left & top-right copies
    for (let i = 0; i < 7; i++) {
      modules[SIZE - 1 - i][8] = getFmtBit(i);
    }
    for (let i = 7; i < 15; i++) {
      modules[8][SIZE - 15 + i] = getFmtBit(i);
    }

    return modules;
  }

  function renderToCanvas(canvas, text) {
    const matrix = buildQrMatrix(text);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const quiet = 3;
    const total = SIZE + quiet * 2;
    const scale = Math.floor(canvas.width / total);
    const offset = Math.floor((canvas.width - total * scale) / 2);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0B1F3A';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (matrix[r][c] === 1) {
          ctx.fillRect(offset + (c + quiet) * scale, offset + (r + quiet) * scale, scale, scale);
        }
      }
    }
  }

  window.ABKQrCode = { buildQrMatrix, renderToCanvas };
})();
