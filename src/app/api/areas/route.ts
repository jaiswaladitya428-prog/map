import { NextRequest, NextResponse } from "next/server";
import { listIndustrialAreas } from "@/db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? undefined;
  const state = searchParams.get("state") ?? undefined;
  const district = searchParams.get("district") ?? undefined;

  const areas = listIndustrialAreas(query, state, district);
  return NextResponse.json({
    areas,
    disclaimer:
      "Absence from this directory does not mean an industrial area or unit does not exist. Currently indexed: Gorakhpur GIDA Sectors 7, 13, 15, 22, 23, 26 (Bheeti Rawat), 27, 28 (Plastic Park), and Dhuriyapar.",
  });
}
