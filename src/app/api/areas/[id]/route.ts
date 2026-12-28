import { NextRequest, NextResponse } from "next/server";
import { getAreaDetail } from "@/db";
import { normalizeRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { searchParams } = new URL(request.url);

  const role = normalizeRole(searchParams.get("role"));
  const sector = searchParams.get("sector") ?? undefined;
  const occupancyParam = searchParams.get("status");
  const occupancy =
    occupancyParam === "vacant" || occupancyParam === "occupied" ? occupancyParam : "all";
  const query = searchParams.get("q") ?? undefined;

  const detail = getAreaDetail(id, { role, sector, occupancy, query });
  if (!detail) {
    return NextResponse.json({ error: "Industrial area not found" }, { status: 404 });
  }

  return NextResponse.json(detail);
}
