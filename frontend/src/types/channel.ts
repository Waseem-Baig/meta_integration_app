import type { Channel } from "./inbox";

export type ChannelAccountStatus =
  | "CONNECTED"
  | "DISCONNECTED"
  | "TOKEN_EXPIRED";

export interface ChannelAccount {
  id: string;
  channel: Channel;
  externalAccountId: string;
  displayName: string | null;
  username: string | null;
  status: ChannelAccountStatus;
  tokenExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  connectedBy: {
    id: string;
    name: string;
    email: string;
  } | null;
}
