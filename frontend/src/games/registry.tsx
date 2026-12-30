"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { Spinner } from "@/components/ui";
import type { ViewProps } from "./types";
import BlindBluffArt from "./blind-bluff/Art";
import MonochromeArt from "./monochrome/Art";
import InTheRedArt from "./in-the-red/Art";

function Loading() {
  return (
    <div className="flex h-64 items-center justify-center gap-3 rounded-3xl bg-felt text-gold-200 frame-gold">
      <Spinner /> Setting the table…
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyView = ComponentType<ViewProps<any>>;

export const ARTS: Record<string, ComponentType> = {
  "in-the-red": InTheRedArt,
  monochrome: MonochromeArt,
  "blind-bluff": BlindBluffArt,
};

export const VIEWS: Record<string, AnyView> = {
  "in-the-red": dynamic(() => import("./in-the-red/View"), { ssr: false, loading: Loading }),
  monochrome: dynamic(() => import("./monochrome/View"), { ssr: false, loading: Loading }),
  "blind-bluff": dynamic(() => import("./blind-bluff/View"), { ssr: false, loading: Loading }),
};
