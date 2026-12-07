import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-all duration-150 ease-[cubic-bezier(0.2,0,0,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:border-[#3288C8] focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75] cursor-pointer select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#0B5AA2] text-white hover:bg-[#084782] shadow-[0_1px_2px_rgba(11,90,162,0.18)] hover:shadow-[0_4px_12px_rgba(11,90,162,0.22)]",
        secondary:
          "border border-[#DCE4EE] bg-white text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F4F7FA] hover:text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.03)]",
        outline:
          "border border-[#DCE4EE] bg-white text-[#334155] hover:border-[#CBD5E1] hover:bg-[#F4F7FA] hover:text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.03)]",
        ghost:
          "text-[#606F86] hover:bg-[#EEF2F7] hover:text-[#111827]",
        tint:
          "border border-[#DCE4EE] bg-white text-[#0B5AA2] hover:border-[#3288C8]/45 hover:bg-[#EAF4FB]/70",
        destructive:
          "bg-[#C81E1E] text-white hover:bg-[#A61717]",
        link: "text-[#0B5AA2] underline-offset-4 hover:underline h-auto px-0",
      },
      size: {
        default: "h-11 md:h-9 px-3.5 text-[13px] leading-5",
        lg: "h-11 md:h-10 px-4 text-[13px] leading-5",
        sm: "h-10 lg:h-8 px-2.5 text-xs leading-4",
        icon: "h-11 w-11 md:h-9 md:w-9 p-0",
        "icon-sm": "h-10 w-10 lg:h-8 lg:w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
