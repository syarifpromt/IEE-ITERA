import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 md:h-9 w-full rounded-md border border-[#CBD5E1] bg-white px-3 text-[13px] leading-5 text-[#111827] transition-[border-color,box-shadow,background-color] duration-150 ease-out placeholder:text-[#606F86]/75 hover:border-[#94A3B8] focus-visible:border-[#3288C8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 disabled:cursor-not-allowed disabled:bg-[#EEF2F7] disabled:text-[#606F86] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] dark:hover:border-[#475569] dark:focus-visible:border-[#38BDF8] dark:focus-visible:ring-[#38BDF8]/25 dark:disabled:bg-[#1E293B] dark:disabled:text-[#64748B] dark:[color-scheme:dark]",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
