import { apiRequest } from "./client";
import type { ChannelAccount } from "../types/channel";

export function fetchChannels(signal?: AbortSignal): Promise<ChannelAccount[]> {
  return apiRequest<ChannelAccount[]>("/channels", { signal });
}

export function requestChannelConnectUrl(
  channel: "instagram" | "facebook",
): Promise<{ authUrl: string }> {
  return apiRequest<{ authUrl: string }>(`/channels/${channel}/connect-url`, {
    method: "POST",
  });
}

export interface PendingFacebookPage {
  id: string;
  name: string;
  alreadyConnected: boolean;
}

export function fetchPendingFacebookPages(
  signal?: AbortSignal,
): Promise<{ pages: PendingFacebookPage[] }> {
  return apiRequest<{ pages: PendingFacebookPage[] }>(
    "/channels/facebook/pending-pages",
    { signal },
  );
}

export function connectSelectedFacebookPages(
  pageIds: string[],
): Promise<{ connectedCount: number }> {
  return apiRequest<{ connectedCount: number }>(
    "/channels/facebook/connect-pages",
    {
      method: "POST",
      body: { pageIds },
    },
  );
}

export function disconnectChannel(id: string): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>(`/channels/${id}`, {
    method: "DELETE",
  });
}
