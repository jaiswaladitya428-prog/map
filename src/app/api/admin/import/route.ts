import { NextRequest, NextResponse } from "next/server";
import { commitImportedRows, getExistingEntityKeys } from "@/db";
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
  const filename = typeof body.filename === "string" && body.filename.trim() ? body.filename.trim() : "upload.csv";

  if (!csvText.trim()) {
    return NextResponse.json({ error: "CSV content is empty." }, { status: 400 });
  }
  if (csvText.length > 5_000_000) {
    return NextResponse.json({ error: "CSV exceeds 5 MB limit." }, { status: 413 });
  }

  const { areaIds, keys } = getExistingEntityKeys();
  const report = validateImportCsv(csvText, areaIds, keys);

  if (mode === "preview") {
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

  if (report.validRows.length === 0) {
    return NextResponse.json(
      {
        error: "No valid non-duplicate rows to import.",
        totalRows: report.totalRows,
        errorCount: report.errors.length,
        duplicateCount: report.duplicates.length,
        errors: report.errors,
        duplicates: report.duplicates,
      },
      { status: 400 }
    );
  }

  const committed = commitImportedRows(filename, report.validRows, {
    totalRows: report.totalRows,
    flaggedDuplicates: report.duplicates.length,
    errorCount: report.errors.length,
  });

  return NextResponse.json({
    mode: "commit",
    insertedRows: committed.insertedRows,
    totalRows: report.totalRows,
    errorCount: report.errors.length,
    duplicateCount: report.duplicates.length,
    errors: report.errors,
    duplicates: report.duplicates,
  });
}
