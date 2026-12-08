"use client";

import * as React from "react";
import { GripVertical } from "lucide-react";
import {
  Group,
  Panel,
  Separator,
  type GroupProps,
  type PanelProps,
  type SeparatorProps,
} from "react-resizable-panels";
import { cn } from "@/lib/utils";

export function ResizablePanelGroup({ className, ...props }: GroupProps) {
  return (
    <Group
      className={cn(
        "flex h-full w-full data-[orientation=vertical]:flex-col",
        className
      )}
      {...props}
    />
  );
}

export function ResizablePanel({ className, ...props }: PanelProps) {
  return <Panel className={cn("min-w-0 min-h-0", className)} {...props} />;
}

export interface ResizableHandleProps extends SeparatorProps {
  withHandle?: boolean;
}

export function ResizableHandle({
  withHandle = true,
  className,
  ...props
}: ResizableHandleProps) {
  return (
    <Separator
      className={cn(
        "relative flex w-1.5 shrink-0 cursor-col-resize items-center justify-center bg-[#DCE4EE] transition-colors hover:bg-[#3288C8]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3288C8]/30 data-[separator=active]:bg-[#0B5AA2] dark:bg-[#1E293B] dark:hover:bg-[#38BDF8]/40 dark:data-[separator=active]:bg-[#38BDF8]",
        className
      )}
      {...props}
    >
      {withHandle && (
        <div className="z-10 flex h-7 w-3.5 items-center justify-center rounded-[4px] border border-[#CBD5E1] bg-white text-[#606F86] dark:border-[#334155] dark:bg-[#162032] dark:text-[#94A3B8]">
          <GripVertical className="h-3 w-3" aria-hidden="true" />
        </div>
      )}
    </Separator>
  );
}
