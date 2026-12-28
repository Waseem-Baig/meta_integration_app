import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  GitMerge,
  Mail,
  Pencil,
  Phone,
  UserPlus,
  X,
} from "lucide-react";
import { ChannelIcon } from "../../../components/common/ChannelBadge";
import type {
  GuestChannel,
  GuestProfile,
  InboxGuest,
  SaveProfileInput,
} from "../../../types/inbox";
import {
  getAvatarTone,
  getChannelLabel,
  getDisplayName,
  getInitials,
} from "../../../utils/format";

interface GuestProfilePanelProps {
  guest: GuestProfile | null;
  channels: GuestChannel[];
  allGuests: InboxGuest[];
  isSavingProfile: boolean;
  saveError: string | null;
  isMerging: boolean;
  mergeError: string | null;
  onSaveProfile: (payload: SaveProfileInput) => Promise<void>;
  onMerge: (targetGuestId: string, sourceGuestId: string) => Promise<void>;
  isOpen?: boolean;
  onClose?: () => void;
}

export function GuestProfilePanel({
  guest,
  channels,
  allGuests,
  isSavingProfile,
  saveError,
  isMerging,
  mergeError,
  onSaveProfile,
  onMerge,
  isOpen = false,
  onClose,
}: GuestProfilePanelProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [mergeGuestId, setMergeGuestId] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    setIsEditing(false);
    setName(guest?.name ?? "");
    setEmail(guest?.email ?? "");
    setPhone(guest?.phone ?? "");
    setMergeGuestId("");
    setCopiedId(null);
  }, [guest?.id, guest?.name, guest?.email, guest?.phone]);

  const mergeCandidates = useMemo(() => {
    if (!guest) return [];
    if (!guest.isKnown) return allGuests.filter((g) => g.id !== guest.id && g.isKnown);
    return allGuests.filter((g) => g.id !== guest.id && !g.isKnown);
  }, [allGuests, guest]);

  async function copyId(channel: GuestChannel) {
    try {
      await navigator.clipboard.writeText(channel.externalId);
      setCopiedId(channel.externalId);
      window.setTimeout(() => setCopiedId((cur) => (cur === channel.externalId ? null : cur)), 1600);
    } catch {
      // Clipboard unavailable (e.g. non-secure context) — fail silently
    }
  }

  async function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      await onSaveProfile({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      });
      setIsEditing(false);
    } catch {
      // surfaced via saveError
    }
  }

  async function handleMergeClick() {
    if (!guest || !mergeGuestId) return;
    const targetId = guest.isKnown ? guest.id : mergeGuestId;
    const sourceId = guest.isKnown ? mergeGuestId : guest.id;
    try {
      await onMerge(targetId, sourceId);
      setMergeGuestId("");
      onClose?.();
    } catch {
      // surfaced via mergeError
    }
  }

  const inputClass =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 transition outline-none placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500";

  return (
    <>
      {/* Backdrop — only below xl, only when drawer is open */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[2px] transition-opacity duration-200 xl:hidden dark:bg-black/60 ${
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        aria-label="Guest profile"
        className={`fixed inset-y-0 right-0 z-40 flex w-[320px] max-w-[88vw] shrink-0 flex-col border-l border-slate-200 bg-white shadow-2xl transition-transform duration-300 ease-out xl:static xl:z-auto xl:translate-x-0 xl:shadow-none dark:border-slate-800 dark:bg-slate-900 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Drawer close — below xl only */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guest profile"
            className="absolute top-3.5 right-3.5 z-10 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 xl:hidden dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        )}

        {!guest ? (
          <div className="flex flex-1 items-center justify-center p-6 text-center">
            <p className="text-[13px] leading-relaxed text-slate-400 dark:text-slate-500">
              Guest profile will appear here
            </p>
          </div>
        ) : (
          <div className="inbox-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
            {/* Identity header */}
            <div className="flex items-center gap-3.5 pr-6 xl:pr-0">
              <div
                className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full text-[15px] font-bold ring-2 ring-slate-100 dark:ring-slate-800 ${getAvatarTone(guest.id)}`}
              >
                {getInitials(guest.isKnown, guest.name)}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {getDisplayName(guest.isKnown, guest.name)}
                </h3>
                <span
                  className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
                    guest.isKnown
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30"
                      : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30"
                  }`}
                >
                  {guest.isKnown && <CheckCircle2 className="h-3 w-3" />}
                  {guest.isKnown ? "Known Guest" : "Unknown Guest"}
                </span>
              </div>
            </div>

            {!guest.isKnown && !isEditing && (
              <div className="mt-4 space-y-2 text-[13px] text-slate-600 dark:text-slate-300">
                {guest.email && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{guest.email}</span>
                  </div>
                )}
                {guest.phone && (
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{guest.phone}</span>
                  </div>
                )}
              </div>
            )}

            {/* Profile form / details card */}
            <div className="mt-5 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  {!guest.isKnown && <UserPlus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />}
                  <span>{guest.isKnown ? "Guest Profile" : "Create Guest Profile"}</span>
                </div>
                {guest.isKnown && !isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-blue-600 transition hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/10"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                )}
              </div>

              {!guest.isKnown || isEditing ? (
                <form onSubmit={handleProfileSubmit} className="space-y-3">
                  <div>
                    <label htmlFor="guest-name" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Full Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="guest-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Waseem Baig"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-email" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Email
                    </label>
                    <input
                      id="guest-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="guest@example.com"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-phone" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                      Phone
                    </label>
                    <input
                      id="guest-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className={inputClass}
                    />
                  </div>

                  {saveError && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{saveError}</p>}

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="submit"
                      disabled={isSavingProfile || !name.trim()}
                      className="flex-1 rounded-lg bg-[#0b63ce] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0953ad] disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-blue-600 dark:hover:bg-blue-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-500"
                    >
                      {isSavingProfile ? "Saving…" : guest.isKnown ? "Save Changes" : "Create Guest Profile"}
                    </button>
                    {guest.isKnown && (
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="space-y-2.5 text-[13px] text-slate-700 dark:text-slate-200">
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{guest.email ?? "No email"}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="truncate">{guest.phone ?? "No phone"}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Channels */}
            <div className="mt-6">
              <h4 className="mb-2.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Communication Channels
              </h4>
              {channels.length === 0 ? (
                <p className="text-xs text-slate-400 dark:text-slate-500">No channels connected yet.</p>
              ) : (
                <div className="space-y-2">
                  {channels.map((ch) => {
                    const copied = copiedId === ch.externalId;
                    return (
                      <div
                        key={ch.channel}
                        className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-800/50"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <ChannelIcon channel={ch.channel} className="h-5 w-5 shrink-0" />
                            <span className="truncate text-[13px] font-semibold text-slate-800 dark:text-slate-100">
                              {getChannelLabel(ch.channel)}
                            </span>
                          </div>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              ch.canReply
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-700/80 dark:text-slate-400"
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${ch.canReply ? "bg-emerald-500" : "bg-slate-400 dark:bg-slate-500"}`} />
                            {ch.canReply ? "24h open" : "Closed"}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-2 pl-7">
                          <span className="truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
                            ID: {ch.externalId}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyId(ch)}
                            aria-label={`Copy ${getChannelLabel(ch.channel)} ID`}
                            title="Copy ID"
                            className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                          >
                            {copied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Merge */}
            {mergeCandidates.length > 0 && (
              <div className="mt-6 rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-300">
                  <GitMerge className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{guest.isKnown ? "Merge Duplicate Lead" : "Merge Into Existing Guest"}</span>
                </div>
                <p className="mb-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {guest.isKnown
                    ? "Combine an unknown Instagram/Facebook lead into this profile."
                    : "Already know this person? Merge this thread into their existing profile."}
                </p>
                <select
                  value={mergeGuestId}
                  onChange={(e) => setMergeGuestId(e.target.value)}
                  aria-label="Guest to merge"
                  className="mb-2.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-700 transition outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:border-blue-500"
                >
                  <option value="">
                    {guest.isKnown ? "Select unknown lead…" : "Select known guest…"}
                  </option>
                  {mergeCandidates.map((candidate) => (
                    <option key={candidate.id} value={candidate.id}>
                      {getDisplayName(candidate.isKnown, candidate.name)} ({candidate.latestChannel ?? "dm"})
                    </option>
                  ))}
                </select>
                {mergeError && <p className="mb-2 text-xs font-medium text-rose-600 dark:text-rose-400">{mergeError}</p>}
                <button
                  type="button"
                  disabled={!mergeGuestId || isMerging}
                  onClick={() => void handleMergeClick()}
                  className="w-full rounded-lg border border-blue-600 bg-white px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 disabled:hover:bg-white dark:border-blue-500/60 dark:bg-slate-900 dark:text-blue-400 dark:hover:bg-blue-500/10 dark:disabled:border-slate-700 dark:disabled:text-slate-600 dark:disabled:hover:bg-slate-900"
                >
                  {isMerging ? "Merging…" : "Merge Guests"}
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
