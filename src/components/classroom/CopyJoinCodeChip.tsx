"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CopyJoinCodeChipProps {
  joinCode: string;
  compact?: boolean;
  className?: string;
}

export function CopyJoinCodeChip({
  joinCode,
  compact = false,
  className,
}: CopyJoinCodeChipProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = joinCode;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={`Salin kode kelas ${joinCode}`}
      className={cn(
        "group inline-flex h-10 md:h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 font-mono text-xs font-medium tabular-nums transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:border-[#3288C8] focus-visible:ring-2 focus-visible:ring-[#3288C8]/20",
        copied
          ? "border-[#059669]/40 bg-[#ECFDF5] text-[#065F46] shadow-[0_2px_8px_rgba(5,150,105,0.14)] dark:border-[#34D399]/45 dark:bg-[#0A2920] dark:text-[#6EE7B7]"
          : "border-[#DCE4EE] bg-[#EEF2F7] text-[#111827] hover:border-[#3288C8]/45 hover:bg-[#EAF4FB] hover:text-[#0B5AA2] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:border-[#38BDF8]/50 dark:hover:bg-[#0F2942] dark:hover:text-[#38BDF8]",
        compact && "h-9 md:h-8 px-2",
        className
      )}
    >
      {copied ? (
        <Check
          className="animate-iee-check-pop h-3.5 w-3.5 shrink-0 text-[#059669] dark:text-[#34D399]"
          strokeWidth={2.25}
          aria-hidden="true"
        />
      ) : (
        <Copy
          className="h-3.5 w-3.5 shrink-0 text-[#606F86] transition-transform duration-150 group-hover:scale-110 group-hover:text-[#0B5AA2] dark:text-[#94A3B8] dark:group-hover:text-[#38BDF8]"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      )}
      <span>
        {copied
          ? `Tersalin: ${joinCode}`
          : compact
            ? joinCode
            : `Kode Kelas: ${joinCode}`}
      </span>
    </button>
  );
}
