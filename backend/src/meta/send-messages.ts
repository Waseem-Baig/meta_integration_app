export interface SendChannelMessageInput {
  channel: "instagram" | "facebook";
  accountId: string;
  accessToken: string;
  recipientId: string;
  text: string;
}

export async function sendChannelMessage({
  channel,
  accountId,
  accessToken,
  recipientId,
  text,
}: SendChannelMessageInput) {
  // Instagram Business Login tokens start with "IG" and use graph.instagram.com/v21.0/me/messages
  const isInstagramLoginToken =
    channel === "instagram" && accessToken.startsWith("IG");

  const endpoint = isInstagramLoginToken
    ? "https://graph.instagram.com/v21.0/me/messages"
    : `https://graph.facebook.com/v21.0/${accountId}/messages`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      recipient: { id: recipientId },
      messaging_type: "RESPONSE",
      message: { text },
    }),
  });

  const body: unknown = await response.json();
  return { status: response.status, body };
}

// Legacy CLI script helper (scripts/send-reply.ts)
export async function sendMessage(recipientId: string, text: string) {
  const pageId = process.env.META_PAGE_ID;
  const token = process.env.META_PAGE_ACCESS_TOKEN;

  if (!pageId || !token) {
    throw new Error("META_PAGE_ID and META_PAGE_ACCESS_TOKEN are required");
  }

  return sendChannelMessage({
    channel: "facebook",
    accountId: pageId,
    accessToken: token,
    recipientId,
    text,
  });
}
