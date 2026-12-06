import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium leading-4 transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        // Stitch-Palette Neutral Status Dot Badges (calm white surface, #DCE4EE hairline, 6px Stitch semantic dot)
        default:
          "border border-[#DCE4EE] bg-white text-[#334155] [&>svg]:hidden",
        success:
          "border border-[#DCE4EE] bg-white text-[#334155] [&>svg]:hidden",
        gold:
          "border border-[#DCE4EE] bg-white text-[#334155] [&>svg]:hidden",
        error:
          "border border-[#DCE4EE] bg-white text-[#334155] [&>svg]:hidden",
        dot:
          "border border-[#DCE4EE] bg-white text-[#334155] [&>svg]:hidden",
        // Brand-tinted & monospace terminal chips using Stitch MCP palette
        primary:
          "border border-[#3288C8]/30 bg-[#EAF4FB] text-[#0B5AA2]",
        muted:
          "border border-[#DCE4EE] bg-[#EEF2F7] text-[#606F86]",
        code:
          "border border-[#DCE4EE] bg-[#EEF2F7] px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#111827]",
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

const DOT_TONE_CLASS: Record<Exclude<BadgeDotTone, "none">, string> = {
  emerald: "bg-[#059669]",
  cerulean: "bg-[#3288C8]",
  gold: "bg-[#C9A236]",
  red: "bg-[#C81E1E]",
  slate: "bg-[#606F86]",
};

function resolveDotTone(
  variant: VariantProps<typeof badgeVariants>["variant"],
  explicitDot?: BadgeDotTone
): BadgeDotTone {
  if (explicitDot) return explicitDot;
  switch (variant) {
    case "success":
      return "emerald";
    case "default":
    case "dot":
      return "cerulean";
    case "gold":
      return "gold";
    case "error":
      return "red";
    default:
      return "none";
  }
}

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dotTone?: BadgeDotTone;
  pulseDot?: boolean;
}

function Badge({
  className,
  variant = "default",
  dotTone,
  pulseDot = false,
  children,
  ...props
}: BadgeProps) {
  const tone = resolveDotTone(variant, dotTone);

  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {tone !== "none" && (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full",
            DOT_TONE_CLASS[tone],
            pulseDot && "animate-pulse"
          )}
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
