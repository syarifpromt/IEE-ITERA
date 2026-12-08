"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "iee-dialog-overlay fixed inset-0 z-50 bg-[#111827]/45 dark:bg-[#020617]/75 backdrop-blur-[2px]",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    hideCloseButton?: boolean;
  }
>(({ className, children, hideCloseButton = false, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "iee-dialog-content fixed left-1/2 top-1/2 z-50 flex max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-[#DCE4EE] bg-white text-[#111827] shadow-[0_16px_40px_rgba(15,23,42,0.14)] focus:outline-none dark:border-[#1E293B] dark:bg-[#111827] dark:text-[#F1F5F9] dark:shadow-[0_20px_50px_rgba(2,6,23,0.72)]",
        className
      )}
      {...props}
    >
      {children}
      {!hideCloseButton && (
        <DialogPrimitive.Close
          aria-label="Tutup jendela"
          className="absolute right-3 top-3 inline-flex h-9 w-9 md:h-8 md:w-8 cursor-pointer items-center justify-center rounded-md border border-[#DCE4EE] bg-white text-[#606F86] transition-all duration-150 hover:border-[#CBD5E1] hover:bg-[#F4F7FA] hover:text-[#111827] active:scale-95 focus-visible:outline-none focus-visible:border-[#3288C8] focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8] dark:hover:border-[#475569] dark:hover:bg-[#1E293B] dark:hover:text-[#F1F5F9]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col gap-1 border-b border-[#DCE4EE] px-4 py-3.5 pr-14 sm:px-5 sm:pr-14 dark:border-[#1E293B]",
      className
    )}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse gap-2 border-t border-[#DCE4EE] bg-[#F4F7FA] px-4 py-3 sm:flex-row sm:justify-end sm:px-5 dark:border-[#1E293B] dark:bg-[#0B1120]",
      className
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-sm font-semibold tracking-tight text-[#111827] dark:text-[#F1F5F9]",
      className
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn(
      "text-xs leading-5 text-[#606F86] dark:text-[#94A3B8]",
      className
    )}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
