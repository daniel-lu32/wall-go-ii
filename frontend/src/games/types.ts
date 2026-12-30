import type { BaseView, RoomMeta } from "@/lib/client";

export type ViewProps<V> = {
  view: BaseView & V;
  seat: number | null;
  room: RoomMeta;
  act: (a: Record<string, unknown>) => void;
};
