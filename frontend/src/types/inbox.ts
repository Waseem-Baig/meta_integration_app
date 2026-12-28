export type Channel = "instagram" | "facebook" | "whatsapp";
export type ReplyChannel = "instagram" | "facebook";
export type Direction = "inbound" | "outbound";

export interface InboxGuest {
  id: string;
  isKnown: boolean;
  name: string | null;
  email: string | null;
  phone: string | null;
  lastMessageAt: string;
  latestText: string | null;
  latestChannel: Channel | null;
  latestDirection: Direction | null;
}

export interface GuestChannel {
  channel: Channel;
  externalId: string;
  lastInboundAt: string | null;
  canReply: boolean;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  channel: Channel;
  direction: Direction;
  externalMessageId: string;
  text: string;
  createdAt: string;
}

export interface GuestProfile {
  id: string;
  isKnown: boolean;
  name: string | null;
  email: string | null;
  phone: string | null;
  lastMessageAt: string;
}

export interface GuestTimelineResponse {
  guest: GuestProfile;
  channels: GuestChannel[];
  messages: ChatMessage[];
}

export interface SaveProfileInput {
  name: string;
  email?: string;
  phone?: string;
}
