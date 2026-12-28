import { useEffect, useState } from "react";
import {
  useGuestsQuery,
  useGuestTimelineQuery,
  useMergeGuestsMutation,
  useSaveProfileMutation,
  useSendReplyMutation,
} from "./hooks/useInboxQueries";
import type { ReplyChannel, SaveProfileInput } from "../../types/inbox";
import { AppShell, type AppTab } from "../../components/layout/AppShell";
import { GuestListPanel } from "./components/GuestListPanel";
import { ChatTimelinePanel } from "./components/ChatTimelinePanel";
import { GuestProfilePanel } from "./components/GuestProfilePanel";
import { useInboxRealtime } from "./hooks/useInboxRealtime";
import type { AuthSession } from "../../types/auth";
import { ChannelsPanel } from "../channels/ChannelsPanel";
import { GuestsPanel } from "../guests/GuestsPanel";
import { SettingsPanel } from "../settings/SettingsPanel";
import { HelpPanel } from "../help/HelpPanel";

interface InboxPageProps {
  session: AuthSession;
  onLogout: () => void;
  onLogoutAllDevices: () => void;
  isLoggingOut: boolean;
}

function getErrorMessage(error: unknown): string | null {
  if (!error) return null;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

export function InboxPage({
  session,
  onLogout,
  onLogoutAllDevices,
  isLoggingOut,
}: InboxPageProps) {
  const { isConnected } = useInboxRealtime();
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  // Mobile (< md): show one panel at a time. Desktop always shows both.
  const [mobileView, setMobileView] = useState<"list" | "chat">("list");
  // Profile: docked on xl+, slide-over drawer below xl
  const [isProfileOpen, setProfileOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const tab = new URLSearchParams(window.location.search).get("tab");
    if (
      tab === "channels" ||
      tab === "guests" ||
      tab === "help" ||
      tab === "settings"
    ) {
      return tab;
    }
    return "inbox";
  });

  const guestQuery = useGuestsQuery();
  const guests = guestQuery.data ?? [];

  useEffect(() => {
    if (guests.length === 0) {
      setSelectedGuestId(null);
      return;
    }
    const exists = guests.some((g) => g.id === selectedGuestId);
    if (!selectedGuestId || !exists) {
      setSelectedGuestId(guests[0].id);
    }
  }, [guests, selectedGuestId]);

  const timelineQuery = useGuestTimelineQuery(selectedGuestId);
  const sendReply = useSendReplyMutation();
  const saveProfile = useSaveProfileMutation();
  const mergeGuests = useMergeGuestsMutation();

  useEffect(() => {
    sendReply.reset();
    saveProfile.reset();
    mergeGuests.reset();
    setProfileOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedGuestId]);

  function handleSelectGuest(guestId: string) {
    setSelectedGuestId(guestId);
    setMobileView("chat");
  }

  async function handleSendReply(channel: ReplyChannel, text: string) {
    if (!selectedGuestId) return;
    await sendReply.mutateAsync({ guestId: selectedGuestId, channel, text });
  }

  async function handleSaveProfile(payload: SaveProfileInput) {
    if (!selectedGuestId) return;
    await saveProfile.mutateAsync({ guestId: selectedGuestId, payload });
  }

  async function handleMerge(targetGuestId: string, sourceGuestId: string) {
    await mergeGuests.mutateAsync({ targetGuestId, sourceGuestId });
    setSelectedGuestId(targetGuestId);
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      totalGuests={guests.length}
      isConnected={isConnected}
      session={session}
      onLogout={onLogout}
      isLoggingOut={isLoggingOut}
    >
      {activeTab === "channels" ? (
        <ChannelsPanel session={session} />
      ) : activeTab === "guests" ? (
        <GuestsPanel
          guests={guests}
          isPending={guestQuery.isPending}
          isFetching={guestQuery.isFetching}
          errorMessage={getErrorMessage(guestQuery.error)}
          onRefresh={() => void guestQuery.refetch()}
          onOpenChat={(guestId) => {
            setSelectedGuestId(guestId);
            setMobileView("chat");
            setActiveTab("inbox");
          }}
          onSaveProfile={async (guestId, payload) => {
            await saveProfile.mutateAsync({ guestId, payload });
          }}
          isSavingProfile={saveProfile.isPending}
        />
      ) : activeTab === "settings" ? (
        <SettingsPanel
          session={session}
          onLogoutAllDevices={onLogoutAllDevices}
          isLoggingOut={isLoggingOut}
        />
      ) : activeTab === "help" ? (
        <HelpPanel
          session={session}
          isConnected={isConnected}
          totalGuests={guests.length}
          onGoToChannels={() => setActiveTab("channels")}
        />
      ) : (
        <>
          <GuestListPanel
            guests={guests}
            selectedGuestId={selectedGuestId}
            isPending={guestQuery.isPending}
            isFetching={guestQuery.isFetching}
            errorMessage={getErrorMessage(guestQuery.error)}
            onSelectGuest={handleSelectGuest}
            onRefresh={() => {
              void guestQuery.refetch();
              if (selectedGuestId) void timelineQuery.refetch();
            }}
            className={mobileView === "chat" ? "hidden md:flex" : "flex"}
          />

          <ChatTimelinePanel
            guest={timelineQuery.data?.guest ?? null}
            channels={timelineQuery.data?.channels ?? []}
            messages={timelineQuery.data?.messages ?? []}
            isPending={selectedGuestId !== null && timelineQuery.isPending}
            errorMessage={getErrorMessage(timelineQuery.error)}
            isSending={sendReply.isPending}
            sendError={getErrorMessage(sendReply.error)}
            onSendReply={handleSendReply}
            onBack={() => setMobileView("list")}
            onOpenProfile={() => setProfileOpen(true)}
            className={mobileView === "list" ? "hidden md:flex" : "flex"}
          />

          <GuestProfilePanel
            guest={timelineQuery.data?.guest ?? null}
            channels={timelineQuery.data?.channels ?? []}
            allGuests={guests}
            isSavingProfile={saveProfile.isPending}
            saveError={getErrorMessage(saveProfile.error)}
            isMerging={mergeGuests.isPending}
            mergeError={getErrorMessage(mergeGuests.error)}
            onSaveProfile={handleSaveProfile}
            onMerge={handleMerge}
            isOpen={isProfileOpen}
            onClose={() => setProfileOpen(false)}
          />
        </>
      )}
    </AppShell>
  );
}
