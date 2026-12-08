import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-semibold leading-4 transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        // Stitch Soft-Tinted Semantic Badges — Clean & Dot-Free across Light and Dark Mode
        default:
          "border border-[#3288C8]/25 bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/30 dark:bg-[#0F2942] dark:text-[#7DD3FC]",
        primary:
          "border border-[#3288C8]/25 bg-[#EAF4FB] text-[#0B5AA2] dark:border-[#38BDF8]/30 dark:bg-[#0F2942] dark:text-[#7DD3FC]",
        success:
          "border border-[#059669]/25 bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399]/30 dark:bg-[#0A2920] dark:text-[#6EE7B7]",
        gold:
          "border border-[#C9A236]/30 bg-[#FDF8E8] text-[#7A5D13] dark:border-[#FBBF24]/30 dark:bg-[#2A2210] dark:text-[#FBBF24]",
        error:
          "border border-[#C81E1E]/25 bg-[#FEF2F2] text-[#B91C1C] dark:border-[#F87171]/35 dark:bg-[#2C1215] dark:text-[#FCA5A5]",
        muted:
          "border border-[#DCE4EE] bg-[#EEF2F7] text-[#475569] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]",
        dot:
          "border border-[#DCE4EE] bg-[#EEF2F7] text-[#475569] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#CBD5E1]",
        code:
          "border border-[#DCE4EE] bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#111827] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export type BadgeDotTone =
  | "emerald"
  | "cerulean"
  | "gold"
  | "red"
  | "slate"
  | "none";

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dotTone?: BadgeDotTone;
  pulseDot?: boolean;
}

function Badge({
  className,
  variant = "default",
  dotTone: _dotTone,
  pulseDot = false,
  children,
  ...props
}: BadgeProps) {
  void _dotTone;

  return (
    <span
      className={cn(
        badgeVariants({ variant }),
        pulseDot && "animate-pulse",
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
