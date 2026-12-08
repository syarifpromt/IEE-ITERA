"use client";

import * as React from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  SunDim,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Serve matching PDF.js worker statically from /public/pdf.worker.min.mjs
pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

export interface PdfCanvasInnerProps {
  fileUrl: string;
  title?: string;
  downloadFileName?: string;
  initialPage?: number;
  onPageChange?: (page: number) => void;
  className?: string;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.25;
const ZOOM_STEP = 0.15;

export default function PdfCanvasInner({
  fileUrl,
  title,
  downloadFileName,
  initialPage = 1,
  onPageChange,
  className,
}: PdfCanvasInnerProps) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = React.useState<number>(680);
  const [numPages, setNumPages] = React.useState<number>(0);
  const [pageNumber, setPageNumber] = React.useState<number>(
    Math.max(1, initialPage)
  );
  const [zoomFactor, setZoomFactor] = React.useState<number>(1);
  const [isFitWidth, setIsFitWidth] = React.useState<boolean>(true);
  const [dimPaper, setDimPaper] = React.useState<boolean>(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  // Dynamically measure container width for ergonomic Fit-Width on mobile & desktop
  React.useEffect(() => {
    const element = stageRef.current;
    if (!element) return;

    const updateWidth = () => {
      const nextWidth = Math.floor(element.clientWidth);
      if (nextWidth > 0) {
        setStageWidth(nextWidth);
      }
    };

    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const goToPage = React.useCallback(
    (target: number) => {
      const bounded = Math.max(1, Math.min(numPages || 1, target));
      setPageNumber(bounded);
      onPageChange?.(bounded);
    },
    [numPages, onPageChange]
  );

  const handleZoomOut = () => {
    setIsFitWidth(false);
    setZoomFactor((prev) =>
      Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2)))
    );
  };

  const handleZoomIn = () => {
    setIsFitWidth(false);
    setZoomFactor((prev) =>
      Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2)))
    );
  };

  const handleFitWidth = () => {
    setIsFitWidth(true);
    setZoomFactor(1);
  };

  const horizontalPadding = stageWidth < 640 ? 24 : 48;
  const baseFitWidth = Math.max(260, stageWidth - horizontalPadding);
  const computedPageWidth = Math.round(baseFitWidth * zoomFactor);
  const zoomPercent = Math.round(zoomFactor * 100);

  return (
    <div
      className={cn(
        "flex h-full min-h-[280px] sm:min-h-[420px] w-full flex-col overflow-hidden rounded-lg border border-[#DCE4EE] bg-white dark:border-[#1E293B] dark:bg-[#111827]",
        className
      )}
    >
      {/* Compact Precision PDF Toolbar (Single-row on 360px mobile & desktop) */}
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-[#DCE4EE] bg-[#F4F7FA] px-1.5 py-1.5 sm:gap-2 sm:px-3 dark:border-[#1E293B] dark:bg-[#162032]">
        {/* Page Navigation */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => goToPage(pageNumber - 1)}
            disabled={pageNumber <= 1 || numPages <= 1}
            aria-label="Halaman sebelumnya"
            className="h-7 w-7 sm:h-9 sm:w-9 lg:h-8 lg:w-8"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </Button>

          <div className="flex h-7 sm:h-9 lg:h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 sm:px-2.5 dark:border-[#334155] dark:bg-[#0F172A]">
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-[#94A3B8]">
              Hal
            </span>
            {numPages > 1 ? (
              <select
                aria-label="Pilih halaman file"
                value={pageNumber}
                onChange={(e) => goToPage(Number(e.target.value))}
                className="cursor-pointer bg-transparent font-mono text-xs tabular-nums text-slate-900 focus:outline-none dark:text-[#F1F5F9] dark:[color-scheme:dark]"
              >
                {Array.from({ length: numPages }, (_, idx) => idx + 1).map(
                  (num) => (
                    <option key={num} value={num} className="dark:bg-[#0F172A]">
                      {num}
                    </option>
                  )
                )}
              </select>
            ) : (
              <span className="font-mono text-xs tabular-nums text-slate-900 dark:text-[#F1F5F9]">
                {numPages > 0 ? pageNumber : "-"}
              </span>
            )}
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-[#94A3B8]">
              / {numPages > 0 ? numPages : "-"}
            </span>
          </div>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => goToPage(pageNumber + 1)}
            disabled={numPages <= 1 || pageNumber >= numPages}
            aria-label="Halaman berikutnya"
            className="h-7 w-7 sm:h-9 sm:w-9 lg:h-8 lg:w-8"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Zoom, Fit-Width & Optional Night Paper Dim Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={handleZoomOut}
            disabled={zoomFactor <= MIN_ZOOM}
            aria-label="Perkecil tampilan file"
            className="h-7 w-7 sm:h-9 sm:w-9 lg:h-8 lg:w-8"
          >
            <ZoomOut className="h-4 w-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFitWidth}
            className={cn(
              "h-7 px-1.5 sm:h-9 sm:px-3 lg:h-8",
              isFitWidth &&
                "border-[#3288C8]/50 bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/50 dark:bg-[#0F2942] dark:text-[#38BDF8]"
            )}
            aria-pressed={isFitWidth}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Fit</span>
            <span className="font-mono text-xs tabular-nums">
              {zoomPercent}%
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={handleZoomIn}
            disabled={zoomFactor >= MAX_ZOOM}
            aria-label="Perbesar tampilan file"
            className="h-7 w-7 sm:h-9 sm:w-9 lg:h-8 lg:w-8"
          >
            <ZoomIn className="h-4 w-4" aria-hidden="true" />
          </Button>

          {/* Optional Night Paper Dimmer (Visible in Dark Mode; keeps original ink accurate by default) */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setDimPaper((prev) => !prev)}
            aria-pressed={dimPaper}
            aria-label="Redupkan kecerahan kertas file"
            title={
              dimPaper
                ? "Kertas diredupkan — klik untuk putih asli"
                : "Redupkan putih kertas untuk baca malam"
            }
            className={cn(
              "hidden dark:inline-flex h-7 w-7 px-0 sm:h-9 sm:w-auto sm:px-2.5 lg:h-8",
              dimPaper &&
                "dark:border-[#FBBF24]/50 dark:bg-[#2A2210] dark:text-[#FBBF24]"
            )}
          >
            <SunDim className="h-4 w-4" aria-hidden="true" />
            <span className="hidden xl:inline">Redupkan Kertas</span>
          </Button>

          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-7 w-7 px-0 sm:h-9 sm:w-auto sm:px-3 lg:h-8"
          >
            <a
              href={fileUrl}
              download={downloadFileName || true}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Unduh file ${title ?? ""}`}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Unduh</span>
            </a>
          </Button>
        </div>
      </div>

      {/* Stitch MCP Anti-Glare PDF Stage Backdrop (#E4ECF4 -> #0F172A in Dark Mode) */}
      <div
        ref={stageRef}
        className="relative flex-1 overflow-auto bg-[#E4ECF4] p-3 sm:p-5 dark:bg-[#0F172A]"
      >
        {loadError ? (
          <div className="mx-auto my-8 max-w-md rounded-md border border-error/30 bg-surface p-6 text-center shadow-sm flex flex-col items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error-tint text-on-error-tint">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="font-title text-title-md text-on-surface">
              Pratinjau File Tidak Dapat Dimuat
            </h3>
            <p className="font-body text-label-md text-on-surface-variant">
              {loadError}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button asChild size="sm">
                <a
                  href={fileUrl}
                  download={downloadFileName || true}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh File</span>
                </a>
              </Button>
              <Button asChild variant="outline" size="sm">
                <a href={fileUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  <span>Buka di Tab Baru</span>
                </a>
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex min-w-full justify-center">
            <Document
              file={fileUrl}
              onLoadSuccess={({ numPages: loadedTotal }) => {
                setNumPages(loadedTotal);
                setLoadError(null);
                setPageNumber((current) =>
                  Math.min(Math.max(1, current), loadedTotal)
                );
              }}
              onLoadError={(error) => {
                setLoadError(
                  error?.message ||
                    "Terjadi kendala saat menampilkan file di browser."
                );
              }}
              loading={
                <div className="flex min-h-[360px] w-full max-w-[680px] flex-col items-center justify-center gap-3 rounded-md border border-outline-variant bg-surface p-8 text-on-surface-muted shadow-sm">
                  <Loader2
                    className="h-7 w-7 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  <span className="font-label text-label-md">
                    Memuat file...
                  </span>
                </div>
              }
              className="flex flex-col items-center"
            >
              <div
                className={cn(
                  "overflow-hidden rounded-[4px] border border-slate-300/80 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.08)] transition-[filter] duration-200 dark:border-[#334155] dark:shadow-[0_4px_20px_rgba(2,6,23,0.55)]",
                  dimPaper &&
                    "dark:brightness-[0.88] dark:contrast-[1.03] dark:sepia-[0.06]"
                )}
              >
                <Page
                  pageNumber={pageNumber}
                  width={computedPageWidth}
                  renderAnnotationLayer
                  renderTextLayer
                  loading={
                    <div
                      style={{ width: computedPageWidth, minHeight: 420 }}
                      className="flex items-center justify-center bg-surface text-on-surface-muted"
                    >
                      <Loader2
                        className="h-6 w-6 animate-spin text-primary"
                        aria-hidden="true"
                      />
                    </div>
                  }
                />
              </div>
            </Document>
          </div>
        )}
      </div>
    </div>
  );
}
