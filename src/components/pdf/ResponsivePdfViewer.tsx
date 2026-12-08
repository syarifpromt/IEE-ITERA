"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import type { PdfCanvasInnerProps } from "./PdfCanvasInner";

const PdfCanvasInner = dynamic(() => import("./PdfCanvasInner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-[280px] sm:min-h-[420px] w-full flex-col items-center justify-center gap-3 rounded-md border border-outline-variant bg-surface-stage p-8 text-on-surface-variant">
      <Loader2
        className="h-7 w-7 animate-spin text-primary"
        aria-hidden="true"
      />
      <span className="font-label text-label-md">
        Menyiapkan pratinjau file...
      </span>
    </div>
  ),
});

export type ResponsivePdfViewerProps = PdfCanvasInnerProps;

export function ResponsivePdfViewer(props: ResponsivePdfViewerProps) {
  return <PdfCanvasInner key={props.fileUrl} {...props} />;
}
