import { WorkspaceRole } from "@prisma/client";
import { Request, Response, Router } from "express";
import { prisma } from "../db/prisma";
import { asyncHandler } from "../http/async-handler";
import { requireAuth, requireRole } from "../middleware/auth";
import { hashPassword } from "../security/crypto";

export const workspaceRouter = Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = new Set<WorkspaceRole>(["OWNER", "ADMIN", "AGENT"]);

function parseRole(raw: unknown): WorkspaceRole | null {
  if (typeof raw !== "string") return null;
  const upper = raw.trim().toUpperCase() as WorkspaceRole;
  return VALID_ROLES.has(upper) ? upper : null;
}

// GET /workspace — workspace details, summary counts, and team members
workspaceRouter.get(
  "/workspace",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const auth = req.auth!;

    const [workspace, members, channelCount, guestCount] = await Promise.all([
      prisma.workspace.findUnique({
        where: { id: auth.workspaceId },
        select: { id: true, name: true, createdAt: true },
      }),
      prisma.workspaceMember.findMany({
        where: { workspaceId: auth.workspaceId },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      }),
      prisma.channelAccount.count({
        where: { workspaceId: auth.workspaceId, status: "CONNECTED" },
      }),
      prisma.guest.count({
        where: { workspaceId: auth.workspaceId, mergedIntoId: null },
      }),
    ]);

    if (!workspace) {
      res.status(404).json({ error: "Workspace not found." });
      return;
    }

    res.json({
      workspace: {
        id: workspace.id,
        name: workspace.name,
        createdAt: workspace.createdAt.toISOString(),
      },
      stats: {
        memberCount: members.length,
        connectedChannelCount: channelCount,
        guestCount,
      },
      members: members.map((m) => ({
        id: m.id,
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
        createdAt: m.createdAt.toISOString(),
        isCurrentUser: m.user.id === auth.userId,
      })),
    });
  }),
);

// PATCH /workspace — rename workspace (OWNER / ADMIN)
workspaceRouter.patch(
  "/workspace",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const auth = req.auth!;
    const name =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";

    if (name.length < 2 || name.length > 80) {
      res
        .status(400)
        .json({ error: "Workspace name must be between 2 and 80 characters." });
      return;
    }

    const updated = await prisma.workspace.update({
      where: { id: auth.workspaceId },
      data: { name },
      select: { id: true, name: true, createdAt: true },
    });

    res.json({
      id: updated.id,
      name: updated.name,
      createdAt: updated.createdAt.toISOString(),
    });
  }),
);

// POST /workspace/members — add existing user or create a new teammate account (OWNER / ADMIN)
workspaceRouter.post(
  "/workspace/members",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const auth = req.auth!;
    const email =
      typeof req.body?.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";
    const role = parseRole(req.body?.role) ?? "AGENT";
    const name =
      typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    if (!EMAIL_REGEX.test(email)) {
      res.status(400).json({ error: "Please provide a valid email address." });
      return;
    }

    if (role === "OWNER" && auth.role !== "OWNER") {
      res
        .status(403)
        .json({ error: "Only workspace owners can assign the OWNER role." });
      return;
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true },
    });

    if (existingUser) {
      const existingMembership = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: auth.workspaceId,
            userId: existingUser.id,
          },
        },
        select: { id: true },
      });

      if (existingMembership) {
        res
          .status(409)
          .json({ error: "This user is already a member of the workspace." });
        return;
      }

      const created = await prisma.workspaceMember.create({
        data: {
          workspaceId: auth.workspaceId,
          userId: existingUser.id,
          role,
        },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      res.status(201).json({
        id: created.id,
        userId: created.user.id,
        name: created.user.name,
        email: created.user.email,
        role: created.role,
        createdAt: created.createdAt.toISOString(),
        isCurrentUser: created.user.id === auth.userId,
        createdNewUser: false,
      });
      return;
    }

    if (name.length < 2) {
      res.status(400).json({
        error:
          "No existing account found for this email. Provide a name (at least 2 characters) and initial password to create one.",
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        error: "Initial password must be at least 8 characters long.",
      });
      return;
    }

    const passwordHash = await hashPassword(password);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email, name, passwordHash },
        select: { id: true, name: true, email: true },
      });

      const membership = await tx.workspaceMember.create({
        data: {
          workspaceId: auth.workspaceId,
          userId: user.id,
          role,
        },
      });

      return { membership, user };
    });

    res.status(201).json({
      id: created.membership.id,
      userId: created.user.id,
      name: created.user.name,
      email: created.user.email,
      role: created.membership.role,
      createdAt: created.membership.createdAt.toISOString(),
      isCurrentUser: false,
      createdNewUser: true,
    });
  }),
);

// PATCH /workspace/members/:memberId — update teammate role (OWNER / ADMIN)
workspaceRouter.patch(
  "/workspace/members/:memberId",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const auth = req.auth!;
    const memberId = String(req.params.memberId ?? "").trim();
    const newRole = parseRole(req.body?.role);

    if (!newRole) {
      res.status(400).json({ error: "Invalid role. Use OWNER, ADMIN, or AGENT." });
      return;
    }

    const target = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId: auth.workspaceId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!target) {
      res.status(404).json({ error: "Team member not found." });
      return;
    }

    if (
      auth.role !== "OWNER" &&
      (target.role === "OWNER" || newRole === "OWNER")
    ) {
      res.status(403).json({
        error: "Only workspace owners can modify or assign the OWNER role.",
      });
      return;
    }

    if (target.role === "OWNER" && newRole !== "OWNER") {
      const ownerCount = await prisma.workspaceMember.count({
        where: { workspaceId: auth.workspaceId, role: "OWNER" },
      });
      if (ownerCount <= 1) {
        res.status(400).json({
          error: "Workspace must have at least one OWNER.",
        });
        return;
      }
    }

    const updated = await prisma.workspaceMember.update({
      where: { id: target.id },
      data: { role: newRole },
    });

    res.json({
      id: updated.id,
      userId: target.user.id,
      name: target.user.name,
      email: target.user.email,
      role: updated.role,
      createdAt: updated.createdAt.toISOString(),
      isCurrentUser: target.user.id === auth.userId,
    });
  }),
);

// DELETE /workspace/members/:memberId — remove member from workspace (OWNER / ADMIN)
workspaceRouter.delete(
  "/workspace/members/:memberId",
  requireAuth,
  requireRole("OWNER", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const auth = req.auth!;
    const memberId = String(req.params.memberId ?? "").trim();

    const target = await prisma.workspaceMember.findFirst({
      where: { id: memberId, workspaceId: auth.workspaceId },
      select: { id: true, userId: true, role: true },
    });

    if (!target) {
      res.status(404).json({ error: "Team member not found." });
      return;
    }

    if (target.userId === auth.userId) {
      res
        .status(400)
        .json({ error: "You cannot remove yourself from the workspace." });
      return;
    }

    if (target.role === "OWNER" && auth.role !== "OWNER") {
      res
        .status(403)
        .json({ error: "Only workspace owners can remove another owner." });
      return;
    }

    if (target.role === "OWNER") {
      const ownerCount = await prisma.workspaceMember.count({
        where: { workspaceId: auth.workspaceId, role: "OWNER" },
      });
      if (ownerCount <= 1) {
        res.status(400).json({
          error: "Workspace must have at least one OWNER.",
        });
        return;
      }
    }

    await prisma.workspaceMember.delete({ where: { id: target.id } });
    res.json({ ok: true });
  }),
);
