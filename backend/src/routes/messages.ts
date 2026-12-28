import { Router } from "express";
import { sendChannelMessage, sendMessage } from "../meta/send-messages";
import { prisma } from "../db/prisma";
import { asyncHandler } from "../http/async-handler";
import { broadcastInboxEvent } from "../realtime/ws-hub";
import { requireAuth } from "../middleware/auth";
import { decryptChannelToken } from "../security/crypto";

export const messageRouter = Router();

messageRouter.get(
  "/guests",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;

    const guests = await prisma.guest.findMany({
      where: { workspaceId, mergedIntoId: null },
      orderBy: { lastMessageAt: "desc" },
      include: {
        identities: {
          include: {
            conversation: {
              include: {
                messages: {
                  orderBy: { createdAt: "desc" },
                  take: 1,
                },
              },
            },
          },
        },
      },
    });

    const inbox = guests.map((guest) => {
      const latest = guest.identities
        .flatMap((identity) => identity.conversation?.messages ?? [])
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

      return {
        id: guest.id,
        isKnown: guest.isKnown,
        name: guest.name,
        email: guest.email,
        phone: guest.phone,
        lastMessageAt: guest.lastMessageAt,
        latestText: latest?.text ?? null,
        latestChannel: latest?.channel ?? null,
        latestDirection: latest?.direction ?? null,
      };
    });

    res.json(inbox);
  }),
);

messageRouter.get(
  "/guests/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const id = req.params.id as string;

    let guest = await prisma.guest.findUnique({
      where: { id, workspaceId },
      include: {
        identities: {
          include: { conversation: true },
        },
      },
    });

    if (!guest) {
      res.status(404).json({ error: "Guest not found." });
      return;
    }

    if (guest.mergedIntoId) {
      guest = await prisma.guest.findUnique({
        where: { id: guest.mergedIntoId, workspaceId },
        include: {
          identities: {
            include: { conversation: true },
          },
        },
      });

      if (!guest) {
        res.status(404).json({ error: "Guest not found." });
        return;
      }
    }

    const messages = await prisma.message.findMany({
      where: {
        conversation: {
          identity: {
            guestId: guest.id,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    const replyWindowMs = 24 * 60 * 60 * 1000;
    const now = Date.now();

    const channels = guest.identities.map((identity) => {
      const lastInboundAt = identity.conversation?.lastInboundAt ?? null;
      const canReply =
        lastInboundAt !== null &&
        now - lastInboundAt.getTime() <= replyWindowMs;

      return {
        channel: identity.channel,
        externalId: identity.externalId,
        lastInboundAt,
        canReply,
      };
    });

    res.json({
      guest: {
        id: guest.id,
        isKnown: guest.isKnown,
        name: guest.name,
        email: guest.email,
        phone: guest.phone,
        lastMessageAt: guest.lastMessageAt,
      },
      channels,
      messages,
    });
  }),
);

messageRouter.post(
  "/guests/:id/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const id = req.params.id as string;
    const text: unknown = req.body?.text;
    const channel: unknown = req.body?.channel;

    if (typeof text !== "string" || text.trim().length === 0) {
      res.status(400).json({ error: "text is required." });
      return;
    }

    const cleanText = text.trim();

    if (channel !== "instagram" && channel !== "facebook") {
      res.status(400).json({ error: "channel must be instagram or facebook." });
      return;
    }

    let guest = await prisma.guest.findFirst({ where: { id, workspaceId } });

    if (!guest) {
      res.status(404).json({ error: "Guest not found." });
      return;
    }

    if (guest.mergedIntoId) {
      guest = await prisma.guest.findUnique({
        where: { id: guest.mergedIntoId, workspaceId },
      });

      if (!guest) {
        res.status(404).json({ error: "Guest not found." });
        return;
      }
    }

    const identity = await prisma.guestIdentity.findFirst({
      where: { guestId: guest.id, channel },
      include: { conversation: true },
    });

    if (!identity?.conversation) {
      res.status(404).json({ error: `Guest has no ${channel} conversation.` });
      return;
    }

    const conversation = identity.conversation;

    if (!conversation.lastInboundAt) {
      res.status(400).json({ error: "The 24-hour reply window has closed." });
      return;
    }

    const replyWindowMs = 24 * 60 * 60 * 1000;
    const ageMs = Date.now() - conversation.lastInboundAt.getTime();

    if (ageMs > replyWindowMs) {
      res.status(400).json({ error: "The 24-hour reply window has closed." });
      return;
    }

    const channelAccount = await prisma.channelAccount.findFirst({
      where: {
        workspaceId,
        channel,
        externalAccountId: identity.accountId,
        status: "CONNECTED",
      },
      select: {
        id: true,
        externalAccountId: true,
        accessTokenEncrypted: true,
      },
    });

    if (!channelAccount) {
      res.status(400).json({
        error: `This ${channel} account is not connected to your workspace. Please connect it in Channels`,
      });
      return;
    }

    const accessToken = decryptChannelToken(
      channelAccount.accessTokenEncrypted,
    );
    if (!accessToken) {
      res.status(500).json({
        error: `Failed to decrypt ${channel} access token. Please reconnect this channel.`,
      });
      return;
    }

    try {
      const result = await sendChannelMessage({
        channel,
        accountId: channelAccount.externalAccountId,
        accessToken,
        recipientId: identity.externalId,
        text: cleanText,
      });
      const metaBody = result.body as {
        message_id?: string;
        error?: { code?: number };
      };
      // Auto-mark channel TOKEN_EXPIRED if Meta rejects the OAuth token (HTTP 401 or error code 190)
      if (result.status === 401 || metaBody.error?.code === 190) {
        await prisma.channelAccount.update({
          where: { id: channelAccount.id },
          data: { status: "TOKEN_EXPIRED" },
        });
      }

      if (result.status !== 200 || !metaBody.message_id) {
        res.status(result.status).json(result.body);
        return;
      }

      const now = new Date();

      const saved = await prisma.$transaction(async (tx) => {
        const message = await tx.message.create({
          data: {
            conversationId: conversation.id,
            channel,
            direction: "outbound",
            externalMessageId: metaBody.message_id as string,
            text: cleanText,
          },
        });

        await tx.conversation.update({
          where: { id: conversation.id },
          data: { lastMessageAt: now },
        });

        await tx.guest.update({
          where: { id: guest.id as string },
          data: { lastMessageAt: now },
        });

        return message;
      });

      broadcastInboxEvent(
        { type: "message:new", guestId: guest.id },
        workspaceId,
      );

      res.status(201).json(saved);
    } catch (error: unknown) {
      console.error(error);
      res.status(500).json({ error: "Failed to send message." });
    }
  }),
);

messageRouter.patch(
  "/guests/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const id = req.params.id as string;
    const rawName: unknown = req.body?.name;
    const rawEmail: unknown = req.body?.email;
    const rawPhone: unknown = req.body?.phone;

    if (typeof rawName !== "string" || rawName.trim().length === 0) {
      res.status(400).json({ error: "name is required." });
      return;
    }

    const email =
      typeof rawEmail === "string" && rawEmail.trim().length > 0
        ? rawEmail.trim()
        : null;

    const phone =
      typeof rawPhone === "string" && rawPhone.trim().length > 0
        ? rawPhone.trim()
        : null;

    const existing = await prisma.guest.findFirst({
      where: { id, workspaceId },
    });

    if (!existing) {
      res.status(404).json({ error: "Guest not found." });
      return;
    }

    if (existing.mergedIntoId) {
      res.status(400).json({
        error: "Guest was merged into another guest.",
        mergedIntoId: existing.mergedIntoId,
      });
      return;
    }

    const updated = await prisma.guest.update({
      where: { id },
      data: {
        name: rawName.trim(),
        email,
        phone,
        isKnown: true,
      },
    });

    broadcastInboxEvent(
      { type: "guest:updated", guestId: updated.id },
      workspaceId,
    );

    res.json(updated);
  }),
);

messageRouter.post(
  "/guests/:id/merge",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const targetId = req.params.id as string;
    const sourceGuestId: unknown = req.body?.sourceGuestId;

    if (typeof sourceGuestId !== "string" || sourceGuestId.length === 0) {
      res.status(400).json({ error: "sourceGuestId is required." });
      return;
    }

    if (sourceGuestId === targetId) {
      res.status(400).json({ error: "Cannot merge a guest into itself." });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.guest.findUnique({
        where: { id: targetId, workspaceId },
      });
      const source = await tx.guest.findUnique({
        where: { id: sourceGuestId, workspaceId },
      });

      if (!target) {
        return { status: 404, body: { error: "Target guest not found." } };
      }

      if (!source) {
        return { status: 404, body: { error: "Source guest not found." } };
      }

      if (target.mergedIntoId) {
        return {
          status: 400,
          body: { error: "Target guest was already merged away." },
        };
      }

      if (source.mergedIntoId) {
        return {
          status: 400,
          body: { error: "Source guest was already merged away." },
        };
      }

      if (source.isKnown && !target.isKnown) {
        return {
          status: 400,
          body: {
            error:
              "Merge into the known guest instead: use the known guest id in the URL.",
          },
        };
      }

      const lastMessageAt =
        target.lastMessageAt > source.lastMessageAt
          ? target.lastMessageAt
          : source.lastMessageAt;

      await tx.guestIdentity.updateMany({
        where: { guestId: source.id },
        data: { guestId: target.id },
      });

      await tx.guest.updateMany({
        where: { mergedIntoId: source.id },
        data: { mergedIntoId: target.id },
      });

      await tx.guest.update({
        where: { id: source.id },
        data: { mergedIntoId: target.id },
      });

      const merged = await tx.guest.update({
        where: { id: target.id },
        data: { lastMessageAt },
        include: { identities: true },
      });

      return { status: 200, body: merged };
    });

    if (result.status === 200) {
      broadcastInboxEvent(
        {
          type: "guest:merged",
          targetGuestId: targetId,
          sourceGuestId,
        },
        workspaceId,
      );
    }

    res.status(result.status).json(result.body);
  }),
);
