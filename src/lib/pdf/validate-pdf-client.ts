import { PDFDocument } from "pdf-lib";

export const DEFAULT_MAX_PDF_SIZE_MB = 10;
export const DEFAULT_MAX_PDF_PAGES = 15;

export interface ValidatePdfOptions {
  maxSizeMb?: number;
  maxPages?: number | null; // null = tidak membatasi jumlah halaman (misal slide materi kuliah)
}

export type PdfValidationResult =
  | {
      valid: true;
      pageCount: number;
      fileSizeBytes: number;
      formattedSize: string;
    }
  | {
      valid: false;
      code:
        | "INVALID_EXTENSION"
        | "EMPTY_FILE"
        | "FILE_TOO_LARGE"
        | "ENCRYPTED_PDF"
        | "CORRUPT_PDF"
        | "TOO_MANY_PAGES";
      message: string;
      pageCount?: number;
      fileSizeBytes?: number;
    };

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function validatePdfBuffer(
  bytes: Uint8Array | ArrayBuffer,
  fileName: string,
  mimeType: string,
  options: ValidatePdfOptions = {}
): Promise<PdfValidationResult> {
  const maxSizeMb = options.maxSizeMb ?? DEFAULT_MAX_PDF_SIZE_MB;
  const maxPages =
    options.maxPages === undefined ? DEFAULT_MAX_PDF_PAGES : options.maxPages;
  const maxBytes = maxSizeMb * 1024 * 1024;

  const isPdfExt = fileName.trim().toLowerCase().endsWith(".pdf");
  const isPdfMime =
    mimeType === "" ||
    mimeType.toLowerCase() === "application/pdf" ||
    mimeType.toLowerCase() === "application/x-pdf";

  if (!isPdfExt || !isPdfMime) {
    return {
      valid: false,
      code: "INVALID_EXTENSION",
      message: "Format file tidak didukung. Pilih file dokumen yang valid.",
    };
  }

  const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const fileSizeBytes = uint8.byteLength;

  if (fileSizeBytes === 0) {
    return {
      valid: false,
      code: "EMPTY_FILE",
      message: "File kosong (0 byte). Pilih file yang valid.",
      fileSizeBytes,
    };
  }

  if (fileSizeBytes > maxBytes) {
    return {
      valid: false,
      code: "FILE_TOO_LARGE",
      message: `Ukuran file ${formatFileSize(fileSizeBytes)} melebihi batas maksimal ${maxSizeMb} MB.`,
      fileSizeBytes,
    };
  }

  // Load WITHOUT ignoreEncryption so encrypted/password-protected PDFs are rejected
  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(uint8, {
      ignoreEncryption: false,
    });
  } catch (err) {
    const errMessage = err instanceof Error ? err.message.toLowerCase() : "";
    if (errMessage.includes("encrypt")) {
      return {
        valid: false,
        code: "ENCRYPTED_PDF",
        message:
          "File terproteksi kata sandi/enkripsi tidak diizinkan. Simpan ulang tanpa proteksi lalu unggah kembali.",
        fileSizeBytes,
      };
    }
    return {
      valid: false,
      code: "CORRUPT_PDF",
      message:
        "File rusak atau tidak dapat dibaca. Pastikan file dapat dibuka normal sebelum diunggah.",
      fileSizeBytes,
    };
  }

  if (pdfDoc.isEncrypted) {
    return {
      valid: false,
      code: "ENCRYPTED_PDF",
      message:
        "File terenkripsi tidak dapat diproses. Mohon unggah file tanpa enkripsi.",
      fileSizeBytes,
    };
  }

  const pageCount = pdfDoc.getPageCount();
  if (pageCount < 1) {
    return {
      valid: false,
      code: "CORRUPT_PDF",
      message: "File tidak memiliki halaman yang dapat dibaca.",
      fileSizeBytes,
      pageCount,
    };
  }

  if (maxPages !== null && pageCount > maxPages) {
    return {
      valid: false,
      code: "TOO_MANY_PAGES",
      message: `Jumlah halaman file (${pageCount} halaman) melebihi batas maksimal ${maxPages} halaman.`,
      fileSizeBytes,
      pageCount,
    };
  }

  return {
    valid: true,
    pageCount,
    fileSizeBytes,
    formattedSize: formatFileSize(fileSizeBytes),
  };
}

export async function validatePdfFile(
  file: File,
  options: ValidatePdfOptions = {}
): Promise<PdfValidationResult> {
  const maxSizeMb = options.maxSizeMb ?? DEFAULT_MAX_PDF_SIZE_MB;
  const maxBytes = maxSizeMb * 1024 * 1024;

  // Fast fail size check before allocating ArrayBuffer for huge files
  if (file.size > maxBytes) {
    return {
      valid: false,
      code: "FILE_TOO_LARGE",
      message: `Ukuran file ${formatFileSize(file.size)} melebihi batas maksimal ${maxSizeMb} MB.`,
      fileSizeBytes: file.size,
    };
  }

  const buffer = await file.arrayBuffer();
  return validatePdfBuffer(buffer, file.name, file.type, options);
}

export function slugifyPdfFileName(fileName: string, fallback = "dokumen"): string {
  const withoutExt = fileName.replace(/\.pdf$/i, "");
  const clean = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 64);
  return `${clean || fallback}.pdf`;
}
