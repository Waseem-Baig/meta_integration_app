import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AlertCircle, ArrowLeft, Info, Send } from "lucide-react";
import { ChannelBadge, ChannelIcon } from "../../../components/common/ChannelBadge";
import type {
  ChatMessage,
  GuestChannel,
  GuestProfile,
  ReplyChannel,
} from "../../../types/inbox";
import {
  formatDateDivider,
  formatTime,
  getAvatarTone,
  getChannelLabel,
  getDisplayName,
  getInitials,
} from "../../../utils/format";

interface ChatTimelinePanelProps {
  guest: GuestProfile | null;
  channels: GuestChannel[];
  messages: ChatMessage[];
  isPending: boolean;
  errorMessage: string | null;
  isSending: boolean;
  sendError: string | null;
  onSendReply: (channel: ReplyChannel, text: string) => Promise<void>;
  onBack?: () => void;
  onOpenProfile?: () => void;
  className?: string;
}

export function ChatTimelinePanel({
  guest,
  channels,
  messages,
  isPending,
  errorMessage,
  isSending,
  sendError,
  onSendReply,
  onBack,
  onOpenProfile,
  className = "",
}: ChatTimelinePanelProps) {
  const [draft, setDraft] = useState("");
  const [selectedChannel, setSelectedChannel] = useState<ReplyChannel | "">("");
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const replyChannels = useMemo(
    () =>
      channels.filter(
        (c): c is GuestChannel & { channel: ReplyChannel } =>
          c.channel === "instagram" || c.channel === "facebook",
      ),
    [channels],
  );

  useEffect(() => {
    if (replyChannels.length === 0) {
      setSelectedChannel("");
      return;
    }
    const stillValid = replyChannels.some((c) => c.channel === selectedChannel);
    if (!stillValid) {
      const openChannel = replyChannels.find((c) => c.canReply);
      setSelectedChannel(openChannel?.channel ?? replyChannels[0].channel);
    }
  }, [guest?.id, replyChannels, selectedChannel]);

  useEffect(() => {
    setDraft("");
  }, [guest?.id]);

  // THE scroll fix: scroll ONLY this container — never scrollIntoView(),
  // which bubbles up and scrolls the whole browser window.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [guest?.id, messages.length, isPending]);

  // Auto-grow composer up to ~5 lines
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [draft]);

  const groupedMessages = useMemo(() => {
    const groups: { dateLabel: string; items: ChatMessage[] }[] = [];
    for (const msg of messages) {
      const dateLabel = formatDateDivider(msg.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.dateLabel !== dateLabel) groups.push({ dateLabel, items: [msg] });
      else last.items.push(msg);
    }
    return groups;
  }, [messages]);

  const activeChannel = replyChannels.find((c) => c.channel === selectedChannel);
  const canSend = Boolean(activeChannel?.canReply) && draft.trim().length > 0 && !isSending;

  async function submitDraft() {
    if (!canSend || !activeChannel) return;
    const text = draft.trim();
    try {
      await onSendReply(activeChannel.channel, text);
      setDraft("");
    } catch {
      // surfaced via sendError
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitDraft();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitDraft();
    }
  }

  if (!guest && !isPending) {
    return (
      <section className={`chat-canvas min-h-0 flex-1 items-center justify-center p-6 ${className}`}>
        <div className="max-w-xs text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-900 dark:text-slate-500 dark:ring-slate-800">
            <Send className="h-5 w-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No conversation selected
          </p>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-400 dark:text-slate-500">
            Pick a guest from the inbox to view their Instagram &amp; Facebook timeline.
          </p>
        </div>
      </section>
    );
  }

  const displayName = guest ? getDisplayName(guest.isKnown, guest.name) : "Loading…";
  const initials = guest ? getInitials(guest.isKnown, guest.name) : "";
  const avatarTone = guest ? getAvatarTone(guest.id) : "bg-slate-200 text-slate-500";

  return (
    <section className={`min-h-0 min-w-0 flex-1 flex-col bg-[#f3f6fb] dark:bg-[#0b1220] ${className}`}>
      {/* Conversation header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to inbox"
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 md:hidden dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-[13px] font-bold sm:flex ${avatarTone}`}>
            {initials}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {displayName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {channels.length > 0 ? (
                channels.map((ch) => <ChannelBadge key={ch.channel} channel={ch.channel} />)
              ) : (
                <span className="text-[11px] text-slate-400 dark:text-slate-500">No channels</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600 sm:inline-flex dark:bg-slate-800 dark:text-slate-300">
            {messages.length} {messages.length === 1 ? "message" : "messages"}
          </span>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="View guest profile"
              title="Guest profile"
              className="rounded-lg p-2 text-slate-500 ring-1 ring-slate-200 transition hover:bg-slate-50 hover:text-slate-800 xl:hidden dark:text-slate-400 dark:ring-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Info className="h-[18px] w-[18px]" />
            </button>
          )}
        </div>
      </header>

      {/* Scrollable timeline — the ONLY element that scrolls here */}
      <div ref={scrollRef} className="inbox-scroll chat-canvas min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6">
          {isPending ? (
            <div className="space-y-5 py-4">
              {[72, 48, 64].map((w, i) => (
                <div key={i} className={`flex ${i === 1 ? "justify-end" : ""}`}>
                  <div
                    className="h-11 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-slate-800/80"
                    style={{ width: `${w * 3}px`, maxWidth: "75%" }}
                  />
                </div>
              ))}
            </div>
          ) : errorMessage ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {errorMessage}
            </div>
          ) : messages.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">No messages yet</p>
              <p className="mt-1 text-[13px] text-slate-400 dark:text-slate-500">
                Messages from Instagram and Facebook will appear here in one timeline.
              </p>
            </div>
          ) : (
            groupedMessages.map((group) => (
              <div key={group.dateLabel} className="mb-6 last:mb-2">
                <div className="sticky top-0 z-10 flex justify-center py-1">
                  <span className="rounded-full bg-white/95 px-3 py-1 text-[10.5px] font-bold tracking-wider text-slate-500 uppercase shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-800/95 dark:text-slate-300 dark:ring-slate-700">
                    {group.dateLabel}
                  </span>
                </div>

                <div className="mt-3 space-y-1">
                  {group.items.map((msg, idx) => {
                    const isOutbound = msg.direction === "outbound";
                    const prev = group.items[idx - 1];
                    const next = group.items[idx + 1];
                    const sameAsPrev =
                      prev && prev.direction === msg.direction && prev.channel === msg.channel;
                    const sameAsNext =
                      next && next.direction === msg.direction && next.channel === msg.channel;
                    const showMeta = !sameAsPrev;
                    const showAvatar = !isOutbound && !sameAsNext;

                    return (
                      <div key={msg.id} className={showMeta && idx > 0 ? "pt-4" : ""}>
                        {showMeta && (
                          <div
                            className={`mb-1.5 flex items-center gap-1.5 px-1 text-[11px] text-slate-400 dark:text-slate-500 ${
                              isOutbound ? "flex-row-reverse" : ""
                            }`}
                          >
                            {!isOutbound && <span className="w-8 shrink-0" />}
                            <span className="font-semibold text-slate-500 dark:text-slate-400">
                              {isOutbound ? "You" : displayName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatTime(msg.createdAt)}</span>
                            <ChannelBadge channel={msg.channel} compact />
                          </div>
                        )}

                        <div className={`flex items-end gap-2 ${isOutbound ? "flex-row-reverse" : ""}`}>
                          {!isOutbound &&
                            (showAvatar ? (
                              <div
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${avatarTone}`}
                              >
                                {initials}
                              </div>
                            ) : (
                              <span className="w-8 shrink-0" />
                            ))}

                          <div
                            className={`max-w-[78%] px-3.5 py-2.5 text-[13.5px] leading-relaxed break-words whitespace-pre-wrap sm:max-w-[68%] ${
                              isOutbound
                                ? `bg-gradient-to-br from-[#0b63ce] to-[#0953ad] text-white shadow-[0_2px_10px_rgba(11,99,206,0.22)] dark:from-blue-600 dark:to-blue-700 ${
                                    sameAsNext ? "rounded-2xl rounded-br-md" : "rounded-2xl rounded-br-[4px]"
                                  }`
                                : `bg-white text-slate-800 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700/80 ${
                                    sameAsNext ? "rounded-2xl rounded-bl-md" : "rounded-2xl rounded-bl-[4px]"
                                  }`
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="shrink-0 px-3 pb-3 sm:px-5 sm:pb-4">
        <div className="mx-auto w-full max-w-3xl">
          {activeChannel && !activeChannel.canReply && (
            <div className="mb-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs leading-relaxed text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" />
              <span>
                The 24-hour {getChannelLabel(activeChannel.channel)} reply window has closed.
                Wait for the guest to message you again on this channel.
              </span>
            </div>
          )}
          {sendError && (
            <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <AlertCircle className="mt-px h-4 w-4 shrink-0" />
              <span>{sendError}</span>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white shadow-[0_4px_24px_rgba(15,23,42,0.08)] ring-1 ring-slate-200 focus-within:ring-2 focus-within:ring-blue-500/60 dark:bg-slate-900 dark:shadow-[0_4px_24px_rgba(0,0,0,0.35)] dark:ring-slate-800"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3.5 pt-2.5 pb-2 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Reply
                <span className="ml-2 hidden font-normal text-slate-400 sm:inline dark:text-slate-500">
                  Enter to send · Shift+Enter for new line
                </span>
              </span>

              {/* Channel switcher */}
              <div className="flex items-center gap-1" role="group" aria-label="Send via channel">
                <span className="mr-0.5 hidden text-[11px] font-medium text-slate-400 sm:inline dark:text-slate-500">
                  Send via
                </span>
                {replyChannels.length === 0 ? (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">No channel</span>
                ) : (
                  replyChannels.map((ch) => {
                    const active = ch.channel === selectedChannel;
                    return (
                      <button
                        key={ch.channel}
                        type="button"
                        onClick={() => setSelectedChannel(ch.channel)}
                        title={
                          ch.canReply
                            ? `Send via ${getChannelLabel(ch.channel)}`
                            : `${getChannelLabel(ch.channel)} — 24h window closed`
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          active
                            ? ch.channel === "instagram"
                              ? "bg-pink-600 text-white shadow-sm"
                              : "bg-[#0084ff] text-white shadow-sm"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        } ${!ch.canReply && !active ? "opacity-55" : ""}`}
                      >
                        <span className={`flex h-4 w-4 items-center justify-center rounded-full ${active ? "bg-white" : ""}`}>
                          <ChannelIcon channel={ch.channel} className="h-3.5 w-3.5" />
                        </span>
                        {getChannelLabel(ch.channel)}
                        {!ch.canReply && <span className="font-normal opacity-80">(closed)</span>}
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex items-end gap-2 p-2 pl-3.5">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  !activeChannel
                    ? "Reply unavailable — no channel connected"
                    : activeChannel.canReply
                      ? `Message via ${getChannelLabel(activeChannel.channel)}…`
                      : "Reply unavailable on this channel"
                }
                disabled={!activeChannel?.canReply || isSending}
                className="max-h-[120px] min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-[13.5px] text-slate-800 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-60 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={!canSend}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0b63ce] px-4 py-2.5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#0953ad] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-slate-800 dark:disabled:text-slate-600"
              >
                <Send className="h-4 w-4" />
                {isSending ? "Sending…" : "Send"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
