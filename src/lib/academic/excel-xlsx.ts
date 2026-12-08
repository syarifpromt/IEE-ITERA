import type {
  AcademicScheduleRow,
  CampusRoomRow,
  ExamMode,
  ExamScheduleRow,
  ExamType,
} from "@/types/database";
import { formatScheduleTime } from "./filter.ts";
import { ACADEMIC_DAYS, EXAM_MODES } from "./seed-data.ts";

// ============================================================================
// 1. Minimal Standard PKZIP + OOXML (.xlsx) Engine (Zero External Dependencies)
//    Supports writing multi-sheet styled .xlsx workbooks (STORE method 0) and
//    reading any .xlsx saved by Microsoft Excel, Google Sheets, LibreOffice,
//    or WPS Office (both STORE method 0 and DEFLATE method 8 via Central Dir).
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

interface ZipEntryInput {
  name: string;
  data: Uint8Array;
}

function buildZipStoreArchive(entries: ZipEntryInput[]): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.data);
    const size = entry.data.length;

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local file header signature
    lv.setUint16(4, 20, true); // Version needed to extract (2.0)
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // Compression method: 0 (STORE)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5821, true); // Valid DOS date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localChunks.push(localHeader, entry.data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // Central directory signature
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5821, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralChunks.push(centralHeader);
    offset += localHeader.length + size;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); // End of central directory signature
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const chunk of localChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  for (const chunk of centralChunks) {
    out.set(chunk, pos);
    pos += chunk.length;
  }
  out.set(eocd, pos);
  return out;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Peramban tidak mendukung pembacaan kompresi ZIP (.xlsx).");
  }
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  void writer.write(copy);
  void writer.close();

  const reader = ds.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.length;
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

async function extractZipEntries(
  buffer: ArrayBuffer
): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder("utf-8");

  // Locate End of Central Directory (EOCD) scanning backwards
  let eocdOffset = -1;
  const minSearch = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minSearch; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error(
      "File tidak valid: pastikan Anda mengunggah berkas Excel berformat .xlsx."
    );
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const files = new Map<string, string>();

  for (let idx = 0; idx < totalEntries; idx++) {
    if (
      cdOffset + 46 > bytes.length ||
      view.getUint32(cdOffset, true) !== 0x02014b50
    ) {
      break;
    }
    const method = view.getUint16(cdOffset + 10, true);
    const compSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localOffset = view.getUint32(cdOffset + 42, true);

    const fileName = decoder.decode(
      bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen)
    );
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (!fileName.endsWith(".xml") && !fileName.endsWith(".rels")) {
      continue;
    }

    if (
      localOffset + 30 > bytes.length ||
      view.getUint32(localOffset, true) !== 0x04034b50
    ) {
      continue;
    }
    const localNameLen = view.getUint16(localOffset + 26, true);
    const localExtraLen = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compSize);

    let contentBytes: Uint8Array;
    if (method === 0) {
      contentBytes = rawSlice;
    } else if (method === 8) {
      contentBytes = await inflateRawBytes(rawSlice);
    } else {
      continue;
    }

    files.set(fileName.replace(/^\/+/, ""), decoder.decode(contentBytes));
  }

  return files;
}

// ============================================================================
// 2. XML Helpers & Styled Multi-Sheet Workbook Builder
// ============================================================================

function escapeXml(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function decodeXmlEntities(val: string): string {
  return val
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&amp;/g, "&");
}

function colIndexToLetter(colIdxZero: number): string {
  let n = colIdxZero + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  const clean = letters.toUpperCase();
  for (let i = 0; i < clean.length; i++) {
    idx = idx * 26 + (clean.charCodeAt(i) - 64);
  }
  return idx - 1;
}

export interface XlsxSheetSpec {
  name: string;
  columnWidths: number[];
  headers: string[];
  rows: (string | number)[][];
}

export function buildStyledXlsxWorkbook(sheets: XlsxSheetSpec[]): Uint8Array {
  const encoder = new TextEncoder();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join("\n  ")}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheets
      .map(
        (s, idx) =>
          `<sheet name="${escapeXml(s.name.slice(0, 31))}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
      )
      .join("\n    ")}
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join("\n  ")}
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  // Style 0 = default, Style 1 = ITERA Cobalt Blue Header (#0B5AA2, bold white), Style 2 = bordered body cell (text format @)
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="@"/>
  </numFmts>
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF111827"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0B5AA2"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFDCE4EE"/></left>
      <right style="thin"><color rgb="FFDCE4EE"/></right>
      <top style="thin"><color rgb="FFDCE4EE"/></top>
      <bottom style="thin"><color rgb="FFDCE4EE"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center"/>
    </xf>
  </cellXfs>
</styleSheet>`;

  const entries: ZipEntryInput[] = [
    { name: "[Content_Types].xml", data: encoder.encode(contentTypesXml) },
    { name: "_rels/.rels", data: encoder.encode(rootRelsXml) },
    { name: "xl/workbook.xml", data: encoder.encode(workbookXml) },
    { name: "xl/_rels/workbook.xml.rels", data: encoder.encode(workbookRelsXml) },
    { name: "xl/styles.xml", data: encoder.encode(stylesXml) },
  ];

  sheets.forEach((sheet, idx) => {
    const colsXml = sheet.columnWidths
      .map(
        (w, cIdx) =>
          `<col min="${cIdx + 1}" max="${cIdx + 1}" width="${w}" customWidth="1"/>`
      )
      .join("");

    const allRows: { values: (string | number)[]; isHeader: boolean }[] = [
      { values: sheet.headers, isHeader: true },
      ...sheet.rows.map((r) => ({ values: r, isHeader: false })),
    ];

    const rowsXml = allRows
      .map((rowObj, rIdx) => {
        const rowNum = rIdx + 1;
        const styleId = rowObj.isHeader ? 1 : 2;
        const heightAttr = rowObj.isHeader ? ' ht="24" customHeight="1"' : "";
        const cellsXml = rowObj.values
          .map((val, cIdx) => {
            const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
            if (typeof val === "number" && Number.isFinite(val)) {
              return `<c r="${ref}" s="${styleId}"><v>${val}</v></c>`;
            }
            const strVal = String(val ?? "");
            return `<c r="${ref}" s="${styleId}" t="inlineStr"><is><t>${escapeXml(strVal)}</t></is></c>`;
          })
          .join("");
        return `<row r="${rowNum}"${heightAttr}>${cellsXml}</row>`;
      })
      .join("");

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView workbookViewId="0">
      <pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;

    entries.push({
      name: `xl/worksheets/sheet${idx + 1}.xml`,
      data: encoder.encode(sheetXml),
    });
  });

  return buildZipStoreArchive(entries);
}

// ============================================================================
// 3. Universal .xlsx Worksheet Reader + Excel Date/Time/Parallel Normalizers
// ============================================================================

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return [];
  const items: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let siMatch: RegExpExecArray | null;
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const inner = siMatch[1];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let text = "";
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(inner)) !== null) {
      text += decodeXmlEntities(tMatch[1]);
    }
    items.push(text);
  }
  return items;
}

function parseFirstSheetRows(
  sheetXml: string,
  sharedStrings: string[]
): string[][] {
  const rows: string[][] = [];
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowInner = rowMatch[1];
    const rowCells: string[] = [];
    // Match both self-closing <c .../> and <c ...>...</c>
    const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let nextCol = 0;
    let cellMatch: RegExpExecArray | null;

    while ((cellMatch = cellRegex.exec(rowInner)) !== null) {
      const attrs = cellMatch[1] ?? "";
      const cellInner = cellMatch[2] ?? "";

      const refMatch = /\br="([A-Za-z]+)\d+"/.exec(attrs);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : nextCol;
      nextCol = colIdx + 1;

      const typeMatch = /\bt="([^"]+)"/.exec(attrs);
      const cellType = typeMatch ? typeMatch[1] : "";

      let value = "";
      if (cellType === "inlineStr") {
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRegex.exec(cellInner)) !== null) {
          value += decodeXmlEntities(tm[1]);
        }
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(cellInner);
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]).trim() : "";
        if (cellType === "s") {
          const sIdx = Number(rawV);
          value =
            Number.isFinite(sIdx) && sharedStrings[sIdx] !== undefined
              ? sharedStrings[sIdx]
              : rawV;
        } else {
          value = rawV;
        }
      }

      while (rowCells.length <= colIdx) {
        rowCells.push("");
      }
      rowCells[colIdx] = value.trim();
    }

    if (rowCells.some((c) => c.length > 0)) {
      rows.push(rowCells);
    }
  }

  return rows;
}

export async function parseXlsxTableObjects(
  buffer: ArrayBuffer
): Promise<Record<string, string>[]> {
  const entries = await extractZipEntries(buffer);
  const sharedStrings = parseSharedStrings(entries.get("xl/sharedStrings.xml"));

  // Resolve primary sheet path via workbook.xml + workbook.xml.rels or fallback to sheet1.xml
  let sheetXml = entries.get("xl/worksheets/sheet1.xml");
  if (!sheetXml) {
    for (const [k, v] of entries.entries()) {
      if (k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml")) {
        sheetXml = v;
        break;
      }
    }
  }

  if (!sheetXml) {
    throw new Error(
      "Lembar kerja (worksheet) tidak ditemukan di dalam file Excel."
    );
  }

  const grid = parseFirstSheetRows(sheetXml, sharedStrings);
  if (grid.length < 2) {
    return [];
  }

  // Find header row (first row containing at least 3 non-empty columns)
  let headerRowIdx = 0;
  for (let i = 0; i < Math.min(5, grid.length); i++) {
    const nonEmptyCount = grid[i].filter((c) => c.trim().length > 0).length;
    if (nonEmptyCount >= 3) {
      headerRowIdx = i;
      break;
    }
  }

  const headers = grid[headerRowIdx].map((h) =>
    h
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
  );

  const records: Record<string, string>[] = [];
  for (let r = headerRowIdx + 1; r < grid.length; r++) {
    const row = grid[r];
    if (row.every((c) => c.trim().length === 0)) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c];
      if (!key) continue;
      obj[key] = (row[c] ?? "").trim();
    }
    records.push(obj);
  }

  return records;
}

export function normalizeExcelTimeValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // Handle Excel fractional day float (0 <= n < 1, e.g., 0.33333333 -> 08:00, 0.5416667 -> 13:00)
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    if (Number.isFinite(num) && num >= 0 && num < 1) {
      const totalMins = Math.round(num * 24 * 60);
      const h = Math.floor(totalMins / 60) % 24;
      const m = totalMins % 60;
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
  }

  // Handle "08.00", "8:30", "13:00:00", "08:00 WIB"
  const cleaned = trimmed
    .replace(/\s*wib$/i, "")
    .trim()
    .replace(/\./g, ":");
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(cleaned);
  if (match) {
    const h = Number(match[1]);
    const m = Number(match[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
  }

  return trimmed;
}

export function normalizeExcelDateValue(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Indonesian DD/MM/YYYY or DD-MM-YYYY
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  // YYYY/MM/DD
  const ymd = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(trimmed);
  if (ymd) {
    return `${ymd[1]}-${ymd[2].padStart(2, "0")}-${ymd[3].padStart(2, "0")}`;
  }

  // Excel 1900 date serial number (e.g. 46366 -> 2026-12-10)
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const serial = Math.floor(Number(trimmed));
    if (serial >= 30000 && serial <= 70000) {
      const utcMs = Math.round((serial - 25569) * 86400 * 1000);
      const dt = new Date(utcMs);
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }

  return trimmed;
}

export function normalizeParallelClassValue(raw: string): string {
  const stripped = raw
    .trim()
    .replace(/^kelas\s+/i, "")
    .replace(/^paralel\s+/i, "")
    .trim()
    .toUpperCase();
  // At ITERA, single parallel letters "A", "B", "C", "D" correspond to Reguler "RA", "RB", "RC", "RD"
  if (/^[A-Z]$/.test(stripped)) {
    return `R${stripped}`;
  }
  return stripped || "RA";
}

export function normalizeIndonesianDay(raw: string): string {
  const clean = raw.trim().toLowerCase();
  if (clean === "jum'at" || clean === "jumat") return "Jumat";
  if (clean === "rabu" || clean === "rebo") return "Rabu";
  const found = ACADEMIC_DAYS.find((d) => d.toLowerCase() === clean);
  return found ?? raw.trim();
}

export function normalizeSemesterNumber(raw: string): number | null {
  const match = /\d+/.exec(raw.trim());
  if (!match) return null;
  const n = Number(match[0]);
  return n >= 1 && n <= 8 ? n : null;
}

function pickField(row: Record<string, string>, aliases: string[]): string {
  for (const key of aliases) {
    if (row[key] !== undefined && row[key] !== "") {
      return row[key];
    }
  }
  return "";
}

// ============================================================================
// 4. Typed Parsers & Official ITERA Excel Template Builders
// ============================================================================

export interface ParsedClassScheduleExcelRow {
  draftId: string;
  rowNumber: number;
  course_code: string;
  course_name: string;
  sks: number;
  semester: number;
  class_parallel: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  room: string;
  lecturer_name: string;
}

export interface ParsedExamScheduleExcelRow {
  draftId: string;
  rowNumber: number;
  exam_type: ExamType;
  course_code: string;
  course_name: string;
  semester: number | null;
  class_parallel: string;
  academic_year: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  room: string;
  exam_mode: ExamMode;
  notes: string;
  lecturer_name: string;
}

export async function parseClassScheduleExcel(
  buffer: ArrayBuffer
): Promise<ParsedClassScheduleExcelRow[]> {
  const objects = await parseXlsxTableObjects(buffer);
  return objects.map((obj, idx) => {
    const code = pickField(obj, [
      "kode_mk",
      "kode_mata_kuliah",
      "course_code",
      "kode",
    ]).toUpperCase();
    const name = pickField(obj, [
      "nama_mata_kuliah",
      "mata_kuliah",
      "matakuliah",
      "course_name",
      "nama_mk",
    ]);
    const sksRaw = pickField(obj, ["sks", "bobot_sks"]);
    const semRaw = pickField(obj, ["semester", "angkatan_semester", "sem"]);
    const parallelRaw = pickField(obj, [
      "kelas_paralel",
      "kelas",
      "paralel",
      "class_parallel",
    ]);
    const dayRaw = pickField(obj, ["hari", "hari_kuliah", "day_of_week", "day"]);
    const startRaw = pickField(obj, [
      "jam_mulai",
      "mulai",
      "waktu_mulai",
      "start_time",
    ]);
    const endRaw = pickField(obj, [
      "jam_selesai",
      "selesai",
      "waktu_selesai",
      "end_time",
    ]);
    const roomRaw = pickField(obj, [
      "ruangan",
      "ruang",
      "kode_ruang",
      "room",
      "ruang_kuliah",
    ]);
    const lecturerRaw = pickField(obj, [
      "dosen_pengampu",
      "dosen",
      "nama_dosen",
      "lecturer_name",
    ]);

    const sksNum = Number(/\d+/.exec(sksRaw)?.[0] ?? "3");
    const semNum = normalizeSemesterNumber(semRaw) ?? 1;

    return {
      draftId: `cls-xlsx-${idx + 1}`,
      rowNumber: idx + 2,
      course_code: code,
      course_name: name,
      sks: Number.isFinite(sksNum) && sksNum >= 1 && sksNum <= 6 ? sksNum : 3,
      semester: semNum,
      class_parallel: normalizeParallelClassValue(parallelRaw),
      day_of_week: normalizeIndonesianDay(dayRaw),
      start_time: normalizeExcelTimeValue(startRaw),
      end_time: normalizeExcelTimeValue(endRaw),
      room: roomRaw.trim().toUpperCase(),
      lecturer_name: lecturerRaw.trim(),
    };
  });
}

export async function parseExamScheduleExcel(
  buffer: ArrayBuffer
): Promise<ParsedExamScheduleExcelRow[]> {
  const objects = await parseXlsxTableObjects(buffer);
  return objects.map((obj, idx) => {
    const rawType = pickField(obj, [
      "jenis_ujian",
      "tipe_ujian",
      "ujian",
      "exam_type",
    ]).toUpperCase();
    const exam_type: ExamType = rawType === "UAS" ? "UAS" : "UTS";

    const code = pickField(obj, [
      "kode_mk",
      "kode_mata_kuliah",
      "course_code",
      "kode",
    ]).toUpperCase();
    const name = pickField(obj, [
      "nama_mata_kuliah",
      "mata_kuliah",
      "matakuliah",
      "course_name",
      "nama_mk",
    ]);
    const semRaw = pickField(obj, ["semester", "sem", "angkatan"]);
    const parallelRaw = pickField(obj, [
      "kelas_paralel",
      "kelas",
      "paralel",
      "class_parallel",
    ]);
    const yearRaw =
      pickField(obj, ["tahun_akademik", "periode", "academic_year"]) ||
      "2026/2027 Ganjil";
    const dateRaw = pickField(obj, [
      "tanggal_ujian",
      "tanggal_ujian_yyyy_mm_dd",
      "tanggal",
      "tgl_ujian",
      "exam_date",
    ]);
    const startRaw = pickField(obj, [
      "jam_mulai",
      "mulai",
      "waktu_mulai",
      "start_time",
    ]);
    const endRaw = pickField(obj, [
      "jam_selesai",
      "selesai",
      "waktu_selesai",
      "end_time",
    ]);
    const roomRaw = pickField(obj, [
      "ruangan",
      "ruang_ujian",
      "ruang",
      "kode_ruang",
      "room",
    ]);
    const modeRaw = pickField(obj, [
      "sifat_ujian",
      "metode_ujian",
      "sifat",
      "exam_mode",
    ]);
    const notesRaw = pickField(obj, [
      "catatan",
      "ketentuan",
      "keterangan",
      "notes",
    ]);
    const lecturerRaw = pickField(obj, [
      "dosen_pengampu",
      "dosen",
      "pengawas",
      "lecturer_name",
    ]);

    const matchedMode =
      EXAM_MODES.find((m) => m.toLowerCase() === modeRaw.toLowerCase()) ??
      (modeRaw.toLowerCase().includes("open")
        ? "Open Book"
        : modeRaw.toLowerCase().includes("take")
          ? "Take Home"
          : modeRaw.toLowerCase().includes("proyek") ||
              modeRaw.toLowerCase().includes("praktikum")
            ? "Praktikum / Proyek"
            : "Close Book");

    return {
      draftId: `exam-xlsx-${idx + 1}`,
      rowNumber: idx + 2,
      exam_type,
      course_code: code,
      course_name: name,
      semester: normalizeSemesterNumber(semRaw),
      class_parallel: normalizeParallelClassValue(parallelRaw),
      academic_year: yearRaw,
      exam_date: normalizeExcelDateValue(dateRaw),
      start_time: normalizeExcelTimeValue(startRaw),
      end_time: normalizeExcelTimeValue(endRaw),
      room: roomRaw.trim().toUpperCase(),
      exam_mode: matchedMode,
      notes: notesRaw,
      lecturer_name: lecturerRaw.trim(),
    };
  });
}

export function buildClassScheduleTemplateXlsx(
  rooms: CampusRoomRow[],
  existingSchedules: AcademicScheduleRow[] = []
): Uint8Array {
  const sampleRows: (string | number)[][] =
    existingSchedules.length > 0
      ? existingSchedules.map((s) => [
          s.course_code,
          s.course_name,
          s.sks,
          s.semester,
          s.class_parallel,
          s.day_of_week,
          formatScheduleTime(s.start_time),
          formatScheduleTime(s.end_time),
          s.room,
          s.lecturer_name,
        ])
      : [
          [
            "TI2103",
            "Penelitian Operasional I",
            3,
            3,
            "RA",
            "Senin",
            "07:30",
            "10:00",
            "GK2-304",
            "Dr. Eng. Ratna Dewi, S.T., M.T.",
          ],
          [
            "TI2105",
            "Ergonomi & Perancangan Sistem Kerja",
            3,
            3,
            "RA",
            "Selasa",
            "09:30",
            "12:00",
            "LAB-ERG-01",
            "Ir. Ahmad Fauzi, M.Sc.",
          ],
        ];

  const roomRows: (string | number)[][] = rooms
    .filter((r) => r.is_active)
    .map((r) => [r.room_code, r.building, r.room_type, r.capacity]);

  return buildStyledXlsxWorkbook([
    {
      name: "Jadwal_Kuliah",
      columnWidths: [12, 36, 8, 11, 14, 12, 13, 13, 15, 34],
      headers: [
        "Kode MK",
        "Nama Mata Kuliah",
        "SKS",
        "Semester",
        "Kelas Paralel",
        "Hari",
        "Jam Mulai",
        "Jam Selesai",
        "Ruangan",
        "Dosen Pengampu",
      ],
      rows: sampleRows,
    },
    {
      name: "Daftar_Ruangan_ITERA",
      columnWidths: [16, 26, 18, 16],
      headers: ["Kode Ruang", "Gedung", "Tipe Ruang", "Kapasitas Kursi"],
      rows: roomRows,
    },
  ]);
}

export function buildExamScheduleTemplateXlsx(
  rooms: CampusRoomRow[],
  existingExams: ExamScheduleRow[] = [],
  prodiSchedules: AcademicScheduleRow[] = []
): Uint8Array {
  const semByCode = new Map<string, number>();
  const lecByKey = new Map<string, string>();
  for (const s of prodiSchedules) {
    semByCode.set(s.course_code.toUpperCase(), s.semester);
    lecByKey.set(
      `${s.course_code.toUpperCase()}::${s.class_parallel.toUpperCase()}`,
      s.lecturer_name
    );
  }

  const sampleRows: (string | number)[][] =
    existingExams.length > 0
      ? existingExams.map((e) => {
          const sem =
            e.semester ?? semByCode.get(e.course_code.toUpperCase()) ?? 3;
          const lec =
            lecByKey.get(
              `${e.course_code.toUpperCase()}::${e.class_parallel.toUpperCase()}`
            ) ?? "";
          return [
            e.exam_type,
            e.course_code,
            e.course_name,
            sem,
            e.class_parallel,
            e.exam_date,
            formatScheduleTime(e.start_time),
            formatScheduleTime(e.end_time),
            e.room,
            lec,
            e.exam_mode,
            e.notes ?? "",
          ];
        })
      : [
          [
            "UTS",
            "TI2103",
            "Penelitian Operasional I",
            3,
            "RA",
            "2026-12-10",
            "08:00",
            "10:00",
            "GK2-304",
            "Dr. Eng. Ratna Dewi, S.T., M.T.",
            "Close Book",
            "Wajib membawa KTM asli dan kalkulator saintifik.",
          ],
          [
            "UTS",
            "TI2105",
            "Ergonomi & Perancangan Sistem Kerja",
            3,
            "RD",
            "2026-12-14",
            "13:00",
            "15:00",
            "LAB-ERG-01",
            "Ir. Ahmad Fauzi, M.Sc.",
            "Close Book",
            "Hadir 15 menit sebelum ujian dimulai.",
          ],
        ];

  const roomRows: (string | number)[][] = rooms
    .filter((r) => r.is_active)
    .map((r) => [r.room_code, r.building, r.room_type, r.capacity]);

  return buildStyledXlsxWorkbook([
    {
      name: "Jadwal_UTS_UAS",
      columnWidths: [13, 12, 34, 11, 14, 22, 13, 13, 15, 30, 18, 38],
      headers: [
        "Jenis Ujian",
        "Kode MK",
        "Nama Mata Kuliah",
        "Semester",
        "Kelas Paralel",
        "Tanggal Ujian (YYYY-MM-DD)",
        "Jam Mulai",
        "Jam Selesai",
        "Ruangan",
        "Dosen Pengampu",
        "Sifat Ujian",
        "Catatan",
      ],
      rows: sampleRows,
    },
    {
      name: "Daftar_Ruangan_ITERA",
      columnWidths: [16, 26, 18, 16],
      headers: ["Kode Ruang", "Gedung", "Tipe Ruang", "Kapasitas Kursi"],
      rows: roomRows,
    },
  ]);
}
