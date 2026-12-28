import { Request, Response, Router } from "express";
import { prisma } from "../db/prisma";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
} from "../security/crypto";
import { WorkspaceRole } from "@prisma/client";
import { clearSessionCookie, setSessionCookie } from "../security/cookies";
import { authenticateCookieHeader, requireAuth } from "../middleware/auth";

export const authRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

// POST /auth/register
authRouter.post("/auth/register", async (req: Request, res: Response, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    const rawWorkspaceName =
      typeof req.body?.workspaceName === "string"
        ? req.body.workspaceName.trim()
        : "";

    if (name.length < 2) {
      res.status(400).json({ error: "Name must be atleast 2 characters." });
      return;
    }

    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }

    if (password.length < 8) {
      res
        .status(400)
        .json({ error: "Password must be atleast 8 characters long." });
      return;
    }

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      res
        .status(409)
        .json({ error: "An account with this email already exists." });
      return;
    }

    const passwordHash = await hashPassword(password);
    const workspaceName = rawWorkspaceName || `${name}'s Workspace`;

    // Atomic transaction: create User + Workspace + OWNER membership together.
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          tokenVersion: true,
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          name: workspaceName,
        },
        select: {
          id: true,
          name: true,
        },
      });

      const membership = await tx.workspaceMember.create({
        data: {
          workspaceId: workspace.id,
          userId: user.id,
          role: WorkspaceRole.OWNER,
        },
        select: {
          role: true,
        },
      });

      return { user, workspace, role: membership.role };
    });

    const token = createSessionToken({
      userId: created.user.id,
      workspaceId: created.workspace.id,
      role: created.role,
      tokenVersion: created.user.tokenVersion,
    });

    setSessionCookie(res, token, req);

    res.status(201).json({
      user: {
        id: created.user.id,
        name: created.user.name,
        email: created.user.email,
      },
      workspace: created.workspace,
      role: created.role,
    });
  } catch (err) {
    next(err);
  }
});

// POST /auth/login
authRouter.post("/auth/login", async (req: Request, res: Response, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) {
      res.status(400).json({ error: "Email and password are required." });
      return;
    }
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: {
            workspace: {
              select: { id: true, name: true },
            },
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });
    if (!user) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const passwordValid = await verifyPassword(password, user.passwordHash);
    if (!passwordValid) {
      res.status(401).json({ error: "Invalid email or password." });
      return;
    }
    const primaryMembership = user.memberships[0];
    if (!primaryMembership) {
      res
        .status(403)
        .json({ error: "Your account does not belong to any workspace." });
      return;
    }
    const token = createSessionToken({
      userId: user.id,
      workspaceId: primaryMembership.workspace.id,
      role: primaryMembership.role,
      tokenVersion: user.tokenVersion,
    });
    setSessionCookie(res, token, req);
    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      workspace: primaryMembership.workspace,
      role: primaryMembership.role,
      workspaces: user.memberships.map((m) => ({
        id: m.workspace.id,
        name: m.workspace.name,
        role: m.role,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /auth/logout
authRouter.post("/auth/logout", async (req: Request, res: Response, next) => {
  try {
    const allDevices = req.body?.allDevices === true;
    if (allDevices) {
      const auth = await authenticateCookieHeader(req.headers.cookie);
      if (auth) {
        await prisma.user.update({
          where: { id: auth.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      }
    }
    clearSessionCookie(res, req);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /auth/me
authRouter.get(
  "/auth/me",
  requireAuth,
  async (req: Request, res: Response, next) => {
    try {
      const auth = req.auth!;
      const memberships = await prisma.workspaceMember.findMany({
        where: { userId: auth.userId },
        include: {
          workspace: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "asc" },
      });
      res.json({
        user: {
          id: auth.userId,
          name: auth.name,
          email: auth.email,
        },
        workspace: {
          id: auth.workspaceId,
          name: auth.workspaceName,
        },
        role: auth.role,
        workspaces: memberships.map((m) => ({
          id: m.workspace.id,
          name: m.workspace.name,
          role: m.role,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);
