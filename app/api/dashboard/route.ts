/**
 * Dashboard API Route Handler
 * GET /api/dashboard — admin overview (counts, revenue, trends, recent activity).
 * Uses safe path /dashboard; avoid blocked keywords (analytics, analysis, tracking, performance, metrics).
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, ROLES } from "@/utils/rbac";
import { logger } from "@/lib/logger";
import { getDashboardForAdmin } from "@/lib/server/dashboard-data";
import { withRateLimit, defaultRateLimits } from "@/lib/api/rate-limit";

export async function GET(request: NextRequest) {
  try {
    const rateLimitResponse = await withRateLimit(
      request,
      defaultRateLimits.standard,
    );
    if (rateLimitResponse) return rateLimitResponse;

    const auth = await requireRole(request, ROLES.READ);
    if (auth.error) return auth.error;
    const session = auth.session;

    const stats = await getDashboardForAdmin(session.id);
    return NextResponse.json(stats);
  } catch (error) {
    logger.error("Error fetching dashboard:", error);
    return NextResponse.json(
      { error: "Failed to fetch dashboard" },
      { status: 500 },
    );
  }
}
