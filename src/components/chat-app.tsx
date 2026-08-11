"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Hash, MessageCircle, Send, UserRound } from "lucide-react";
import type { Message, Room } from "@/lib/chat-store";
import { cn } from "@/lib/utils";
import { Button, Input, Textarea } from "@/components/ui";

const DISPLAY_NAME_KEY = "lucent-chat-display-name";

function formatTime(iso: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ChatApp() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [activeRoomId, setActiveRoomId] = useState("general");
  const [messages, setMessages] = useState<Message[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const latestStamp = useRef<string | undefined>(undefined);

  const activeRoom = useMemo(
    () => rooms.find((room) => room.id === activeRoomId) ?? null,
    [rooms, activeRoomId]
  );

  useEffect(() => {
    const saved = window.localStorage.getItem(DISPLAY_NAME_KEY);
    if (saved) setDisplayName(saved);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadRooms() {
      try {
        const res = await fetch("/api/rooms");
        if (!res.ok) throw new Error("Could not load rooms");
        const data = (await res.json()) as { rooms: Room[] };
        if (!cancelled) {
          setRooms(data.rooms);
          setActiveRoomId((current) =>
            data.rooms.some((room) => room.id === current)
              ? current
              : data.rooms[0]?.id ?? "general"
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load rooms");
        }
      }
    }

    void loadRooms();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadMessages = useCallback(
    async (opts?: { since?: string; replace?: boolean }) => {
      const params = new URLSearchParams({ roomId: activeRoomId });
      if (opts?.since) params.set("since", opts.since);

      const res = await fetch(`/api/messages?${params.toString()}`);
      if (!res.ok) throw new Error("Could not load messages");
      const data = (await res.json()) as { messages: Message[] };

      setMessages((prev) => {
        if (opts?.replace || !opts?.since) return data.messages;
        if (data.messages.length === 0) return prev;
        const seen = new Set(prev.map((message) => message.id));
        const merged = [...prev];
        for (const message of data.messages) {
          if (!seen.has(message.id)) merged.push(message);
        }
        return merged;
      });

      const last = data.messages[data.messages.length - 1];
      if (last) latestStamp.current = last.createdAt;
      else if (opts?.replace) latestStamp.current = undefined;

      setLoading(false);
    },
    [activeRoomId]
  );

  useEffect(() => {
    let cancelled = false;
    latestStamp.current = undefined;
    setLoading(true);
    setMessages([]);
    setError(null);

    async function bootstrap() {
      try {
        await loadMessages({ replace: true });
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load chat");
          setLoading(false);
        }
      }
    }

    void bootstrap();

    const timer = window.setInterval(() => {
      void loadMessages({ since: latestStamp.current }).catch(() => {
        /* keep polling quietly */
      });
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeRoomId, loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, activeRoomId]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const author = displayName.trim();
    const body = draft.trim();
    if (!author || !body || sending) return;

    setSending(true);
    setError(null);
    window.localStorage.setItem(DISPLAY_NAME_KEY, author);

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: activeRoomId, author, body }),
      });
      const data = (await res.json()) as { message?: Message; error?: string };
      if (!res.ok || !data.message) {
        throw new Error(data.error || "Could not send message");
      }
      setMessages((prev) =>
        prev.some((message) => message.id === data.message!.id)
          ? prev
          : [...prev, data.message!]
      );
      latestStamp.current = data.message.createdAt;
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-3 py-3 sm:px-5 sm:py-5 lg:px-6">
      <div className="overflow-hidden rounded-[1.5rem] border border-border bg-card/80 shadow-[0_24px_60px_-36px_rgba(22,63,53,0.55)] backdrop-blur">
        <div className="grid min-h-[calc(100vh-1.5rem)] grid-cols-1 lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-[17.5rem_1fr]">
          <aside
            className={cn(
              "flex flex-col bg-sidebar text-sidebar-fg",
              mobileNavOpen ? "block" : "hidden lg:flex"
            )}
          >
            <div className="border-b border-white/10 px-5 py-5">
              <p className="font-[family-name:var(--font-display)] text-2xl tracking-tight">
                Lucent
              </p>
              <p className="mt-1 text-sm text-sidebar-fg/70">
                Rooms for quick conversations
              </p>
            </div>

            <nav className="flex-1 space-y-1 p-3" aria-label="Chat rooms">
              {rooms.map((room) => {
                const active = room.id === activeRoomId;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setActiveRoomId(room.id);
                      setMobileNavOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                      active ? "bg-white/12" : "hover:bg-white/8"
                    )}
                  >
                    <span className="mt-0.5 rounded-lg bg-white/10 p-1.5">
                      <Hash className="size-4" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-sm font-medium">{room.name}</span>
                      <span className="mt-0.5 block text-xs text-sidebar-fg/65">
                        {room.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="border-t border-white/10 p-4 text-xs text-sidebar-fg/60">
              Messages stay in memory on this server.
            </div>
          </aside>

          <section className="flex min-h-[70vh] flex-col bg-[linear-gradient(180deg,#fffdf8_0%,#f7f3eb_100%)]">
            <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent-soft lg:hidden"
                    onClick={() => setMobileNavOpen((open) => !open)}
                  >
                    Rooms
                  </button>
                  <h1 className="truncate font-[family-name:var(--font-display)] text-xl sm:text-2xl">
                    #{activeRoom?.name ?? "Chat"}
                  </h1>
                </div>
                <p className="mt-1 truncate text-sm text-muted">
                  {activeRoom?.description ?? "Loading room…"}
                </p>
              </div>
              <div className="hidden items-center gap-2 rounded-full bg-accent-soft px-3 py-1.5 text-xs font-medium text-accent sm:flex">
                <MessageCircle className="size-3.5" aria-hidden />
                {messages.length} messages
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-5 sm:px-6">
              {loading && (
                <p className="text-sm text-muted">Loading conversation…</p>
              )}
              {!loading && messages.length === 0 && (
                <div className="rounded-2xl border border-dashed border-border bg-white/60 px-4 py-8 text-center">
                  <p className="font-medium">No messages yet</p>
                  <p className="mt-1 text-sm text-muted">
                    Be the first to say something in this room.
                  </p>
                </div>
              )}
              {messages.map((message) => {
                const mine =
                  displayName.trim().length > 0 &&
                  message.author.toLowerCase() === displayName.trim().toLowerCase();
                return (
                  <article
                    key={message.id}
                    className={cn(
                      "flex gap-3",
                      mine ? "flex-row-reverse" : "flex-row"
                    )}
                  >
                    <div
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        mine
                          ? "bg-accent text-white"
                          : "bg-sidebar text-sidebar-fg"
                      )}
                      aria-hidden
                    >
                      {initials(message.author) || "?"}
                    </div>
                    <div
                      className={cn(
                        "max-w-[min(34rem,85%)] rounded-2xl border px-3.5 py-2.5 shadow-sm",
                        mine
                          ? "border-accent/20 bg-accent-soft"
                          : "border-border bg-white"
                      )}
                    >
                      <div className="mb-1 flex items-baseline gap-2">
                        <span className="text-sm font-semibold">{message.author}</span>
                        <time
                          className="text-[11px] text-muted"
                          dateTime={message.createdAt}
                        >
                          {formatTime(message.createdAt)}
                        </time>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                        {message.body}
                      </p>
                    </div>
                  </article>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <form
              onSubmit={onSubmit}
              className="border-t border-border bg-white/70 px-4 py-4 sm:px-6"
            >
              {error && (
                <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-[var(--danger)]">
                  {error}
                </p>
              )}
              <div className="mb-3 flex items-center gap-2">
                <UserRound className="size-4 text-muted" aria-hidden />
                <label className="sr-only" htmlFor="display-name">
                  Display name
                </label>
                <Input
                  id="display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Your display name"
                  maxLength={32}
                  autoComplete="nickname"
                  className="max-w-xs"
                  required
                />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="sr-only" htmlFor="message-body">
                  Message
                </label>
                <Textarea
                  id="message-body"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={`Message #${activeRoom?.name ?? "room"}`}
                  rows={2}
                  maxLength={2000}
                  required
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <Button
                  type="submit"
                  disabled={sending || !draft.trim() || !displayName.trim()}
                  className="sm:min-w-28"
                >
                  <Send className="size-4" aria-hidden />
                  {sending ? "Sending…" : "Send"}
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Enter to send · Shift+Enter for a new line
              </p>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
