import type { Channel } from "../../types/inbox";
import { getChannelLabel } from "../../utils/format";

export function ChannelIcon({
  channel,
  className = "h-3.5 w-3.5",
}: {
  channel: Channel;
  className?: string;
}) {
  if (channel === "instagram") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="ig-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f58529" />
            <stop offset="50%" stopColor="#dd2a7b" />
            <stop offset="100%" stopColor="#515bd4" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#ig-grad)" />
        <circle cx="12" cy="12" r="4" stroke="white" strokeWidth="2" />
        <circle cx="17.2" cy="6.8" r="1.2" fill="white" />
      </svg>
    );
  }

  if (channel === "facebook") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" fill="#0084FF" />
        <path
          d="M12 6.5C8.9 6.5 6.5 8.8 6.5 11.7c0 1.6.8 3.1 2 4v2l1.9-1c.5.1 1 .2 1.6.2 3.1 0 5.5-2.3 5.5-5.2S15.1 6.5 12 6.5Zm.6 7-1.4-1.5-2.7 1.5 3-3.2 1.4 1.5 2.7-1.5-3 3.2Z"
          fill="white"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" fill="#25D366" />
      <path
        d="M16.5 14.3c-.2-.1-1.3-.6-1.5-.7-.2-.1-.3-.1-.5.1-.1.2-.6.7-.7.9-.1.1-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.3.1-.5l.4-.4c.1-.1.2-.2.2-.4.1-.1 0-.3 0-.4-.1-.1-.5-1.2-.7-1.6-.2-.4-.4-.4-.5-.4h-.4c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.5 3.9 3.4 2.3 1 2.3.6 2.7.6.4 0 1.3-.5 1.5-1 .2-.5.2-1 .1-1.1 0-.1-.2-.2-.4-.3Z"
        fill="white"
      />
    </svg>
  );
}

export function ChannelBadge({
  channel,
  compact = false,
}: {
  channel: Channel;
  compact?: boolean;
}) {
  const styles =
    channel === "instagram"
      ? "bg-pink-50/90 text-pink-700 ring-pink-200/80 dark:bg-pink-500/15 dark:text-pink-300 dark:ring-pink-500/30"
      : channel === "facebook"
        ? "bg-blue-50/90 text-blue-700 ring-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30"
        : "bg-emerald-50/90 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ${styles}`}
    >
      <ChannelIcon channel={channel} className="h-3 w-3" />
      <span>
        {compact
          ? channel === "instagram"
            ? "IG"
            : channel === "facebook"
              ? "FB"
              : "WA"
          : getChannelLabel(channel)}
      </span>
    </span>
  );
}
