import { Router } from "express";
import { RawBodyRequest } from "../http/raw-body";
import { verifyMetaSignature } from "../meta/verify-signature";
import { prisma } from "../db/prisma";
import { broadcastInboxEvent } from "../realtime/ws-hub";

export const metaWebhookRouter = Router();

metaWebhookRouter.get("/webhooks/meta", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken = process.env.META_VERIFY_TOKEN;

  if (
    mode === "subscribe" &&
    typeof token === "string" &&
    token.length > 0 &&
    token === verifyToken &&
    typeof challenge === "string"
  ) {
    res.status(200).type("text/plain").send(challenge);
    return;
  }

  res.sendStatus(403);
});

metaWebhookRouter.post("/webhooks/meta", async (req: RawBodyRequest, res) => {
  const signature = req.header("x-hub-signature-256");

  if (!verifyMetaSignature(req.rawBody, signature)) {
    console.warn("Rejected webhook: invalid x-hub-signature-256");
    res.sendStatus(401);
    return;
  }

  const body = req.body;

  if (body.object !== "instagram" && body.object !== "page") {
    res.sendStatus(404);
    return;
  }

  res.sendStatus(200);

  const channel = body.object === "instagram" ? "instagram" : "facebook";

  for (const entry of body.entry ?? []) {
    for (const event of entry.messaging ?? []) {
      if (event.message && !event.message.is_echo) {
        const guestId = event.sender?.id;
        const accountId = event.recipient?.id;
        const externalMessageId = event.message.mid;
        const text = event.message.text ?? "(attachment / non-text)";

        if (guestId && accountId && externalMessageId) {
          try {
            const senderId = guestId;
            const now = new Date();

            const saved = await prisma.$transaction(async (tx) => {
              const duplicate = await tx.message.findUnique({
                where: { externalMessageId },
                select: { id: true },
              });

              if (duplicate) {
                return null;
              }

              const channelAccount = await tx.channelAccount.findUnique({
                where: {
                  channel_externalAccountId: {
                    channel,
                    externalAccountId: accountId,
                  },
                },
                select: {
                  workspaceId: true,
                  status: true,
                },
              });

              if (!channelAccount || channelAccount.status !== "CONNECTED") {
                console.warn(
                  `Ignoring inbound ${channel} message for unconnected accountId=${accountId}`,
                );
                return null;
              }

              const workspaceId = channelAccount.workspaceId;

              const existingIdentity = await tx.guestIdentity.findUnique({
                where: {
                  channel_externalId_accountId: {
                    channel,
                    externalId: senderId,
                    accountId,
                  },
                },
                include: {
                  guest: true,
                  conversation: true,
                },
              });

              const canonicalGuestId = existingIdentity
                ? (existingIdentity.guest.mergedIntoId ??
                  existingIdentity.guestId)
                : (
                    await tx.guest.create({
                      data: { workspaceId, lastMessageAt: now },
                    })
                  ).id;

              if (existingIdentity) {
                await tx.guest.update({
                  where: { id: canonicalGuestId },
                  data: { workspaceId, lastMessageAt: now },
                });
              }

              const identity =
                existingIdentity ??
                (await tx.guestIdentity.create({
                  data: {
                    guestId: canonicalGuestId,
                    channel,
                    externalId: senderId,
                    accountId,
                  },
                }));

              const conversation = existingIdentity?.conversation
                ? await tx.conversation.update({
                    where: { id: existingIdentity.conversation.id },
                    data: {
                      lastInboundAt: now,
                      lastMessageAt: now,
                    },
                  })
                : await tx.conversation.create({
                    data: {
                      identityId: identity.id,
                      lastInboundAt: now,
                      lastMessageAt: now,
                    },
                  });

              await tx.message.create({
                data: {
                  conversationId: conversation.id,
                  channel,
                  direction: "inbound",
                  externalMessageId,
                  text,
                  createdAt: now,
                },
              });
              return {
                guestId: canonicalGuestId,
                workspaceId,
              };
            });

            if (saved) {
              broadcastInboxEvent(
                {
                  type: "message:new",
                  guestId: saved.guestId,
                },
                saved.workspaceId,
              );
            }
          } catch (error) {
            console.error("Failed to save inbound message", error);
          }
        }

        console.log(`INBOUND ${channel}`, {
          senderId: event.sender?.id,
          recipientAccountId: event.recipient?.id,
          messageId: event.message.mid,
          text: event.message.text ?? "(attachment / non-text)",
        });
      }
    }
  }
});
