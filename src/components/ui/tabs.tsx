"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

type TabsVariant = "segmented" | "underline";

const TabsVariantContext = React.createContext<TabsVariant>("segmented");

const Tabs = TabsPrimitive.Root;

export interface TabsListProps
  extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.List> {
  variant?: TabsVariant;
}

const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  TabsListProps
>(({ className, variant = "segmented", ...props }, ref) => (
  <TabsVariantContext.Provider value={variant}>
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        variant === "underline"
          ? "inline-flex w-full items-center justify-start gap-6 border-b border-[#DCE4EE] bg-transparent p-0 text-[#606F86] dark:border-[#1E293B] dark:text-[#94A3B8]"
          : "inline-flex w-full items-center justify-center rounded-md border border-[#DCE4EE] bg-[#EEF2F7] p-0.5 text-[#606F86] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#94A3B8]",
        className
      )}
      {...props}
    />
  </TabsVariantContext.Provider>
));
TabsList.displayName = TabsPrimitive.List.displayName;

export interface TabsTriggerProps
  extends React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger> {
  variant?: TabsVariant;
}

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, variant, ...props }, ref) => {
  const ctxVariant = React.useContext(TabsVariantContext);
  const resolved = variant ?? ctxVariant;

  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        resolved === "underline"
          ? "inline-flex min-h-[40px] md:min-h-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap border-b-2 border-transparent px-0.5 pb-2.5 pt-1 text-[13px] font-medium text-[#606F86] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-[#111827] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:border-[#0B5AA2] data-[state=active]:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:data-[state=active]:border-[#38BDF8] dark:data-[state=active]:text-[#F1F5F9]"
          : "inline-flex h-10 md:h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[4px] px-3 text-[13px] font-medium text-[#606F86] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:text-[#111827] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-white data-[state=active]:text-[#0B5AA2] data-[state=active]:shadow-[0_1px_2px_rgba(17,24,39,0.06)] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9] dark:data-[state=active]:bg-[#1E293B] dark:data-[state=active]:text-[#38BDF8] dark:data-[state=active]:shadow-[0_1px_2px_rgba(2,6,23,0.45)]",
        className
      )}
      {...props}
    />
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      "animate-iee-fade-up focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/20",
      className
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
