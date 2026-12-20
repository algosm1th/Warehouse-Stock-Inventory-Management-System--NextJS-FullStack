/**
 * Warehouse Detail API Route Handler
 * GET /api/warehouses/:id
 */

import { NextRequest, NextResponse } from "next/server";
import { requireRole, ROLES } from "@/utils/rbac";
import { logger } from "@/lib/logger";
import { getWarehouseDetailForPage } from "@/lib/server/warehouse-detail-data";

/**
 * GET /api/warehouses/:id
 * Get warehouse by ID (must belong to user)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireRole(request, ROLES.READ);
    if (auth.error) return auth.error;
    const session = auth.session;

    const { id } = await params;
    const warehouse = await getWarehouseDetailForPage(
      { id: session.id, role: session.role },
      id,
    );

    if (!warehouse) {
      return NextResponse.json(
        { error: "Warehouse not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(warehouse);
  } catch (error) {
    logger.error("Error fetching warehouse:", error);
    return NextResponse.json(
      { error: "Failed to fetch warehouse" },
      { status: 500 },
    );
  }
}
