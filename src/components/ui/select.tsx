import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, wrapperClassName, children, ...props }, ref) => {
    return (
      <div
        className={cn("relative inline-flex w-full items-center", wrapperClassName)}
      >
        <select
          ref={ref}
          className={cn(
            "h-11 md:h-9 w-full cursor-pointer appearance-none rounded-md border border-[#CBD5E1] bg-white pl-3 pr-8 text-[13px] leading-5 text-[#334155] transition-colors duration-state-change hover:border-[#94A3B8] focus-visible:border-[#3288C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 disabled:cursor-not-allowed disabled:bg-[#EEF2F7] disabled:text-[#606F86] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#E2E8F0] dark:hover:border-[#475569] dark:focus-visible:border-[#38BDF8] dark:focus-visible:ring-[#38BDF8]/25 dark:disabled:bg-[#1E293B] dark:disabled:text-[#64748B] dark:[color-scheme:dark]",
            className
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.75}
          className="pointer-events-none absolute right-2.5 h-4 w-4 text-[#606F86] dark:text-[#94A3B8]"
        />
      </div>
    );
  }
);
Select.displayName = "Select";

export { Select };
