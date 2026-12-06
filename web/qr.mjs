const SHARE_PREFIX = "#code=";
const MAX_QR_VERSION = 20;

// Tabla ISO/IEC 18004 Nivel L (Versiones 1..20): [ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
const QR_EC_TABLE_L = [
  null,
  [7, 1, 19, 0, 0],
  [10, 1, 34, 0, 0],
  [15, 1, 55, 0, 0],
  [20, 1, 80, 0, 0],
  [26, 1, 108, 0, 0],
  [18, 2, 68, 0, 0],
  [20, 2, 78, 0, 0],
  [24, 2, 97, 0, 0],
  [30, 2, 116, 0, 0],
  [18, 2, 68, 2, 69],
  [20, 4, 81, 0, 0],
  [24, 2, 92, 2, 93],
  [26, 4, 107, 0, 0],
  [30, 3, 115, 1, 116],
  [22, 5, 87, 1, 88],
  [24, 5, 98, 1, 99],
  [28, 1, 107, 5, 108],
  [30, 5, 120, 1, 121],
  [28, 3, 113, 4, 114],
  [28, 3, 107, 5, 108]
];

const ALIGNMENT_CENTERS = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90]
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let val = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = val;
    GF_LOG[val] = i;
    val <<= 1;
    if (val & 0x100) val ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function computeEcCodewords(data, ecCount) {
  let gen = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(gen.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= gfMul(gen[j], factor);
    }
    gen = next;
  }

  const msg = new Uint8Array(data.length + ecCount);
  msg.set(data);
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (coef === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      msg[i + j] ^= gfMul(gen[j], coef);
    }
  }
  return msg.slice(data.length);
}

function appendBits(bitArray, value, length) {
  for (let i = length - 1; i >= 0; i--) {
    bitArray.push((value >>> i) & 1);
  }
}

function bchFormatInfo(maskId) {
  // Error correction L = 01 (bits 1..0)
  const data = (0b01 << 3) | (maskId & 7);
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0b101010000010010;
}

function bchVersionInfo(version) {
  let rem = version << 12;
  const poly = 0b1111100100101;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function buildFunctionGrid(version) {
  const size = 17 + 4 * version;
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));
  const modules = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, dark) => {
    modules[r][c] = dark ? 1 : 0;
    isFunc[r][c] = 1;
  };

  const drawFinder = (top, left) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        const dark = inOuter && (dist === 3 || dist <= 1);
        setFunc(r, c, dark);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, i % 2 === 0);
    setFunc(i, 6, i % 2 === 0);
  }

  const centers = ALIGNMENT_CENTERS[version] || [];
  for (const cr of centers) {
    for (const cc of centers) {
      if ((cr < 9 && cc < 9) || (cr < 9 && cc > size - 10) || (cr > size - 10 && cc < 9)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(cr + dr, cc + dc, dist === 2 || dist === 0);
        }
      }
    }
  }

  // Dark module
  setFunc(size - 8, 8, true);

  // Reserve format info strips
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      isFunc[8][i] = 1;
      isFunc[i][8] = 1;
    }
  }
  for (let i = 0; i < 8; i++) {
    isFunc[8][size - 1 - i] = 1;
  }
  for (let i = 0; i < 7; i++) {
    isFunc[size - 1 - i][8] = 1;
  }

  // Reserve & write version info for v >= 7
  if (version >= 7) {
    const vBits = bchVersionInfo(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      setFunc(a, b, bit === 1);
      setFunc(b, a, bit === 1);
    }
  }

  return { size, isFunc, modules };
}

function placeFormatBits(modules, size, maskId) {
  const bits = bchFormatInfo(maskId);
  for (let i = 0; i <= 5; i++) {
    const bit = (bits >>> (14 - i)) & 1;
    modules[8][i] = bit;
    modules[size - 1 - i][8] = bit;
  }
  modules[8][7] = (bits >>> 8) & 1;
  modules[size - 7][8] = (bits >>> 8) & 1;
  modules[8][8] = (bits >>> 7) & 1;
  modules[8][size - 8] = (bits >>> 7) & 1;
  modules[7][8] = (bits >>> 6) & 1;
  modules[8][size - 7] = (bits >>> 6) & 1;
  for (let i = 9; i < 15; i++) {
    const bit = (bits >>> (14 - i)) & 1;
    modules[14 - i][8] = bit;
    modules[8][size - 15 + i] = bit;
  }
}

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
  (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
  (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
];

function scorePenalty(modules, size) {
  let penalty = 0;
  // Rule 1: 5+ adjacent same-color modules
  for (let r = 0; r < size; r++) {
    let runColor = modules[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = modules[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (modules[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = modules[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = modules[r][c];
      if (modules[r][c + 1] === v && modules[r + 1][c] === v && modules[r + 1][c + 1] === v) {
        penalty += 3;
      }
    }
  }
  // Rule 3: finder-like patterns
  const matchPattern = (arr, idx) =>
    arr[idx] === 1 && arr[idx + 1] === 0 && arr[idx + 2] === 1 && arr[idx + 3] === 1 &&
    arr[idx + 4] === 1 && arr[idx + 5] === 0 && arr[idx + 6] === 1;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c <= size - 11; c++) {
      const row = modules[r];
      if (matchPattern(row, c) && ((row[c + 7] === 0 && row[c + 8] === 0 && row[c + 9] === 0 && row[c + 10] === 0))) penalty += 40;
      if (row[c] === 0 && row[c + 1] === 0 && row[c + 2] === 0 && row[c + 3] === 0 && matchPattern(row, c + 4)) penalty += 40;
    }
  }
  for (let c = 0; c < size; c++) {
    for (let r = 0; r <= size - 11; r++) {
      const col = Array.from({ length: 11 }, (_, k) => modules[r + k][c]);
      if (matchPattern(col, 0) && col[7] === 0 && col[8] === 0 && col[9] === 0 && col[10] === 0) penalty += 40;
      if (col[0] === 0 && col[1] === 0 && col[2] === 0 && col[3] === 0 && matchPattern(col, 4)) penalty += 40;
    }
  }
  // Rule 4: dark ratio
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) darkCount += modules[r][c];
  }
  const percent = (darkCount * 100) / (size * size);
  penalty += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return penalty;
}

export function generateQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text ?? ""));
  let version = 1;
  while (version <= MAX_QR_VERSION) {
    const [, g1, d1, g2, d2] = QR_EC_TABLE_L[version];
    const totalDataBytes = g1 * d1 + g2 * d2;
    const charCountBits = version <= 9 ? 8 : 16;
    const neededBits = 4 + charCountBits + bytes.length * 8;
    if (neededBits <= totalDataBytes * 8) break;
    version += 1;
  }
  if (version > MAX_QR_VERSION) {
    throw new Error("El algoritmo es demasiado largo para codificarlo en un código QR.");
  }

  const [ecPerBlock, g1, d1, g2, d2] = QR_EC_TABLE_L[version];
  const totalDataBytes = g1 * d1 + g2 * d2;
  const charCountBits = version <= 9 ? 8 : 16;

  const bits = [];
  appendBits(bits, 0b0100, 4);
  appendBits(bits, bytes.length, charCountBits);
  for (const b of bytes) appendBits(bits, b, 8);
  const maxBits = totalDataBytes * 8;
  appendBits(bits, 0, Math.min(4, maxBits - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    appendBits(bits, padBytes[padIdx % 2], 8);
    padIdx += 1;
  }

  const dataBytes = new Uint8Array(totalDataBytes);
  for (let i = 0; i < totalDataBytes; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) val = (val << 1) | bits[i * 8 + b];
    dataBytes[i] = val;
  }

  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let i = 0; i < g1; i++) {
    const block = dataBytes.slice(offset, offset + d1);
    dataBlocks.push(block);
    ecBlocks.push(computeEcCodewords(block, ecPerBlock));
    offset += d1;
  }
  for (let i = 0; i < g2; i++) {
    const block = dataBytes.slice(offset, offset + d2);
    dataBlocks.push(block);
    ecBlocks.push(computeEcCodewords(block, ecPerBlock));
    offset += d2;
  }

  const finalBytes = [];
  const maxDataLen = Math.max(d1, d2);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) finalBytes.push(block[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      finalBytes.push(ec[i]);
    }
  }

  const allBits = [];
  for (const byte of finalBytes) appendBits(allBits, byte, 8);

  const { size, isFunc, modules } = buildFunctionGrid(version);
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!isFunc[r][c]) {
          modules[r][c] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
        }
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid = null;
  for (let m = 0; m < 8; m++) {
    const candidate = modules.map((row) => row.slice());
    const maskFn = MASK_FNS[m];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && maskFn(r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    placeFormatBits(candidate, size, m);
    const score = scorePenalty(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestGrid = candidate;
    }
  }

  return { version, size, mask: bestMask, modules: bestGrid };
}

export function generateQrSvg(text, { size = 240, margin = 4 } = {}) {
  const { size: dim, modules } = generateQrMatrix(text);
  const full = dim + margin * 2;
  const paths = [];
  for (let r = 0; r < dim; r++) {
    for (let c = 0; c < dim; c++) {
      if (modules[r][c]) {
        paths.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="Código QR del algoritmo">` +
    `<rect width="${full}" height="${full}" fill="#ffffff"/>` +
    `<path d="${paths.join("")}" fill="#0f172a"/>` +
    `</svg>`;
}

export function encodeSharePayload(name, content) {
  const json = JSON.stringify({ n: String(name || "sin_titulo.psc"), c: String(content || "") });
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64url = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  return `${SHARE_PREFIX}${b64url}`;
}

export function decodeSharePayload(hash) {
  const raw = String(hash || "");
  if (!raw.startsWith(SHARE_PREFIX)) return null;
  try {
    let b64 = raw.slice(SHARE_PREFIX.length).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed.c !== "string") return null;
    return {
      name: typeof parsed.n === "string" && parsed.n.trim() ? parsed.n : "compartido.psc",
      content: parsed.c
    };
  } catch {
    return null;
  }
}
