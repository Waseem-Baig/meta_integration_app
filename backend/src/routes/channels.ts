import { Channel, ChannelAccountStatus } from "@prisma/client";
import { Request, Response, Router } from "express";
import { prisma } from "../db/prisma";
import {
  createOAuthState,
  decryptChannelToken,
  encryptChannelToken,
  verifyOAuthState,
} from "../security/crypto";
import {
  clearPendingFbCookie,
  getPendingFbCookie,
  setPendingFbCookie,
} from "../security/cookies";
import {
  authenticateCookieHeader,
  requireAuth,
  requireRole,
} from "../middleware/auth";
import { asyncHandler } from "../http/async-handler";
import {
  buildFacebookAuthUrl,
  buildInstagramAuthUrl,
  exchangeFacebookCodeForUserToken,
  exchangeInstagramCode,
  fetchFacebookPages,
  subscribeFacebookPage,
} from "../meta/oauth";

export const channelsRouter = Router();

function getFrontendBaseUrl(): string {
  const firstOrigin =
    process.env.FRONTEND_ORIGIN?.split(",")[0]?.trim() ||
    "http://localhost:5173";
  return firstOrigin.replace(/\/+$/, "");
}

function redirectToChannels(
  res: Response,
  params: Record<string, string>,
): void {
  const search = new URLSearchParams({ tab: "channels", ...params });
  res.redirect(`${getFrontendBaseUrl()}/?${search.toString()}`);
}

interface PendingFbPayload {
  uid: string;
  wid: string;
  userToken: string;
  exp: number;
}

function readPendingFbToken(
  req: Request,
  expectedUserId: string,
  expectedWorkspaceId: string,
): string | null {
  const raw = getPendingFbCookie(req.headers.cookie);
  if (!raw) return null;

  const decrypted = decryptChannelToken(raw);
  if (!decrypted) return null;

  try {
    const parsed = JSON.parse(decrypted) as Partial<PendingFbPayload>;
    const now = Math.floor(Date.now() / 1000);
    if (
      parsed.uid !== expectedUserId ||
      parsed.wid !== expectedWorkspaceId ||
      typeof parsed.userToken !== "string" ||
      typeof parsed.exp !== "number" ||
      parsed.exp <= now
    ) {
      return null;
    }
    return parsed.userToken;
  } catch {
    return null;
  }
}

async function upsertWorkspaceChannel(input: {
  workspaceId: string;
  connectedByUserId: string;
  channel: Channel;
  externalAccountId: string;
  displayName: string | null;
  username: string | null;
  accessToken: string;
  tokenExpiresAt: Date | null;
}): Promise<void> {
  const existing = await prisma.channelAccount.findUnique({
    where: {
      channel_externalAccountId: {
        channel: input.channel,
        externalAccountId: input.externalAccountId,
      },
    },
    select: {
      id: true,
      workspaceId: true,
      status: true,
    },
  });
  if (
    existing &&
    existing.workspaceId !== input.workspaceId &&
    existing.status === ChannelAccountStatus.CONNECTED
  ) {
    throw new Error(
      `This ${input.channel} account is already connected to another workspace.`,
    );
  }
  const accessTokenEncrypted = encryptChannelToken(input.accessToken);
  if (existing) {
    await prisma.channelAccount.update({
      where: { id: existing.id },
      data: {
        workspaceId: input.workspaceId,
        displayName: input.displayName,
        username: input.username,
        accessTokenEncrypted,
        tokenExpiresAt: input.tokenExpiresAt,
        status: ChannelAccountStatus.CONNECTED,
        connectedByUserId: input.connectedByUserId,
      },
    });
    return;
  }
  await prisma.channelAccount.create({
    data: {
      workspaceId: input.workspaceId,
      channel: input.channel,
      externalAccountId: input.externalAccountId,
      displayName: input.displayName,
      username: input.username,
      accessTokenEncrypted,
      tokenExpiresAt: input.tokenExpiresAt,
      status: ChannelAccountStatus.CONNECTED,
      connectedByUserId: input.connectedByUserId,
    },
  });
}

// ----------------------------------------------------------------------------
// GET /channels — list connected channels for the current workspace
// ----------------------------------------------------------------------------
channelsRouter.get(
  "/channels",
  requireAuth,
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const accounts = await prisma.channelAccount.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        channel: true,
        externalAccountId: true,
        displayName: true,
        username: true,
        status: true,
        tokenExpiresAt: true,
        createdAt: true,
        updatedAt: true,
        connectedBy: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
    res.json(accounts);
  }),
);

// ----------------------------------------------------------------------------
// POST /channels/instagram/connect-url — start Instagram Business Login OAuth
// ----------------------------------------------------------------------------
channelsRouter.post(
  "/channels/instagram/connect-url",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  (req: Request, res: Response) => {
    try {
      const auth = req.auth!;
      const state = createOAuthState({
        userId: auth.userId,
        workspaceId: auth.workspaceId,
        channel: "instagram",
      });
      const authUrl = buildInstagramAuthUrl(state);
      res.json({ authUrl });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Instagram OAuth is not configured on this server.";
      res.status(503).json({ error: message });
    }
  },
);

// ----------------------------------------------------------------------------
// GET /channels/instagram/callback — handle redirect back from Instagram
// ----------------------------------------------------------------------------
channelsRouter.get(
  "/channels/instagram/callback",
  async (req: Request, res: Response) => {
    const metaError =
      typeof req.query.error_description === "string"
        ? req.query.error_description
        : typeof req.query.error === "string"
          ? req.query.error
          : null;
    if (metaError) {
      redirectToChannels(res, { oauthError: metaError });
      return;
    }
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const rawState = typeof req.query.state === "string" ? req.query.state : "";
    if (!code || !rawState) {
      redirectToChannels(res, {
        oauthError: "Missing code or state in Instagram OAuth callback.",
      });
      return;
    }
    const state = verifyOAuthState(rawState);
    if (!state || state.channel !== "instagram") {
      redirectToChannels(res, {
        oauthError:
          "Invalid or expired Instagram OAuth state. Please try again.",
      });
      return;
    }
    try {
      const auth = await authenticateCookieHeader(req.headers.cookie);
      if (
        !auth ||
        auth.userId !== state.uid ||
        auth.workspaceId !== state.wid ||
        (auth.role !== "OWNER" && auth.role !== "ADMIN")
      ) {
        redirectToChannels(res, {
          oauthError:
            "Session mismatch during OAuth callback. Please sign in and retry.",
        });
        return;
      }
      const account = await exchangeInstagramCode(code);
      await upsertWorkspaceChannel({
        workspaceId: auth.workspaceId,
        connectedByUserId: auth.userId,
        channel: Channel.instagram,
        externalAccountId: account.externalAccountId,
        displayName: account.displayName,
        username: account.username,
        accessToken: account.accessToken,
        tokenExpiresAt: account.tokenExpiresAt,
      });
      redirectToChannels(res, { connected: "instagram" });
    } catch (err) {
      console.error("Instagram OAuth callback failed:", err);
      const message =
        err instanceof Error ? err.message : "Failed to connect Instagram.";
      redirectToChannels(res, { oauthError: message });
    }
  },
);

// ----------------------------------------------------------------------------
// POST /channels/facebook/connect-url — start Facebook Page Login OAuth
// ----------------------------------------------------------------------------
channelsRouter.post(
  "/channels/facebook/connect-url",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  (req: Request, res: Response) => {
    try {
      const auth = req.auth!;
      const state = createOAuthState({
        userId: auth.userId,
        workspaceId: auth.workspaceId,
        channel: "facebook",
      });
      const authUrl = buildFacebookAuthUrl(state);
      res.json({ authUrl });
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Facebook OAuth is not configured on this server.";
      res.status(503).json({ error: message });
    }
  },
);

// ----------------------------------------------------------------------------
// GET /channels/facebook/callback — handle redirect back from Facebook
// ----------------------------------------------------------------------------
channelsRouter.get(
  "/channels/facebook/callback",
  async (req: Request, res: Response) => {
    const metaError =
      typeof req.query.error_description === "string"
        ? req.query.error_description
        : typeof req.query.error === "string"
          ? req.query.error
          : null;
    if (metaError) {
      redirectToChannels(res, { oauthError: metaError });
      return;
    }
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const rawState = typeof req.query.state === "string" ? req.query.state : "";
    if (!code || !rawState) {
      redirectToChannels(res, {
        oauthError: "Missing code or state in Facebook OAuth callback.",
      });
      return;
    }
    const state = verifyOAuthState(rawState);
    if (!state || state.channel !== "facebook") {
      redirectToChannels(res, {
        oauthError:
          "Invalid or expired Facebook OAuth state. Please try again.",
      });
      return;
    }
    try {
      const auth = await authenticateCookieHeader(req.headers.cookie);
      if (
        !auth ||
        auth.userId !== state.uid ||
        auth.workspaceId !== state.wid ||
        (auth.role !== "OWNER" && auth.role !== "ADMIN")
      ) {
        redirectToChannels(res, {
          oauthError:
            "Session mismatch during OAuth callback. Please sign in and retry.",
        });
        return;
      }
      const userToken = await exchangeFacebookCodeForUserToken(code);
      const pendingPayload: PendingFbPayload = {
        uid: auth.userId,
        wid: auth.workspaceId,
        userToken,
        exp: Math.floor(Date.now() / 1000) + 10 * 60,
      };
      setPendingFbCookie(
        res,
        encryptChannelToken(JSON.stringify(pendingPayload)),
        req,
      );
      redirectToChannels(res, { pickFacebookPage: "1" });
    } catch (err) {
      console.error("Facebook OAuth callback failed:", err);
      const message =
        err instanceof Error ? err.message : "Failed to connect Facebook Page.";
      redirectToChannels(res, { oauthError: message });
    }
  },
);

// ----------------------------------------------------------------------------
// GET /channels/facebook/pending-pages — list Pages from temporary OAuth cookie
// ----------------------------------------------------------------------------
channelsRouter.get(
  "/channels/facebook/pending-pages",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const userToken = readPendingFbToken(req, auth.userId, auth.workspaceId);

    if (!userToken) {
      res.status(400).json({
        error:
          "Facebook Page selection expired. Please click Connect Facebook Page again.",
      });
      return;
    }

    const pages = await fetchFacebookPages(userToken);
    const existing = await prisma.channelAccount.findMany({
      where: {
        workspaceId: auth.workspaceId,
        channel: Channel.facebook,
        status: ChannelAccountStatus.CONNECTED,
      },
      select: { externalAccountId: true },
    });
    const connectedIds = new Set(existing.map((e) => e.externalAccountId));

    res.json({
      pages: pages.map((p) => ({
        id: p.externalAccountId,
        name: p.displayName || p.externalAccountId,
        alreadyConnected: connectedIds.has(p.externalAccountId),
      })),
    });
  }),
);

// ----------------------------------------------------------------------------
// POST /channels/facebook/connect-pages — connect ONLY the user-selected Page(s)
// ----------------------------------------------------------------------------
channelsRouter.post(
  "/channels/facebook/connect-pages",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req, res) => {
    const auth = req.auth!;
    const rawPageIds: unknown = req.body?.pageIds;

    if (
      !Array.isArray(rawPageIds) ||
      rawPageIds.length === 0 ||
      !rawPageIds.every((id) => typeof id === "string" && id.trim().length > 0)
    ) {
      res
        .status(400)
        .json({ error: "Select at least one Facebook Page to connect." });
      return;
    }

    const userToken = readPendingFbToken(req, auth.userId, auth.workspaceId);
    if (!userToken) {
      res.status(400).json({
        error:
          "Facebook Page selection expired. Please click Connect Facebook Page again.",
      });
      return;
    }

    const selectedSet = new Set(rawPageIds.map((id) => id.trim()));
    const allPages = await fetchFacebookPages(userToken);
    const chosenPages = allPages.filter((p) =>
      selectedSet.has(p.externalAccountId),
    );

    if (chosenPages.length === 0) {
      res.status(400).json({ error: "Selected Facebook Page(s) not found." });
      return;
    }

    for (const page of chosenPages) {
      await subscribeFacebookPage(page.externalAccountId, page.accessToken);
      await upsertWorkspaceChannel({
        workspaceId: auth.workspaceId,
        connectedByUserId: auth.userId,
        channel: Channel.facebook,
        externalAccountId: page.externalAccountId,
        displayName: page.displayName,
        username: null,
        accessToken: page.accessToken,
        tokenExpiresAt: page.tokenExpiresAt,
      });
    }

    clearPendingFbCookie(res, req);
    res.json({ connectedCount: chosenPages.length });
  }),
);

// ----------------------------------------------------------------------------
// DELETE /channels/:id — disconnect a channel from the current workspace
// ----------------------------------------------------------------------------
channelsRouter.delete(
  "/channels/:id",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req, res) => {
    const workspaceId = req.auth!.workspaceId;
    const id = req.params.id as string;
    const existing = await prisma.channelAccount.findFirst({
      where: { id, workspaceId },
      select: { id: true },
    });
    if (!existing) {
      res.status(404).json({ error: "Channel account not found." });
      return;
    }
    await prisma.channelAccount.delete({
      where: { id: existing.id },
    });
    res.json({ ok: true });
  }),
);
