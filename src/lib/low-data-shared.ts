// Shared by the server (lib/low-data-server.ts) and the browser (lib/low-data.tsx).
// A plain module: constants exported from a "use client" module reach the server as references, not values.

export const LOW_DATA_COOKIE = "sokoni_lite";
export type LowDataMode = "auto" | "on" | "off";
