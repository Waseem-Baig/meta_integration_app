import { useMemo, useState } from "react";
import { RefreshCw, Search, X } from "lucide-react";
import { ChannelIcon } from "../../../components/common/ChannelBadge";
import type { InboxGuest } from "../../../types/inbox";
import {
  formatShortDate,
  getAvatarTone,
  getDisplayName,
  getInitials,
} from "../../../utils/format";

type GuestFilter = "all" | "known" | "unknown";

interface GuestListPanelProps {
  guests: InboxGuest[];
  selectedGuestId: string | null;
  isPending: boolean;
  isFetching: boolean;
  errorMessage: string | null;
  onSelectGuest: (guestId: string) => void;
  onRefresh: () => void;
  className?: string;
}

const FILTERS: { id: GuestFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "known", label: "Known" },
  { id: "unknown", label: "Leads" },
];

export function GuestListPanel({
  guests,
  selectedGuestId,
  isPending,
  isFetching,
  errorMessage,
  onSelectGuest,
  onRefresh,
  className = "",
}: GuestListPanelProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<GuestFilter>("all");

  const counts = useMemo(() => {
    let known = 0;
    for (const g of guests) if (g.isKnown) known += 1;
    return { all: guests.length, known, unknown: guests.length - known };
  }, [guests]);

  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((guest) => {
      if (filter === "known" && !guest.isKnown) return false;
      if (filter === "unknown" && guest.isKnown) return false;
      if (!q) return true;
      const displayName = getDisplayName(guest.isKnown, guest.name).toLowerCase();
      return (
        displayName.includes(q) ||
        (guest.email?.toLowerCase().includes(q) ?? false) ||
        (guest.phone?.toLowerCase().includes(q) ?? false) ||
        (guest.latestText?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [guests, search, filter]);

  return (
    <section
      aria-label="Conversations"
      className={`min-h-0 w-full shrink-0 flex-col border-r border-slate-200 bg-white md:w-[320px] lg:w-[340px] dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <h1 className="text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Inbox
          </h1>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 ring-1 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/30">
            {guests.length}
          </span>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          title="Refresh conversations"
          aria-label="Refresh conversations"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin text-blue-600 dark:text-blue-400" : ""}`} />
        </button>
      </div>

      <div className="px-3 pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guests or messages…"
            className="w-full rounded-xl border border-transparent bg-slate-100 py-2.5 pr-8 pl-9 text-[13px] font-medium text-slate-800 transition outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-blue-300 focus:bg-white focus:ring-4 focus:ring-blue-500/10 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500/60 dark:focus:bg-slate-800"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="px-3 pb-3">
        <div
          className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80"
          role="tablist"
          aria-label="Filter guests"
        >
          {FILTERS.map((tab) => {
            const active = filter === tab.id;
            const count = counts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`rounded-[9px] py-1.5 text-xs transition ${
                  active
                    ? "bg-white font-semibold text-slate-900 shadow-sm ring-1 ring-slate-200/60 dark:bg-slate-700 dark:text-slate-100 dark:ring-slate-600"
                    : "font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {tab.label}
                <span
                  className={`ml-1 text-[10px] font-semibold ${
                    active ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="inbox-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {isPending ? (
          <div className="space-y-1 p-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="flex animate-pulse items-center gap-3 rounded-xl px-2 py-2.5">
                <div className="h-11 w-11 shrink-0 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-28 rounded-full bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2.5 w-44 rounded-full bg-slate-100 dark:bg-slate-800/60" />
                </div>
              </div>
            ))}
          </div>
        ) : errorMessage ? (
          <div className="m-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
            <p className="text-[13px] font-medium text-rose-700 dark:text-rose-300">{errorMessage}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-3 rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100/60 dark:bg-slate-900 dark:text-rose-300 dark:ring-rose-500/30 dark:hover:bg-slate-800"
            >
              Try again
            </button>
          </div>
        ) : filteredGuests.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
              <Search className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-medium text-slate-500 dark:text-slate-300">
              {guests.length === 0
                ? "No conversations yet"
                : "No guests match this filter"}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400 dark:text-slate-500">
              {guests.length === 0
                ? "Send an Instagram or Facebook DM to start a conversation."
                : "Try a different search or filter."}
            </p>
          </div>
        ) : (
          <ul className="space-y-0.5">
            {filteredGuests.map((guest) => {
              const isSelected = guest.id === selectedGuestId;
              const displayName = getDisplayName(guest.isKnown, guest.name);
              const initials = getInitials(guest.isKnown, guest.name);
              const tone = getAvatarTone(guest.id);

              return (
                <li key={guest.id}>
                  <button
                    type="button"
                    onClick={() => onSelectGuest(guest.id)}
                    aria-current={isSelected ? "true" : undefined}
                    className={`relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                      isSelected
                        ? "bg-blue-50 ring-1 ring-blue-200/70 dark:bg-blue-500/15 dark:ring-blue-500/30"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-1/2 left-0 h-8 w-[3px] -translate-y-1/2 rounded-full bg-blue-600 dark:bg-blue-400" />
                    )}
                    <div className="relative shrink-0">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-full text-[13px] font-bold ring-2 ring-white dark:ring-slate-900 ${tone}`}>
                        {initials}
                      </div>
                      {guest.latestChannel && (
                        <span className="absolute -right-1 -bottom-1 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-200/80 dark:bg-slate-900 dark:ring-slate-700">
                          <ChannelIcon channel={guest.latestChannel} className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`truncate text-[13.5px] font-semibold ${
                            isSelected
                              ? "text-blue-950 dark:text-blue-100"
                              : "text-slate-900 dark:text-slate-100"
                          }`}
                        >
                          {displayName}
                        </span>
                        <span className="shrink-0 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                          {formatShortDate(guest.lastMessageAt)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {guest.latestDirection === "outbound" && (
                            <span className="font-medium text-slate-600 dark:text-slate-300">You: </span>
                          )}
                          {guest.latestText ?? "No messages yet"}
                        </span>
                        {!guest.isKnown && (
                          <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-px text-[10px] font-bold tracking-wide text-amber-800 uppercase dark:bg-amber-500/20 dark:text-amber-300">
                            Lead
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
