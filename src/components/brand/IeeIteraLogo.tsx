import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface IeeIteraLogoProps {
  variant?: "on-light" | "on-dark";
  size?: "sm" | "md" | "lg";
  showSubtitle?: boolean;
  subtitleText?: string;
  href?: string;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    box: "h-9 w-9 rounded-[8px] p-1",
    img: 36,
    imgDark: 28,
    title: "text-[16px] leading-none",
    subtitle: "text-[12px] leading-4 mt-0.5",
    gap: "gap-3",
  },
  md: {
    box: "h-12 w-12 rounded-[8px] p-1.5",
    img: 40,
    imgDark: 36,
    title: "text-[18px] leading-none",
    subtitle: "text-[12px] leading-4 mt-1",
    gap: "gap-3.5",
  },
  lg: {
    box: "h-12 w-12 rounded-[8px] p-1.5",
    img: 44,
    imgDark: 36,
    title: "text-[20px] leading-none",
    subtitle: "text-[13px] leading-4 mt-1",
    gap: "gap-3.5",
  },
} as const;

export function IeeIteraLogo({
  variant = "on-light",
  size = "sm",
  showSubtitle = true,
  subtitleText = "Teknik Industri • ITERA",
  href,
  className,
}: IeeIteraLogoProps) {
  const s = SIZE_CONFIG[size];
  const isDark = variant === "on-dark";

  const content = (
    <div className={cn("inline-flex items-center", s.gap, className)}>
      {isDark ? (
        <div
          className={cn(
            "flex shrink-0 items-center justify-center bg-white",
            s.box
          )}
        >
          <Image
            src="/logo-ti-itera.png"
            alt="Logo Program Studi Teknik Industri ITERA"
            width={s.imgDark}
            height={s.imgDark}
            loading="eager"
            className="object-contain"
          />
        </div>
      ) : (
        <Image
          src="/logo-ti-itera.png"
          alt="Logo Program Studi Teknik Industri ITERA"
          width={s.img}
          height={s.img}
          loading="eager"
          className="shrink-0 rounded-[7px] object-contain dark:bg-white/95 dark:p-0.5"
        />
      )}
      <div className="flex min-w-0 flex-col">
        <span
          className={cn(
            "truncate font-bold tracking-tight",
            s.title,
            isDark ? "text-white" : "text-[#111827] dark:text-[#F1F5F9]"
          )}
        >
          IEE ITERA
        </span>
        {showSubtitle && (
          <span
            className={cn(
              "truncate font-medium",
              s.subtitle,
              isDark ? "text-white/80" : "text-[#606F86] dark:text-[#94A3B8]"
            )}
          >
            {subtitleText}
          </span>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="inline-flex min-w-0 max-w-full rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/25"
      >
        {content}
      </Link>
    );
  }

  return content;
}
