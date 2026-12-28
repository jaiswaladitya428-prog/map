import { NextRequest, NextResponse } from "next/server";
import { getExistingEntityKeys } from "@/db";
import { validateImportCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

function isAuthorized(request: NextRequest): boolean {
  const configured = process.env.ADMIN_PASSCODE || "gida-admin-dev";
  const provided = request.headers.get("x-admin-passcode") ?? "";
  return provided.length > 0 && provided === configured;
}

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Invalid admin passcode." },
      { status: 401 }
    );
  }

  let body: { csvText?: string; mode?: "preview" | "commit"; filename?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }

  const csvText = typeof body.csvText === "string" ? body.csvText : "";
  const mode = body.mode === "commit" ? "commit" : "preview";

  if (!csvText.trim()) {
    return NextResponse.json({ error: "CSV content is empty." }, { status: 400 });
  }
  if (csvText.length > 5_000_000) {
    return NextResponse.json({ error: "CSV exceeds 5 MB limit." }, { status: 413 });
  }

  const { areaIds, keys } = getExistingEntityKeys();
  const report = validateImportCsv(csvText, areaIds, keys);

  if (mode === "commit") {
    return NextResponse.json(
      {
        error:
          "Read-only deployment: CSV validation & duplicate preview are enabled, while saving new rows requires updating src/db/gida-data.json in git or connecting a hosted database (e.g., Supabase, Neon, or Turso).",
        totalRows: report.totalRows,
        validCount: report.validRows.length,
        errorCount: report.errors.length,
        duplicateCount: report.duplicates.length,
        errors: report.errors,
        duplicates: report.duplicates,
      },
      { status: 403 }
    );
  }

  return NextResponse.json({
    mode: "preview",
    totalRows: report.totalRows,
    validCount: report.validRows.length,
    errorCount: report.errors.length,
    duplicateCount: report.duplicates.length,
    previewRows: report.validRows.slice(0, 25),
    errors: report.errors,
    duplicates: report.duplicates,
  });
}
