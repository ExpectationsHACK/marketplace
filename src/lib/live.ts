"use client";

// One server-sent-events connection per tab (GET /api/me/events) that tells
// the stores something changed: `chat` with a conversation id, `notification`
// when an alert lands. The stores refetch through the usual endpoints, so
// this never carries private data itself. While it's connected the stores
// skip their polling; when it drops, polling takes over again, and a
// reconnect triggers one catch-up refresh for anything missed in between.

type Handlers = {
  chat: (conversationId: string) => void;
  notification: () => void;
  /** Connected again after a gap: refresh, events may have been missed. */
  resync: () => void;
};

const handlers: { [K in keyof Handlers]: Set<Handlers[K]> } = { chat: new Set(), notification: new Set(), resync: new Set() };
let source: EventSource | null = null;
let connected = false;
let everConnected = false;
let users = 0;
let retry: ReturnType<typeof setTimeout> | undefined;
let retryMs = 5_000;

export function isLive() {
  return connected;
}

export function onLive<K extends keyof Handlers>(type: K, handler: Handlers[K]) {
  handlers[type].add(handler);
  return () => handlers[type].delete(handler);
}

function open() {
  if (typeof EventSource === "undefined") return;
  const es = new EventSource("/api/me/events");
  source = es;
  es.onopen = () => {
    connected = true;
    retryMs = 5_000;
    if (everConnected) for (const h of handlers.resync) h();
    everConnected = true;
  };
  es.onerror = () => {
    connected = false;
    // A network blip reconnects by itself; a refused stream (signed out, server down) closes for good.
    if (es.readyState === EventSource.CLOSED && users > 0) {
      source = null;
      retry = setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, 5 * 60_000);
    }
  };
  es.addEventListener("chat", (e) => {
    const { conversationId } = JSON.parse((e as MessageEvent<string>).data) as { conversationId: string };
    for (const h of handlers.chat) h(conversationId);
  });
  es.addEventListener("notification", () => {
    for (const h of handlers.notification) h();
  });
}

/** Holds the connection open while something signed-in is on screen. Returns the release. */
export function startLive(): () => void {
  if (users++ === 0 && !source) open();
  return () => {
    if (--users > 0) return;
    clearTimeout(retry);
    source?.close();
    source = null;
    connected = false;
    everConnected = false;
  };
}
