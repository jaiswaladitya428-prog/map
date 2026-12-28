import { NextRequest, NextResponse } from "next/server";
import { getAreaDetail } from "@/db";
import { serializeCsv } from "@/lib/csv";
import { ENTITY_KIND_LABELS, normalizeRole } from "@/lib/roles";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const areaId = searchParams.get("areaId");
  if (!areaId) {
    return NextResponse.json({ error: "areaId query parameter is required" }, { status: 400 });
  }

  const role = normalizeRole(searchParams.get("role"));
  const sector = searchParams.get("sector") ?? undefined;
  const occupancyParam = searchParams.get("status");
  const occupancy =
    occupancyParam === "vacant" || occupancyParam === "occupied" ? occupancyParam : "all";
  const query = searchParams.get("q") ?? undefined;

  const detail = getAreaDetail(areaId, { role, sector, occupancy, query });
  if (!detail) {
    return NextResponse.json({ error: "Industrial area not found" }, { status: 404 });
  }

  const headers = [
    "industrial_area",
    "record_id",
    "name",
    "type",
    "occupancy_status",
    "zone_label",
    "plot_number",
    "sector_trade",
    "area_sqm",
    "products_summary",
    "contact_or_authority_route",
    "contact_phone",
    "contact_email",
    "website_url",
    "source_organization",
    "source_url",
    "observation_date",
    "last_checked_at",
    "verification_status",
  ];

  const rows = detail.entities.map((ent) => {
    const isVacant = ent.occupancy_status === "vacant";
    return [
      detail.area.name,
      ent.id,
      ent.name,
      ENTITY_KIND_LABELS[ent.entity_kind],
      ent.occupancy_status,
      ent.zone_label,
      ent.plot_number,
      ent.sector_trade,
      ent.area_sqm,
      ent.products_summary,
      isVacant ? `${detail.area.authority.short_name} (${detail.area.authority.address})` : ent.contact_name,
      isVacant ? detail.area.authority.phone : ent.contact_phone,
      isVacant ? detail.area.authority.email : ent.contact_email,
      isVacant ? detail.area.authority.website_url : ent.website_url,
      ent.source.organization,
      ent.source.url,
      ent.observation_date,
      ent.last_checked_at,
      ent.verification_status,
    ];
  });

  const csv = serializeCsv(headers, rows);
  const safeSlug = areaId.replace(/[^a-z0-9-_]/gi, "-");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug}-${role}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
