"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { Conversation, ConversationSummary, Message } from "./types";
import { api } from "./api/client";
import { isLive, onLive } from "./live";

// Chats about items: the list behind the desktop chat bar, the chat panel and
// the inbox, plus each open thread. News arrives over the live connection
// (lib/live.ts); if that's down, whatever is on screen polls while the tab is
// visible. Sending refreshes immediately either way.
//
// Also holds the bar/panel UI state: which chat is in focus, and whether the
// right-hand panel is open.

const LIST_POLL_MS = 20_000;
const THREAD_POLL_MS = 8_000;

function onVisibleInterval(ms: number, run: () => void) {
  const timer = setInterval(() => {
    if (document.visibilityState === "visible" && !isLive()) run();
  }, ms);
  return () => clearInterval(timer);
}

// ---------------------------------------------------------------- chat list

export interface ChatsState {
  status: "idle" | "loading" | "ready" | "error";
  chats: ConversationSummary[];
}

const IDLE: ChatsState = { status: "idle", chats: [] };
let list: ChatsState = IDLE;
const listListeners = new Set<() => void>();
let listInflight: Promise<void> | null = null;
let listWatchers = 0;
let stopListPolling: (() => void) | null = null;

function setList(next: ChatsState) {
  list = next;
  for (const l of listListeners) l();
}

function patchChat(id: string, patch: (c: ConversationSummary) => ConversationSummary) {
  if (!list.chats.some((c) => c.id === id)) return;
  setList({ ...list, chats: list.chats.map((c) => (c.id === id ? patch(c) : c)) });
}

export function refreshChats(): Promise<void> {
  if (listInflight) return listInflight;
  if (list.status === "idle") setList({ ...list, status: "loading" });
  listInflight = api<ConversationSummary[]>("/conversations")
    .then((chats) => setList({ status: "ready", chats }))
    .catch(() => setList({ ...list, status: list.status === "ready" ? "ready" : "error" }))
    .finally(() => {
      listInflight = null;
    });
  return listInflight;
}

/** The signed-in person's chats, most recent first. Pass false when signed out. */
export function useChats(enabled: boolean): ChatsState {
  const state = useSyncExternalStore(
    (l) => {
      listListeners.add(l);
      return () => listListeners.delete(l);
    },
    () => list,
    () => IDLE,
  );

  useEffect(() => {
    if (!enabled) return;
    if (list.status === "idle" || list.status === "error") void refreshChats();
    // One poller however many components watch.
    if (listWatchers++ === 0) stopListPolling = onVisibleInterval(LIST_POLL_MS, () => void refreshChats());
    return () => {
      if (--listWatchers === 0) stopListPolling?.();
    };
  }, [enabled]);

  return enabled ? state : IDLE;
}

/** Chats about a listing: what the bar and panel cycle through. */
export function itemChats(chats: ConversationSummary[]) {
  return chats.filter((c) => c.listingId);
}

/** Returns the existing chat with this person about this listing, or opens one. */
export async function openConversation(withUserId: string, listingId?: string): Promise<ConversationSummary> {
  const chat = await api<ConversationSummary>("/conversations", { method: "POST", body: { withUserId, listingId } });
  if (!list.chats.some((c) => c.id === chat.id)) setList({ ...list, chats: [chat, ...list.chats] });
  return chat;
}

// ---------------------------------------------------------------- threads

export interface ThreadState {
  status: "loading" | "ready" | "error";
  thread?: Conversation;
  /** There are messages before the oldest one loaded (see loadEarlier). */
  hasEarlier?: boolean;
  loadingEarlier?: boolean;
}

/** GET /conversations/:id returns the latest 50; older pages come 50 at a time. */
const PAGE = 50;

const threads = new Map<string, ThreadState>();
const threadListeners = new Set<() => void>();
const threadInflight = new Map<string, Promise<void>>();
const threadWatchers = new Map<string, { count: number; stop: () => void }>();
let pendingSeq = 0;

function setThread(id: string, next: ThreadState) {
  threads.set(id, next);
  for (const l of threadListeners) l();
}

export function refreshThread(id: string): Promise<void> {
  const running = threadInflight.get(id);
  if (running) return running;
  const current = threads.get(id);
  if (!current) setThread(id, { status: "loading" });
  const request = api<Conversation>(`/conversations/${encodeURIComponent(id)}`)
    .then((thread) => {
      const before = threads.get(id);
      const previous = before?.thread?.messages ?? [];
      // Keep messages still being sent; the server copy replaces them once they land.
      const pending = previous.filter((m) => m.id.startsWith("pending-"));
      // Keep earlier pages already loaded: the refresh only brings the latest 50.
      const firstAt = thread.messages[0]?.createdAt;
      const older = firstAt ? previous.filter((m) => !m.id.startsWith("pending-") && m.createdAt < firstAt) : [];
      setThread(id, {
        status: "ready",
        thread: { ...thread, messages: [...older, ...thread.messages, ...pending] },
        hasEarlier: older.length > 0 ? before?.hasEarlier : thread.messages.length >= PAGE,
      });
    })
    .catch(() => setThread(id, { ...(threads.get(id) ?? {}), status: threads.get(id)?.thread ? "ready" : "error" }))
    .finally(() => threadInflight.delete(id));
  threadInflight.set(id, request);
  return request;
}

/** Loads the page of messages before the oldest one shown. */
export async function loadEarlier(id: string): Promise<void> {
  const state = threads.get(id);
  const oldest = state?.thread?.messages.find((m) => !m.id.startsWith("pending-"));
  if (!state?.thread || !oldest || state.loadingEarlier || !state.hasEarlier) return;
  setThread(id, { ...state, loadingEarlier: true });
  try {
    const page = await api<Message[]>(
      `/conversations/${encodeURIComponent(id)}/messages?before=${encodeURIComponent(oldest.createdAt)}&limit=${PAGE}`,
    );
    const now = threads.get(id)!;
    const known = new Set(now.thread!.messages.map((m) => m.id));
    setThread(id, {
      ...now,
      loadingEarlier: false,
      hasEarlier: page.length >= PAGE,
      thread: { ...now.thread!, messages: [...page.filter((m) => !known.has(m.id)), ...now.thread!.messages] },
    });
  } catch (error) {
    setThread(id, { ...threads.get(id)!, loadingEarlier: false });
    throw error;
  }
}

// Live news: the list always, a thread only if it's on screen (or cached, so reopening it is current).
onLive("chat", (id) => {
  void refreshChats();
  if (threads.has(id)) void refreshThread(id);
});
onLive("resync", () => {
  void refreshChats();
  for (const id of threadWatchers.keys()) void refreshThread(id);
});

/** One chat with its latest messages (oldest first), kept fresh while shown. */
export function useThread(id: string | null): ThreadState | undefined {
  const state = useSyncExternalStore(
    (l) => {
      threadListeners.add(l);
      return () => threadListeners.delete(l);
    },
    () => (id ? threads.get(id) : undefined),
    () => undefined,
  );

  useEffect(() => {
    if (!id) return;
    if (!threads.get(id) || threads.get(id)?.status === "error") void refreshThread(id);
    const watcher = threadWatchers.get(id);
    if (watcher) watcher.count++;
    else threadWatchers.set(id, { count: 1, stop: onVisibleInterval(THREAD_POLL_MS, () => void refreshThread(id)) });
    return () => {
      const w = threadWatchers.get(id);
      if (!w) return;
      if (--w.count === 0) {
        w.stop();
        threadWatchers.delete(id);
      }
    };
  }, [id]);

  return state;
}

/** Shows the message straight away, then confirms it with the server. */
export async function sendMessage(conversationId: string, senderId: string, body: string): Promise<void> {
  const pending: Message = {
    id: `pending-${++pendingSeq}`,
    conversationId,
    senderId,
    body,
    createdAt: new Date().toISOString(),
  };
  const before = threads.get(conversationId);
  if (before?.thread) {
    setThread(conversationId, { ...before, thread: { ...before.thread, messages: [...before.thread.messages, pending] } });
  }
  try {
    const sent = await api<Message>(`/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: "POST",
      body: { body },
    });
    const now = threads.get(conversationId);
    if (now?.thread) {
      setThread(conversationId, {
        ...now,
        thread: { ...now.thread, messages: now.thread.messages.map((m) => (m.id === pending.id ? sent : m)) },
      });
    }
    patchChat(conversationId, (c) => ({ ...c, lastMessage: sent, lastMessageAt: sent.createdAt, unread: false }));
    void refreshChats();
  } catch (error) {
    const now = threads.get(conversationId);
    if (now?.thread) {
      setThread(conversationId, {
        ...now,
        thread: { ...now.thread, messages: now.thread.messages.filter((m) => m.id !== pending.id) },
      });
    }
    throw error;
  }
}

/** An offer (or a counter) on the chat's listing; the thread reloads to show it and the one it replaced. */
export async function makeOffer(conversationId: string, amount: number): Promise<void> {
  await api<Message>(`/conversations/${encodeURIComponent(conversationId)}/offers`, { method: "POST", body: { amount } });
  await Promise.all([refreshThread(conversationId), refreshChats()]);
}

/** Accept or decline their offer, or withdraw mine. */
export async function answerOffer(conversationId: string, messageId: string, status: "ACCEPTED" | "DECLINED" | "WITHDRAWN"): Promise<void> {
  await api<Message>(`/conversations/${encodeURIComponent(conversationId)}/offers/${encodeURIComponent(messageId)}`, {
    method: "PUT",
    body: { status },
  });
  await Promise.all([refreshThread(conversationId), refreshChats()]);
}

/** Suggest a time (an ISO date-time) and a public place to meet. */
export async function proposeMeetup(conversationId: string, at: string, place: string): Promise<void> {
  await api<Message>(`/conversations/${encodeURIComponent(conversationId)}/meetups`, { method: "POST", body: { at, place } });
  await Promise.all([refreshThread(conversationId), refreshChats()]);
}

/** Accept or decline their suggestion, or cancel one (either person). */
export async function answerMeetup(conversationId: string, messageId: string, status: "ACCEPTED" | "DECLINED" | "CANCELLED"): Promise<void> {
  await api<Message>(`/conversations/${encodeURIComponent(conversationId)}/meetups/${encodeURIComponent(messageId)}`, { method: "PUT", body: { status } });
  await Promise.all([refreshThread(conversationId), refreshChats()]);
}

/** Clears the unread dot once the thread has been shown. */
export function markRead(conversationId: string) {
  const chat = list.chats.find((c) => c.id === conversationId);
  const thread = threads.get(conversationId)?.thread;
  if (!chat?.unread && !thread?.unread) return;
  patchChat(conversationId, (c) => ({ ...c, unread: false }));
  if (thread) setThread(conversationId, { status: "ready", thread: { ...thread, unread: false } });
  api(`/conversations/${encodeURIComponent(conversationId)}/read`, { method: "POST" }).catch(() => {});
}

// ---------------------------------------------------------------- bar/panel UI

interface ChatUi {
  selectedId: string | null;
  panelOpen: boolean;
  focusComposer: number;
}

const PANEL_KEY = "sokoni:panel";
const SERVER: ChatUi = { selectedId: null, panelOpen: false, focusComposer: 0 };

let ui: ChatUi =
  typeof document === "undefined" ? SERVER : { ...SERVER, panelOpen: document.documentElement.dataset.panel === "open" };
const uiListeners = new Set<() => void>();

function setUi(patch: Partial<ChatUi>) {
  ui = { ...ui, ...patch };
  for (const l of uiListeners) l();
}

export function useChatUi(): ChatUi {
  return useSyncExternalStore(
    (l) => {
      uiListeners.add(l);
      return () => uiListeners.delete(l);
    },
    () => ui,
    () => SERVER,
  );
}

export function selectChat(id: string) {
  setUi({ selectedId: id });
}

export function setPanelOpen(open: boolean) {
  document.documentElement.dataset.panel = open ? "open" : "closed";
  try {
    localStorage.setItem(PANEL_KEY, open ? "open" : "closed");
  } catch {}
  setUi({ panelOpen: open });
}

/** Open the panel on this chat with the reply box focused. */
export function replyIn(id: string) {
  setPanelOpen(true);
  setUi({ selectedId: id, focusComposer: ui.focusComposer + 1 });
}

/** The panel needs room: only ≥1280px shows it, matching globals.css. */
export function panelFits() {
  return typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches;
}
