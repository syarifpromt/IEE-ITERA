"use client";

import * as React from "react";
import {
  Check,
  Copy,
  Download,
  Link2,
  Maximize2,
  Minimize2,
  QrCode,
  Share2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildClassJoinUrl, encodeQrCode } from "@/lib/classroom/qr-code";
import type { ClassRow } from "@/types/database";
import { cn } from "@/lib/utils";

const QUIET_ZONE_MODULES = 4;

function subscribeNoop(): () => void {
  return () => {};
}

function useBrowserOrigin(): string {
  return React.useSyncExternalStore(
    subscribeNoop,
    () => window.location.origin,
    () => "http://localhost:3000"
  );
}

function useCanWebShare(): boolean {
  return React.useSyncExternalStore(
    subscribeNoop,
    () => typeof navigator !== "undefined" && typeof navigator.share === "function",
    () => false
  );
}

export interface ShareClassTarget
  extends Pick<
    ClassRow,
    | "id"
    | "course_code"
    | "course_name"
    | "class_parallel"
    | "academic_year"
    | "join_code"
  > {
  lecturerName?: string;
}

export interface ShareClassQrButtonProps {
  cls: ShareClassTarget;
  variant?: "card" | "banner";
  className?: string;
}

export function ShareClassQrButton({
  cls,
  variant = "card",
  className,
}: ShareClassQrButtonProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Bagikan QR kelas ${cls.course_code} ${cls.class_parallel}`}
        className={cn(
          "group inline-flex cursor-pointer items-center gap-1.5 rounded-md border font-medium transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/25",
          variant === "banner"
            ? "h-10 md:h-8 border-white/30 bg-white/15 px-3 text-xs text-white backdrop-blur-xs hover:border-white/50 hover:bg-white/25"
            : "h-9 md:h-8 border-[#DCE4EE] bg-white px-2.5 text-xs text-[#0B5AA2] hover:border-[#3288C8]/50 hover:bg-[#EAF4FB] dark:border-[#334155] dark:bg-[#162032] dark:text-[#38BDF8] dark:hover:border-[#38BDF8]/50 dark:hover:bg-[#0F2942]",
          className
        )}
      >
        <QrCode
          className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:scale-110"
          strokeWidth={1.85}
          aria-hidden="true"
        />
        <span>{variant === "banner" ? "Bagikan QR" : "QR"}</span>
      </button>

      <ShareClassQrModal cls={cls} open={open} onOpenChange={setOpen} />
    </>
  );
}

export interface ShareClassQrModalProps {
  cls: ShareClassTarget;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShareClassQrModal({
  cls,
  open,
  onOpenChange,
}: ShareClassQrModalProps) {
  const origin = useBrowserOrigin();
  const canWebShare = useCanWebShare();
  const [projectorMode, setProjectorMode] = React.useState(false);
  const [copiedKind, setCopiedKind] = React.useState<"link" | "code" | null>(
    null
  );

  const joinUrl = React.useMemo(
    () => buildClassJoinUrl(origin, cls.join_code),
    [origin, cls.join_code]
  );

  const qr = React.useMemo(() => encodeQrCode(joinUrl), [joinUrl]);

  const svgPathData = React.useMemo(() => {
    const parts: string[] = [];
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          const x = c + QUIET_ZONE_MODULES;
          const y = r + QUIET_ZONE_MODULES;
          parts.push(`M${x} ${y}h1v1h-1z`);
        }
      }
    }
    return parts.join("");
  }, [qr]);

  const totalViewBox = qr.size + QUIET_ZONE_MODULES * 2;

  const copyText = async (value: string, kind: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedKind(kind);
    window.setTimeout(() => {
      setCopiedKind((prev) => (prev === kind ? null : prev));
    }, 1800);
  };

  const handleDownloadPngCard = () => {
    const width = 1080;
    const height = 1340;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#F4F7FA";
    ctx.fillRect(0, 0, width, height);

    // Top Institutional Cobalt Header
    ctx.fillStyle = "#0B5AA2";
    ctx.fillRect(0, 0, width, 250);

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 26px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      "IEE ITERA • PROGRAM STUDI TEKNIK INDUSTRI",
      width / 2,
      78
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 42px system-ui, -apple-system, sans-serif";
    const truncatedTitle =
      cls.course_name.length > 36
        ? `${cls.course_name.slice(0, 35)}…`
        : cls.course_name;
    ctx.fillText(truncatedTitle, width / 2, 142);

    ctx.fillStyle = "#E0F2FE";
    ctx.font = "600 30px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.fillText(
      `${cls.course_code} • Kelas ${cls.class_parallel} • ${cls.academic_year}`,
      width / 2,
      198
    );

    // White QR Card Container
    const cardX = 130;
    const cardY = 300;
    const cardSize = 820;
    ctx.fillStyle = "#FFFFFF";
    ctx.strokeStyle = "#DCE4EE";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardSize, cardSize, 32);
    ctx.fill();
    ctx.stroke();

    // Crisp Pixel-Exact QR Matrix
    const cellPx = Math.floor((cardSize - 80) / totalViewBox);
    const qrDrawSize = cellPx * totalViewBox;
    const qrStartX = Math.floor((width - qrDrawSize) / 2);
    const qrStartY = Math.floor(cardY + (cardSize - qrDrawSize) / 2);

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(qrStartX, qrStartY, qrDrawSize, qrDrawSize);

    ctx.fillStyle = "#0B1120";
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r][c]) {
          ctx.fillRect(
            qrStartX + (c + QUIET_ZONE_MODULES) * cellPx,
            qrStartY + (r + QUIET_ZONE_MODULES) * cellPx,
            cellPx,
            cellPx
          );
        }
      }
    }

    // Join Code Pill & Instruction Footer
    ctx.fillStyle = "#0B5AA2";
    ctx.font = "700 44px ui-monospace, SFMono-Regular, Consolas, monospace";
    ctx.fillText(`KODE KELAS: ${cls.join_code}`, width / 2, 1195);

    ctx.fillStyle = "#475569";
    ctx.font = "500 25px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      "Pindai QR dengan kamera ponsel atau masukkan kode di atas pada menu Kelas Saya",
      width / 2,
      1258
    );

    const dataUrl = canvas.toDataURL("image/png");
    const anchor = document.createElement("a");
    anchor.href = dataUrl;
    anchor.download = `QR-Kelas-${cls.course_code}-${cls.class_parallel}.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const handleNativeShare = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `Gabung Kelas ${cls.course_code} (${cls.class_parallel}) — IEE ITERA`,
        text: `Silakan bergabung ke ruang kelas ${cls.course_name} (Kelas ${cls.class_parallel}) di IEE ITERA dengan kode ${cls.join_code} atau tautan berikut:`,
        url: joinUrl,
      });
    } catch {
      // User cancelled native share sheet
    }
  };

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setProjectorMode(false);
    }
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className={cn(
          "transition-all duration-200",
          projectorMode ? "max-w-2xl" : "max-w-md"
        )}
      >
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="code">{cls.course_code}</Badge>
            <Badge variant="primary">Kelas {cls.class_parallel}</Badge>
            <Badge variant="muted">{cls.academic_year}</Badge>
          </div>
          <DialogTitle className="pt-1 text-base">
            {cls.course_name}
          </DialogTitle>
          <DialogDescription>
            Mahasiswa cukup memindai QR Code ini menggunakan kamera ponsel untuk
            langsung bergabung ke ruang kelas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 overflow-y-auto px-4 py-4 sm:px-5">
          {/* Pure White High-Contrast QR Frame (Always Scannable in Light & Dark Mode) */}
          <div
            className={cn(
              "flex flex-col items-center rounded-2xl border-2 border-[#DCE4EE] bg-white p-3.5 shadow-sm transition-all duration-200 dark:border-[#334155]",
              projectorMode ? "w-full max-w-[380px] p-5" : "w-full max-w-[248px]"
            )}
          >
            <svg
              role="img"
              aria-label={`QR Code gabung kelas ${cls.course_code} ${cls.class_parallel} dengan kode ${cls.join_code}`}
              viewBox={`0 0 ${totalViewBox} ${totalViewBox}`}
              shapeRendering="crispEdges"
              className="h-auto w-full rounded-lg bg-white"
            >
              <rect
                width={totalViewBox}
                height={totalViewBox}
                fill="#FFFFFF"
              />
              <path d={svgPathData} fill="#0B1120" />
            </svg>
          </div>

          {/* Large Readable Join Code Strip */}
          <div className="flex w-full flex-col items-center gap-1 rounded-xl border border-[#DCE4EE] bg-[#F8FAFC] px-4 py-3 text-center dark:border-[#1E293B] dark:bg-[#0F172A]">
            <span className="text-[11px] font-medium uppercase tracking-wider text-[#606F86] dark:text-[#94A3B8]">
              Kode Gabung Manual
            </span>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "font-mono font-bold tracking-[0.22em] text-[#0B5AA2] dark:text-[#38BDF8]",
                  projectorMode ? "text-3xl sm:text-4xl" : "text-2xl"
                )}
              >
                {cls.join_code}
              </span>
              <button
                type="button"
                onClick={() => copyText(cls.join_code, "code")}
                aria-label={`Salin kode ${cls.join_code}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-[#DCE4EE] bg-white text-[#606F86] transition-colors hover:border-[#3288C8] hover:text-[#0B5AA2] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8] dark:hover:text-[#38BDF8]"
              >
                {copiedKind === "code" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-[#34D399]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Direct Share Link Box */}
          <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-[#DCE4EE] bg-white px-3 py-2 dark:border-[#1E293B] dark:bg-[#162032]">
            <div className="flex min-w-0 items-center gap-2">
              <Link2
                className="h-3.5 w-3.5 shrink-0 text-[#0B5AA2] dark:text-[#38BDF8]"
                aria-hidden="true"
              />
              <span className="truncate font-mono text-xs text-slate-600 dark:text-[#CBD5E1]">
                {joinUrl}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0"
              onClick={() => copyText(joinUrl, "link")}
            >
              {copiedKind === "link" ? (
                <>
                  <Check
                    className="text-emerald-600 dark:text-[#34D399]"
                    aria-hidden="true"
                  />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy aria-hidden="true" />
                  <span>Salin Link</span>
                </>
              )}
            </Button>
          </div>
        </div>

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setProjectorMode((prev) => !prev)}
          >
            {projectorMode ? (
              <>
                <Minimize2 aria-hidden="true" />
                <span>Ukuran Normal</span>
              </>
            ) : (
              <>
                <Maximize2 aria-hidden="true" />
                <span>Mode Proyektor</span>
              </>
            )}
          </Button>

          <div className="flex flex-wrap items-center gap-2">
            {canWebShare && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleNativeShare}
              >
                <Share2 aria-hidden="true" />
                <span>Bagikan</span>
              </Button>
            )}
            <Button type="button" size="sm" onClick={handleDownloadPngCard}>
              <Download aria-hidden="true" />
              <span>Unduh Gambar QR</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
