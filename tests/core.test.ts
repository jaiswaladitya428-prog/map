import { test } from "node:test";
import assert from "node:assert/strict";
import { filterEntities } from "../src/lib/roles.ts";
import { parseCsvMatrix, serializeCsv, validateImportCsv } from "../src/lib/csv.ts";
import type { EntityRecord } from "../src/lib/types.ts";

function makeEntity(overrides: Partial<EntityRecord>): EntityRecord {
  return {
    id: "e-1",
    industrial_area_id: "gida-sector-28",
    name: "Default Unit",
    entity_kind: "factory",
    occupancy_status: "occupied",
    zone_label: "Sector 28",
    plot_number: null,
    sector_trade: "General Industrial",
    products_summary: "General summary",
    area_sqm: 1200,
    lat: 26.743,
    lng: 83.225,
    contact_name: null,
    contact_phone: null,
    contact_email: null,
    website_url: null,
    address_line: null,
    observation_date: "2026-12-28",
    last_checked_at: "2026-12-28",
    verification_status: "Unverified",
    source: {
      id: "src-1",
      organization: "Test Source",
      title: "Test Record",
      url: "https://gidagkp.in",
      publication_date: null,
      retrieved_at: "2026-12-28",
      source_type: "Unverified",
    },
    ...overrides,
  };
}

test("role filtering routes manufacturer/logistics/buyer cleanly", () => {
  const data: EntityRecord[] = [
    makeEntity({ id: "v1", name: "Plot P-14", entity_kind: "vacant_plot", occupancy_status: "vacant", sector_trade: "Land Allocation" }),
    makeEntity({ id: "w1", name: "Die Workshop", entity_kind: "workshop", sector_trade: "Machinery & Tooling" }),
    makeEntity({ id: "f1", name: "Plastic Factory", entity_kind: "factory", sector_trade: "Plastic Goods & Packaging", products_summary: "Packaging films" }),
    makeEntity({ id: "l1", name: "Resin Warehouse", entity_kind: "warehouse", sector_trade: "Warehousing & Logistics" }),
    makeEntity({ id: "c1", name: "CIPET", entity_kind: "facility", occupancy_status: "facility", sector_trade: "Testing & Training" }),
  ];

  const mfg = filterEntities(data, { role: "manufacturer" });
  assert.deepEqual(mfg.map((e) => e.id), ["v1", "c1"]);

  const logistics = filterEntities(data, { role: "logistics" });
  assert.deepEqual(logistics.map((e) => e.id), ["l1", "c1"]);

  const buyerMachinery = filterEntities(data, { role: "buyer", sector: "Machinery & Tooling" });
  assert.deepEqual(buyerMachinery.map((e) => e.id), ["w1"]);

  const plasticKeyword = filterEntities(data, { role: "all", query: "plastic" });
  assert.deepEqual(plasticKeyword.map((e) => e.id), ["f1"]);
});

test("CSV parser handles quoted commas and preserves missing numbers as null", () => {
  const csv = [
    "industrial_area_id,name,entity_kind,occupancy_status,plot_number,area_sqm,source_url,verification_status,products_summary",
    'gida-sector-28,"Apex Plastic, Pvt. Ltd.",factory,occupied,A-10,,https://gidagkp.in,Official source,"Pipes, tanks & fittings"',
    'gida-sector-28,Apex Plastic Pvt Ltd,factory,occupied,A-10,900,https://gidagkp.in,Official source,Duplicate plot test',
    'gida-sector-28,Missing Source Unit,workshop,occupied,W-99,abc,invalid-url,Unverified,Bad row',
  ].join("\r\n");

  const matrix = parseCsvMatrix(csv);
  assert.equal(matrix.length, 4);
  assert.equal(matrix[1][1], "Apex Plastic, Pvt. Ltd.");
  assert.equal(matrix[1][8], "Pipes, tanks & fittings");

  const report = validateImportCsv(csv, new Set(["gida-sector-28"]), []);
  assert.equal(report.totalRows, 3);
  assert.equal(report.validRows.length, 1);
  assert.equal(report.validRows[0].area_sqm, null); // missing stays null, never 0
  assert.equal(report.duplicates.length, 1);
  assert.equal(report.errors.length, 1);
});

test("CSV serializer escapes quotes, commas, and nulls safely", () => {
  const out = serializeCsv(["name", "notes", "area_sqm"], [['Plot "A", North', "line1\nline2", null]]);
  assert.equal(out, 'name,notes,area_sqm\r\n"Plot ""A"", North","line1\nline2",');
});
