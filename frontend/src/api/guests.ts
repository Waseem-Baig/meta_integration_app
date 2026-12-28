import type {
  ChatMessage,
  GuestProfile,
  GuestTimelineResponse,
  InboxGuest,
  ReplyChannel,
  SaveProfileInput,
} from "../types/inbox";
import { apiRequest } from "./client";

export const guestsApi = {
  list(signal?: AbortSignal): Promise<InboxGuest[]> {
    return apiRequest<InboxGuest[]>("/guests", { signal });
  },

  getTimeline(
    guestId: string,
    signal?: AbortSignal,
  ): Promise<GuestTimelineResponse> {
    return apiRequest<GuestTimelineResponse>(
      `/guests/${encodeURIComponent(guestId)}/messages`,
      { signal },
    );
  },

  sendReply(
    guestId: string,
    payload: { channel: ReplyChannel; text: string },
  ): Promise<ChatMessage> {
    return apiRequest<ChatMessage>(
      `/guests/${encodeURIComponent(guestId)}/messages`,
      { method: "POST", body: payload },
    );
  },

  saveProfile(
    guestId: string,
    payload: SaveProfileInput,
  ): Promise<GuestProfile> {
    return apiRequest<GuestProfile>(`/guests/${encodeURIComponent(guestId)}`, {
      method: "PATCH",
      body: payload,
    });
  },

  merge(targetGuestId: string, sourceGuestId: string): Promise<GuestProfile> {
    return apiRequest<GuestProfile>(
      `/guests/${encodeURIComponent(targetGuestId)}/merge`,
      { method: "POST", body: { sourceGuestId } },
    );
  },
};
