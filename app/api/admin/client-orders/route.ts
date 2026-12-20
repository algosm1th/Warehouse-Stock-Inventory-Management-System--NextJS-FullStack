/**
 * Admin Client Orders API
 * GET /api/admin/client-orders — orders that contain products owned by the current user (product owner)
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, ROLES } from "@/utils/rbac";
import { getClientOrdersForProductOwner } from "@/lib/server/orders-data";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";
import { logger } from "@/lib/logger";

export async function GET(request: NextRequest) {
  try {
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const auth = await requireRole(request, ROLES.ADMIN_ONLY);
    if (auth.error) return auth.error;
    const session = auth.session;

    // Admin only: client orders (orders containing the admin's own products)

    const orders = await getClientOrdersForProductOwner(session.id);
    return NextResponse.json(orders);
  } catch (error) {
    logger.error("Error fetching admin client orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch client orders" },
      { status: 500 },
    );
  }
}
