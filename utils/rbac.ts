/**
 * Role-based access control (RBAC) helper.
 * Usage inside an API route:
 *   const auth = await requireRole(request, ROLES.WRITE);
 *   if (auth.error) return auth.error;
 *   const session = auth.session;
 */
import { NextRequest, NextResponse } from "next/server";
import { User } from "@prisma/client";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";

export type Role = "admin" | "manager" | "staff" | "supplier";

export const ROLES = {
  ADMIN_ONLY: ["admin"],
  WRITE: ["admin", "manager"],
  READ: ["admin", "manager", "staff"],
  READ_OR_SUPPLIER: ["admin", "manager", "staff", "supplier"],
} as const satisfies Record<string, readonly Role[]>;

type AuthResult =
  | { session: User; error: null }
  | { session: null; error: NextResponse };

export async function requireRole(
  request: NextRequest,
  allowedRoles: readonly Role[],
): Promise<AuthResult> {
  const session = await getSessionFromRequest(request);

  if (!session) {
    return {
      session: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const role = (session.role ?? "user") as Role;

  if (!allowedRoles.includes(role)) {
    logger.warn("RBAC: access denied", {
      userId: session.id,
      role,
      method: request.method,
      path: request.nextUrl.pathname,
    });
    return {
      session: null,
      error: NextResponse.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 },
      ),
    };
  }

  return { session, error: null };
}