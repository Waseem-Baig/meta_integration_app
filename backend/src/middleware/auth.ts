import { WorkspaceRole } from "@prisma/client";
import { getSessionCookie } from "../security/cookies";
import { verifySessionToken } from "../security/crypto";
import { prisma } from "../db/prisma";
import { NextFunction, Request, Response } from "express";

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

/**
 * Shared authenticator for both Express HTTP middleware AND WebSocket upgrades.
 * Returns null if cookie is missing, tampered, expired, revoked, or membership was removed.
 */
export async function authenticateCookieHeader(
  cookieHeader: string | undefined,
): Promise<AuthContext | null> {
  const token = getSessionCookie(cookieHeader);
  if (!token) return null;

  const payload = verifySessionToken(token);
  if (!payload) return null;

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: payload.wid,
        userId: payload.uid,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          tokenVersion: true,
        },
      },
      workspace: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!membership) return null;

  if (membership.user.tokenVersion !== payload.tv) {
    return null;
  }

  return {
    userId: membership.user.id,
    email: membership.user.email,
    name: membership.user.name,
    workspaceId: membership.workspace.id,
    workspaceName: membership.workspace.name,
    role: membership.role,
    tokenVersion: membership.user.tokenVersion,
  };
}

/**
 * Protects any route that requires a logged-in workspace member.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const auth = await authenticateCookieHeader(req.headers.cookie);
    if (!auth) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    req.auth = auth;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * RBAC guard — always place AFTER `requireAuth`.
 * Example: router.post("/channels/...", requireAuth, requireRole("OWNER", "ADMIN"), handler)
 */
export function requireRole(...allowedRoles: WorkspaceRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({
        error: `Forbidden. Requires one of these roles: ${allowedRoles.join(", ")}.`,
      });
      return;
    }

    next();
  };
}
