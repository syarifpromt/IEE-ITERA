import { normalizeJoinCode } from "./join-code.ts";

// ============================================================================
// ISO/IEC 18004:2015 Pure TypeScript QR Code Matrix Encoder (Zero Dependencies)
// Byte Mode (UTF-8), Error Correction Level M (15% recovery), Versions 1..10
// ============================================================================

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

export function gfMultiply(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildReedSolomonDivisor(degree: number): Uint8Array {
  // Returns generator coefficients excluding leading x^degree term (length = degree)
  const result = new Uint8Array(degree);
  result[degree - 1] = 1;

  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < degree) {
        result[j] ^= result[j + 1];
      }
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

export function computeReedSolomonEcc(
  data: Uint8Array,
  degree: number
): Uint8Array {
  const divisor = buildReedSolomonDivisor(degree);
  const remainder = new Uint8Array(degree);

  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ remainder[0];
    remainder.copyWithin(0, 1);
    remainder[degree - 1] = 0;
    for (let j = 0; j < degree; j++) {
      remainder[j] ^= gfMultiply(divisor[j], factor);
    }
  }
  return remainder;
}

interface QrVersionSpecM {
  version: number;
  ecCodewordsPerBlock: number;
  group1Blocks: number;
  group1DataCodewords: number;
  group2Blocks: number;
  group2DataCodewords: number;
  alignmentCoords: number[];
}

// ISO/IEC 18004 Table 9 & Annex E (EC Level M — 15% error recovery)
const QR_VERSION_SPECS_M: readonly QrVersionSpecM[] = [
  {
    version: 1,
    ecCodewordsPerBlock: 10,
    group1Blocks: 1,
    group1DataCodewords: 16,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [],
  },
  {
    version: 2,
    ecCodewordsPerBlock: 16,
    group1Blocks: 1,
    group1DataCodewords: 28,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 18],
  },
  {
    version: 3,
    ecCodewordsPerBlock: 26,
    group1Blocks: 1,
    group1DataCodewords: 44,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 22],
  },
  {
    version: 4,
    ecCodewordsPerBlock: 18,
    group1Blocks: 2,
    group1DataCodewords: 32,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 26],
  },
  {
    version: 5,
    ecCodewordsPerBlock: 24,
    group1Blocks: 2,
    group1DataCodewords: 43,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 30],
  },
  {
    version: 6,
    ecCodewordsPerBlock: 16,
    group1Blocks: 4,
    group1DataCodewords: 27,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 34],
  },
  {
    version: 7,
    ecCodewordsPerBlock: 18,
    group1Blocks: 4,
    group1DataCodewords: 31,
    group2Blocks: 0,
    group2DataCodewords: 0,
    alignmentCoords: [6, 22, 38],
  },
  {
    version: 8,
    ecCodewordsPerBlock: 22,
    group1Blocks: 2,
    group1DataCodewords: 38,
    group2Blocks: 2,
    group2DataCodewords: 39,
    alignmentCoords: [6, 24, 42],
  },
  {
    version: 9,
    ecCodewordsPerBlock: 22,
    group1Blocks: 3,
    group1DataCodewords: 36,
    group2Blocks: 2,
    group2DataCodewords: 37,
    alignmentCoords: [6, 26, 46],
  },
  {
    version: 10,
    ecCodewordsPerBlock: 26,
    group1Blocks: 4,
    group1DataCodewords: 43,
    group2Blocks: 1,
    group2DataCodewords: 44,
    alignmentCoords: [6, 28, 50],
  },
];

function getTotalDataCodewords(spec: QrVersionSpecM): number {
  return (
    spec.group1Blocks * spec.group1DataCodewords +
    spec.group2Blocks * spec.group2DataCodewords
  );
}

function selectVersionForBytes(byteLength: number): QrVersionSpecM {
  for (const spec of QR_VERSION_SPECS_M) {
    const countBits = spec.version >= 10 ? 16 : 8;
    const totalDataBits = getTotalDataCodewords(spec) * 8;
    const requiredBits = 4 + countBits + byteLength * 8;
    if (requiredBits <= totalDataBits) {
      return spec;
    }
  }
  throw new Error(
    `Panjang teks QR (${byteLength} byte) melebihi kapasitas maksimum QR Versi 10 (213 byte).`
  );
}

function buildInterleavedCodewords(
  payloadBytes: Uint8Array,
  spec: QrVersionSpecM
): Uint8Array {
  const totalDataBytes = getTotalDataCodewords(spec);
  const countBits = spec.version >= 10 ? 16 : 8;

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Mode indicator: Byte mode (0100)
  pushBits(0b0100, 4);
  pushBits(payloadBytes.length, countBits);
  for (let i = 0; i < payloadBytes.length; i++) {
    pushBits(payloadBytes[i], 8);
  }

  // Terminator (up to 4 zero bits)
  const maxDataBits = totalDataBytes * 8;
  const terminatorLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, terminatorLen);

  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  // Pack bits into data codewords & pad alternating 0xEC / 0x11
  const dataCodewords = new Uint8Array(totalDataBytes);
  const filledBytes = bits.length / 8;
  for (let i = 0; i < filledBytes; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) {
      b = (b << 1) | bits[i * 8 + k];
    }
    dataCodewords[i] = b;
  }
  const padBytes = [0xec, 0x11];
  for (let i = filledBytes; i < totalDataBytes; i++) {
    dataCodewords[i] = padBytes[(i - filledBytes) % 2];
  }

  // Split into RS blocks
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;

  for (let b = 0; b < spec.group1Blocks; b++) {
    const slice = dataCodewords.subarray(
      offset,
      offset + spec.group1DataCodewords
    );
    dataBlocks.push(slice);
    eccBlocks.push(computeReedSolomonEcc(slice, spec.ecCodewordsPerBlock));
    offset += spec.group1DataCodewords;
  }
  for (let b = 0; b < spec.group2Blocks; b++) {
    const slice = dataCodewords.subarray(
      offset,
      offset + spec.group2DataCodewords
    );
    dataBlocks.push(slice);
    eccBlocks.push(computeReedSolomonEcc(slice, spec.ecCodewordsPerBlock));
    offset += spec.group2DataCodewords;
  }

  // Interleave data codewords followed by EC codewords
  const totalBlocks = dataBlocks.length;
  const maxBlockDataLen = Math.max(
    spec.group1DataCodewords,
    spec.group2DataCodewords
  );
  const totalCodewords =
    totalDataBytes + totalBlocks * spec.ecCodewordsPerBlock;
  const out = new Uint8Array(totalCodewords);
  let pos = 0;

  for (let col = 0; col < maxBlockDataLen; col++) {
    for (let b = 0; b < totalBlocks; b++) {
      if (col < dataBlocks[b].length) {
        out[pos++] = dataBlocks[b][col];
      }
    }
  }
  for (let col = 0; col < spec.ecCodewordsPerBlock; col++) {
    for (let b = 0; b < totalBlocks; b++) {
      out[pos++] = eccBlocks[b][col];
    }
  }

  return out;
}

function setFunctionModule(
  modules: boolean[][],
  isFunction: boolean[][],
  row: number,
  col: number,
  isDark: boolean
): void {
  const size = modules.length;
  if (row < 0 || row >= size || col < 0 || col >= size) return;
  modules[row][col] = isDark;
  isFunction[row][col] = true;
}

function drawFinderPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number
): void {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      const isDark = dist !== 2 && dist !== 4;
      setFunctionModule(
        modules,
        isFunction,
        centerRow + dy,
        centerCol + dx,
        isDark
      );
    }
  }
}

function drawAlignmentPattern(
  modules: boolean[][],
  isFunction: boolean[][],
  centerRow: number,
  centerCol: number
): void {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      setFunctionModule(
        modules,
        isFunction,
        centerRow + dy,
        centerCol + dx,
        dist !== 1
      );
    }
  }
}

export function computeFormatBitsLevelM(mask: number): number {
  // EC Level M indicator = 00 (0)
  const data5 = (0b00 << 3) | (mask & 0b111);
  let rem = data5 << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x537 << (i - 10);
    }
  }
  return ((data5 << 10) | rem) ^ 0x5412;
}

function drawFormatBits(
  modules: boolean[][],
  isFunction: boolean[][],
  mask: number
): void {
  const size = modules.length;
  const bits = computeFormatBitsLevelM(mask);
  const getBit = (idx: number) => ((bits >>> idx) & 1) === 1;

  // Top-left horizontal (row 8)
  const topLeftCols = [0, 1, 2, 3, 4, 5, 7, 8];
  const topLeftBitIdx = [14, 13, 12, 11, 10, 9, 8, 7];
  for (let k = 0; k < topLeftCols.length; k++) {
    setFunctionModule(
      modules,
      isFunction,
      8,
      topLeftCols[k],
      getBit(topLeftBitIdx[k])
    );
  }

  // Top-left vertical (col 8)
  const topLeftRows = [7, 5, 4, 3, 2, 1, 0];
  const topLeftVertBitIdx = [6, 5, 4, 3, 2, 1, 0];
  for (let k = 0; k < topLeftRows.length; k++) {
    setFunctionModule(
      modules,
      isFunction,
      topLeftRows[k],
      8,
      getBit(topLeftVertBitIdx[k])
    );
  }

  // Bottom-left vertical (col 8, bits 14..8)
  for (let k = 0; k < 7; k++) {
    setFunctionModule(
      modules,
      isFunction,
      size - 1 - k,
      8,
      getBit(14 - k)
    );
  }

  // Top-right horizontal (row 8, bits 7..0)
  for (let k = 0; k < 8; k++) {
    setFunctionModule(
      modules,
      isFunction,
      8,
      size - 8 + k,
      getBit(7 - k)
    );
  }

  // Always-dark module
  setFunctionModule(modules, isFunction, size - 8, 8, true);
}

function drawVersionBits(
  modules: boolean[][],
  isFunction: boolean[][],
  version: number
): void {
  if (version < 7) return;
  const size = modules.length;
  let rem = version << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) {
      rem ^= 0x1f25 << (i - 12);
    }
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const isDark = ((bits >>> i) & 1) === 1;
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunctionModule(modules, isFunction, a, b, isDark);
    setFunctionModule(modules, isFunction, b, a, isDark);
  }
}

function shouldInvertForMask(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    case 7:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function computePenaltyScore(matrix: boolean[][]): number {
  const size = matrix.length;
  let penalty = 0;

  // Rule 1: 5+ consecutive same-color modules in row or column
  for (let r = 0; r < size; r++) {
    let runColor = matrix[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c++) {
      if (matrix[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  for (let c = 0; c < size; c++) {
    let runColor = matrix[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r++) {
      if (matrix[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = matrix[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = matrix[r][c];
      if (
        color === matrix[r][c + 1] &&
        color === matrix[r + 1][c] &&
        color === matrix[r + 1][c + 1]
      ) {
        penalty += 3;
      }
    }
  }

  // Rule 3: Finder-like 1:1:3:1:1 patterns with 4 light modules on either side
  const hasFinderLikeInLine = (getCell: (idx: number) => boolean): number => {
    let count = 0;
    for (let i = 0; i <= size - 11; i++) {
      // 0000 1011101 or 1011101 0000
      const p1 =
        !getCell(i) &&
        !getCell(i + 1) &&
        !getCell(i + 2) &&
        !getCell(i + 3) &&
        getCell(i + 4) &&
        !getCell(i + 5) &&
        getCell(i + 6) &&
        getCell(i + 7) &&
        getCell(i + 8) &&
        !getCell(i + 9) &&
        getCell(i + 10);
      const p2 =
        getCell(i) &&
        !getCell(i + 1) &&
        getCell(i + 2) &&
        getCell(i + 3) &&
        getCell(i + 4) &&
        !getCell(i + 5) &&
        getCell(i + 6) &&
        !getCell(i + 7) &&
        !getCell(i + 8) &&
        !getCell(i + 9) &&
        !getCell(i + 10);
      if (p1 || p2) count++;
    }
    return count * 40;
  };

  for (let r = 0; r < size; r++) {
    penalty += hasFinderLikeInLine((c) => matrix[r][c]);
  }
  for (let c = 0; c < size; c++) {
    penalty += hasFinderLikeInLine((r) => matrix[r][c]);
  }

  // Rule 4: Dark/light balance deviation from 50%
  let darkCount = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) darkCount++;
    }
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1;
  if (k > 0) penalty += k * 10;

  return penalty;
}

export interface EncodedQrCode {
  version: number;
  size: number;
  mask: number;
  modules: boolean[][];
}

export function encodeQrCode(text: string): EncodedQrCode {
  const payloadBytes = new TextEncoder().encode(text);
  const spec = selectVersionForBytes(payloadBytes.length);
  const size = 17 + spec.version * 4;

  const baseModules: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false)
  );

  // 1. Timing patterns
  for (let i = 0; i < size; i++) {
    setFunctionModule(baseModules, isFunction, 6, i, i % 2 === 0);
    setFunctionModule(baseModules, isFunction, i, 6, i % 2 === 0);
  }

  // 2. Three finder patterns (centers at (3,3), (3, size-4), (size-4, 3))
  drawFinderPattern(baseModules, isFunction, 3, 3);
  drawFinderPattern(baseModules, isFunction, 3, size - 4);
  drawFinderPattern(baseModules, isFunction, size - 4, 3);

  // 3. Alignment patterns (skip 3 finder corners)
  const coords = spec.alignmentCoords;
  for (let i = 0; i < coords.length; i++) {
    for (let j = 0; j < coords.length; j++) {
      const isCornerFinder =
        (i === 0 && j === 0) ||
        (i === 0 && j === coords.length - 1) ||
        (i === coords.length - 1 && j === 0);
      if (!isCornerFinder) {
        drawAlignmentPattern(baseModules, isFunction, coords[i], coords[j]);
      }
    }
  }

  // 4. Reserve format & version areas
  drawFormatBits(baseModules, isFunction, 0);
  drawVersionBits(baseModules, isFunction, spec.version);

  // 5. Place interleaved data + ECC codewords in upward/downward 2-column zigzag
  const codewords = buildInterleavedCodewords(payloadBytes, spec);
  let bitIndex = 0;
  const totalBits = codewords.length * 8;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // Skip vertical timing pattern column
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const row = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const col = right - j;
        if (!isFunction[row][col]) {
          let dark = false;
          if (bitIndex < totalBits) {
            dark =
              ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) === 1;
            bitIndex++;
          }
          baseModules[row][col] = dark;
        }
      }
    }
  }

  // 6. Evaluate all 8 masks and pick the lowest-penalty QR matrix
  let bestMask = 0;
  let bestPenalty = Number.POSITIVE_INFINITY;
  let bestModules: boolean[][] = baseModules;

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseModules.map((r) => [...r]);
    const fnClone = isFunction.map((r) => [...r]);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!fnClone[r][c] && shouldInvertForMask(mask, r, c)) {
          candidate[r][c] = !candidate[r][c];
        }
      }
    }
    drawFormatBits(candidate, fnClone, mask);

    const score = computePenaltyScore(candidate);
    if (score < bestPenalty) {
      bestPenalty = score;
      bestMask = mask;
      bestModules = candidate;
    }
  }

  return {
    version: spec.version,
    size,
    mask: bestMask,
    modules: bestModules,
  };
}

export function encodeQrMatrix(text: string): boolean[][] {
  return encodeQrCode(text).modules;
}

export function buildClassJoinUrl(origin: string, joinCode: string): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, "");
  const cleanCode = normalizeJoinCode(joinCode);
  return `${cleanOrigin}/mahasiswa?join=${encodeURIComponent(cleanCode)}`;
}
