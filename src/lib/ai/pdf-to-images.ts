import * as mupdf from "mupdf";

export interface PdfRasterizeOptions {
  maxPages?: number;
  targetWidthPx?: number;
  jpegQuality?: number;
}

export interface RenderedPdfPageImage {
  pageNumber: number;
  width: number;
  height: number;
  mimeType: "image/jpeg";
  base64: string;
  dataUrl: string;
  byteLength: number;
}

export interface PdfRasterizeResult {
  totalPagesInPdf: number;
  renderedPageCount: number;
  truncated: boolean;
  pages: RenderedPdfPageImage[];
}

const DEFAULT_MAX_PAGES = 15;
const DEFAULT_TARGET_WIDTH_PX = 1400;
const DEFAULT_JPEG_QUALITY = 82;

function toUint8Array(input: Buffer | Uint8Array | ArrayBuffer): Uint8Array {
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  if (Buffer.isBuffer(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  return input;
}

/**
 * Rasterizes PDF pages on the Node.js server into crisp, memory-efficient JPEG base64
 * images using MuPDF WebAssembly (no native C++ bindings required).
 *
 * Defaults aligned with IEE ITERA PRD:
 * - maxPages: 15
 * - targetWidthPx: ~1400px (crisp handwritten math/tables without oversized payloads)
 * - jpegQuality: 82 (~0.82)
 */
export async function renderPdfBufferToJpegImages(
  pdfInput: Buffer | Uint8Array | ArrayBuffer,
  options?: PdfRasterizeOptions
): Promise<PdfRasterizeResult> {
  const bytes = toUint8Array(pdfInput);
  if (bytes.byteLength === 0) {
    throw new Error("File kosong dan tidak dapat diproses menjadi gambar.");
  }

  const maxPages = Math.max(
    1,
    Math.min(DEFAULT_MAX_PAGES, Math.floor(options?.maxPages ?? DEFAULT_MAX_PAGES))
  );
  const targetWidthPx = Math.max(
    600,
    Math.min(2000, Math.floor(options?.targetWidthPx ?? DEFAULT_TARGET_WIDTH_PX))
  );
  const jpegQuality = Math.max(
    40,
    Math.min(95, Math.round(options?.jpegQuality ?? DEFAULT_JPEG_QUALITY))
  );

  const doc = mupdf.Document.openDocument(bytes, "application/pdf");

  try {
    const totalPagesInPdf = doc.countPages();
    if (totalPagesInPdf <= 0) {
      throw new Error("File tidak memiliki halaman yang dapat dibaca.");
    }

    const pagesToRender = Math.min(totalPagesInPdf, maxPages);
    const pages: RenderedPdfPageImage[] = [];

    for (let pageIdx = 0; pageIdx < pagesToRender; pageIdx++) {
      const page = doc.loadPage(pageIdx);
      try {
        const [x0, , x1] = page.getBounds();
        const rawWidthPt = Math.max(1, x1 - x0);
        const scale = Math.min(2.5, Math.max(0.5, targetWidthPx / rawWidthPt));
        const matrix = mupdf.Matrix.scale(scale, scale);

        // alpha MUST be false because JPEG encoding requires opaque RGB pixels
        const pixmap = page.toPixmap(
          matrix,
          mupdf.ColorSpace.DeviceRGB,
          false,
          true
        );

        try {
          const width = pixmap.getWidth();
          const height = pixmap.getHeight();
          const jpegBytes = pixmap.asJPEG(jpegQuality);
          const base64 = Buffer.from(jpegBytes).toString("base64");

          pages.push({
            pageNumber: pageIdx + 1,
            width,
            height,
            mimeType: "image/jpeg",
            base64,
            dataUrl: `data:image/jpeg;base64,${base64}`,
            byteLength: jpegBytes.byteLength,
          });
        } finally {
          pixmap.destroy();
        }
      } finally {
        page.destroy();
      }
    }

    return {
      totalPagesInPdf,
      renderedPageCount: pages.length,
      truncated: totalPagesInPdf > pagesToRender,
      pages,
    };
  } finally {
    doc.destroy();
  }
}
