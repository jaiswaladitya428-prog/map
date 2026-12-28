import type { EntityKind, OccupancyStatus, VerificationStatus } from "./types.ts";

export const VALID_ENTITY_KINDS: EntityKind[] = [
  "vacant_plot",
  "workshop",
  "factory",
  "warehouse",
  "facility",
];

export const VALID_OCCUPANCY: OccupancyStatus[] = [
  "vacant",
  "occupied",
  "facility",
  "unknown",
];

export const VALID_VERIFICATION: VerificationStatus[] = [
  "Official source",
  "Other published source",
  "Verified by platform",
  "Derived",
  "Estimated",
  "Unverified",
];

export const CSV_IMPORT_HEADERS = [
  "industrial_area_id",
  "name",
  "entity_kind",
  "occupancy_status",
  "zone_label",
  "plot_number",
  "sector_trade",
  "products_summary",
  "area_sqm",
  "lat",
  "lng",
  "contact_name",
  "contact_phone",
  "contact_email",
  "website_url",
  "address_line",
  "source_organization",
  "source_title",
  "source_url",
  "observation_date",
  "verification_status",
] as const;

export interface ParsedImportRow {
  rowNumber: number;
  industrial_area_id: string;
  name: string;
  entity_kind: EntityKind;
  occupancy_status: OccupancyStatus;
  zone_label: string;
  plot_number: string | null;
  sector_trade: string;
  products_summary: string | null;
  area_sqm: number | null;
  lat: number | null;
  lng: number | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  website_url: string | null;
  address_line: string | null;
  source_organization: string;
  source_title: string;
  source_url: string;
  observation_date: string | null;
  verification_status: VerificationStatus;
}

export interface RowIssue {
  rowNumber: number;
  name: string;
  reason: string;
}

export interface ExistingKey {
  industrial_area_id: string;
  name: string;
  plot_number: string | null;
}

export function parseCsvMatrix(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const cleaned = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\r") {
      // Handle CRLF cleanly on the paired \n, or standalone CR.
      if (next !== "\n") {
        row.push(field.trim());
        if (row.some((cell) => cell !== "")) rows.push(row);
        row = [];
        field = "";
      }
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);

  return rows;
}

function emptyToNull(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function parseOptionalNumber(value: string | undefined): { value: number | null; valid: boolean } {
  const raw = emptyToNull(value);
  if (raw === null) return { value: null, valid: true };
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return { value: null, valid: false };
  return { value: parsed, valid: true };
}

function normKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function validateImportCsv(
  csvText: string,
  validAreaIds: Set<string>,
  existingEntities: ExistingKey[]
): {
  validRows: ParsedImportRow[];
  errors: RowIssue[];
  duplicates: RowIssue[];
  totalRows: number;
} {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, name: "(file)", reason: "CSV must include a header row and at least one data row." }],
      duplicates: [],
      totalRows: 0,
    };
  }

  const headers = matrix[0].map((h) => h.trim().toLowerCase());
  const requiredHeaders = ["industrial_area_id", "name", "entity_kind", "occupancy_status", "source_url", "verification_status"];
  const missingHeaders = requiredHeaders.filter((h) => !headers.includes(h));
  if (missingHeaders.length > 0) {
    return {
      validRows: [],
      errors: [{ rowNumber: 1, name: "(header)", reason: `Missing required columns: ${missingHeaders.join(", ")}` }],
      duplicates: [],
      totalRows: 0,
    };
  }

  const seenNames = new Set(existingEntities.map((e) => `${e.industrial_area_id}::name::${normKey(e.name)}`));
  const seenPlots = new Set(
    existingEntities
      .filter((e) => e.plot_number)
      .map((e) => `${e.industrial_area_id}::plot::${normKey(e.plot_number as string)}`)
  );

  const validRows: ParsedImportRow[] = [];
  const errors: RowIssue[] = [];
  const duplicates: RowIssue[] = [];

  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i];
    const rowNumber = i + 1;
    const record: Record<string, string> = {};
    headers.forEach((h, idx) => {
      record[h] = rawRow[idx] ?? "";
    });

    const name = (record.name ?? "").trim();
    const areaId = (record.industrial_area_id ?? "").trim();
    const entityKind = (record.entity_kind ?? "").trim() as EntityKind;
    const occupancy = (record.occupancy_status ?? "").trim() as OccupancyStatus;
    const sourceUrl = (record.source_url ?? "").trim();
    const verification = (record.verification_status ?? "").trim() as VerificationStatus;

    const rowErrors: string[] = [];
    if (!areaId) rowErrors.push("Missing industrial_area_id");
    else if (!validAreaIds.has(areaId)) rowErrors.push(`Unknown industrial_area_id '${areaId}'`);

    if (!name) rowErrors.push("Missing name");
    if (!VALID_ENTITY_KINDS.includes(entityKind)) rowErrors.push(`Invalid entity_kind '${entityKind}'`);
    if (!VALID_OCCUPANCY.includes(occupancy)) rowErrors.push(`Invalid occupancy_status '${occupancy}'`);
    if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) rowErrors.push("source_url must start with http:// or https://");
    if (!VALID_VERIFICATION.includes(verification)) rowErrors.push(`Invalid verification_status '${verification}'`);

    const areaSqm = parseOptionalNumber(record.area_sqm);
    if (!areaSqm.valid || (areaSqm.value !== null && areaSqm.value < 0)) {
      rowErrors.push("area_sqm must be a non-negative number or blank");
    }

    const lat = parseOptionalNumber(record.lat);
    const lng = parseOptionalNumber(record.lng);
    if (!lat.valid || (lat.value !== null && (lat.value < -90 || lat.value > 90))) {
      rowErrors.push("lat must be between -90 and 90 or blank");
    }
    if (!lng.valid || (lng.value !== null && (lng.value < -180 || lng.value > 180))) {
      rowErrors.push("lng must be between -180 and 180 or blank");
    }

    if (rowErrors.length > 0) {
      errors.push({ rowNumber, name: name || "(unnamed)", reason: rowErrors.join("; ") });
      continue;
    }

    const plotNumber = emptyToNull(record.plot_number);
    const nameKey = `${areaId}::name::${normKey(name)}`;
    const plotKey = plotNumber ? `${areaId}::plot::${normKey(plotNumber)}` : null;

    if (seenNames.has(nameKey)) {
      duplicates.push({ rowNumber, name, reason: `Matches existing record name in ${areaId}` });
      continue;
    }
    if (plotKey && seenPlots.has(plotKey)) {
      duplicates.push({ rowNumber, name, reason: `Matches existing plot number '${plotNumber}' in ${areaId}` });
      continue;
    }

    seenNames.add(nameKey);
    if (plotKey) seenPlots.add(plotKey);

    validRows.push({
      rowNumber,
      industrial_area_id: areaId,
      name,
      entity_kind: entityKind,
      occupancy_status: occupancy,
      zone_label: emptyToNull(record.zone_label) ?? "Sector 28",
      plot_number: plotNumber,
      sector_trade: emptyToNull(record.sector_trade) ?? "General Industrial",
      products_summary: emptyToNull(record.products_summary),
      area_sqm: areaSqm.value,
      lat: lat.value,
      lng: lng.value,
      contact_name: emptyToNull(record.contact_name),
      contact_phone: emptyToNull(record.contact_phone),
      contact_email: emptyToNull(record.contact_email),
      website_url: emptyToNull(record.website_url),
      address_line: emptyToNull(record.address_line),
      source_organization: emptyToNull(record.source_organization) ?? "Admin CSV Import",
      source_title: emptyToNull(record.source_title) ?? "Imported dataset record",
      source_url: sourceUrl,
      observation_date: emptyToNull(record.observation_date),
      verification_status: verification,
    });
  }

  return {
    validRows,
    errors,
    duplicates,
    totalRows: matrix.length - 1,
  };
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCsv(headers: readonly string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\r\n");
}
