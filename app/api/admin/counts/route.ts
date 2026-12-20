/**
 * GET /api/admin/counts — lightweight counts for admin sidebar badges.
 * Returns { clientOrders, clientInvoices, supportTickets, productReviews }.
 * Admin only (RBAC).
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, ROLES } from "@/utils/rbac";
import { getAdminCounts } from "@/lib/server/admin-counts";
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

    const counts = await getAdminCounts(session.id);
    return NextResponse.json(counts);
  } catch (error) {
    logger.error("Error fetching admin counts:", error);
    return NextResponse.json(
      { error: "Failed to fetch counts" },
      { status: 500 },
    );
  }
}