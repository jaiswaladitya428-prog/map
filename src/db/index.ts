import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import type {
  AreaDetailResponse,
  EntityKind,
  EntityRecord,
  IndustrialAreaDetail,
  IndustrialAreaSummary,
  OccupancyStatus,
  UserRole,
  VerificationStatus,
} from "@/lib/types";
import { filterEntities } from "@/lib/roles";
import type { ExistingKey, ParsedImportRow } from "@/lib/csv";
import { initializeSchema } from "./schema";
import { seedGidaDatabase } from "./seed-gida";

let cachedDb: Database.Database | null = null;

export function getDb(): Database.Database {
  if (cachedDb) return cachedDb;
  const dbPath = process.env.DATABASE_PATH
    ? path.resolve(process.cwd(), process.env.DATABASE_PATH)
    : path.resolve(process.cwd(), "data", "gida-mvp.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  initializeSchema(db);
  seedGidaDatabase(db);
  cachedDb = db;
  return db;
}

export function listIndustrialAreas(query?: string, state?: string, district?: string): IndustrialAreaSummary[] {
  const db = getDb();
  const q = (query ?? "").trim().toLowerCase();
  const st = (state ?? "").trim().toLowerCase();
  const dist = (district ?? "").trim().toLowerCase();

  const rows = db
    .prepare(`
      SELECT
        ia.id, ia.name, ia.aliases, ia.area_type, ia.state, ia.district,
        ia.sub_location, ia.total_area_acres, ia.verification_status, ia.coverage_status,
        COUNT(e.id) AS entity_count,
        SUM(CASE WHEN e.occupancy_status = 'vacant' THEN 1 ELSE 0 END) AS vacant_count,
        SUM(CASE WHEN e.occupancy_status = 'occupied' THEN 1 ELSE 0 END) AS occupied_count
      FROM industrial_areas ia
      LEFT JOIN entities e ON e.industrial_area_id = ia.id
      GROUP BY ia.id
      ORDER BY
        CASE WHEN ia.coverage_status = 'pilot_active' THEN 0 ELSE 1 END,
        ia.name ASC
    `)
    .all() as IndustrialAreaSummary[];

  return rows.filter((row) => {
    if (st && row.state.toLowerCase() !== st) return false;
    if (dist && row.district.toLowerCase() !== dist) return false;
    if (!q) return true;
    const haystack = [row.name, row.aliases, row.area_type, row.state, row.district, row.sub_location]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

interface RawAreaRow {
  id: string;
  name: string;
  aliases: string;
  area_type: string;
  state: string;
  district: string;
  sub_location: string;
  lat: number;
  lng: number;
  boundary_geojson: string | null;
  total_area_acres: number | null;
  description: string;
  infrastructure_json: string;
  verification_status: VerificationStatus;
  coverage_status: "pilot_active" | "coverage_pending";
  auth_id: string;
  auth_name: string;
  auth_short_name: string;
  auth_address: string;
  auth_email: string | null;
  auth_phone: string | null;
  auth_website_url: string;
  auth_portal_url: string | null;
  src_id: string;
  src_org: string;
  src_title: string;
  src_url: string;
  src_pub_date: string | null;
  src_retrieved_at: string;
  src_type: VerificationStatus;
}

interface RawEntityRow {
  id: string;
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
  observation_date: string | null;
  last_checked_at: string;
  verification_status: VerificationStatus;
  src_id: string;
  src_org: string;
  src_title: string;
  src_url: string;
  src_pub_date: string | null;
  src_retrieved_at: string;
  src_type: VerificationStatus;
}

function mapEntityRow(row: RawEntityRow): EntityRecord {
  return {
    id: row.id,
    industrial_area_id: row.industrial_area_id,
    name: row.name,
    entity_kind: row.entity_kind,
    occupancy_status: row.occupancy_status,
    zone_label: row.zone_label,
    plot_number: row.plot_number,
    sector_trade: row.sector_trade,
    products_summary: row.products_summary,
    area_sqm: row.area_sqm,
    lat: row.lat,
    lng: row.lng,
    contact_name: row.contact_name,
    contact_phone: row.contact_phone,
    contact_email: row.contact_email,
    website_url: row.website_url,
    address_line: row.address_line,
    observation_date: row.observation_date,
    last_checked_at: row.last_checked_at,
    verification_status: row.verification_status,
    source: {
      id: row.src_id,
      organization: row.src_org,
      title: row.src_title,
      url: row.src_url,
      publication_date: row.src_pub_date,
      retrieved_at: row.src_retrieved_at,
      source_type: row.src_type,
    },
  };
}

export function getAreaDetail(
  areaId: string,
  filters: {
    role?: UserRole;
    sector?: string;
    occupancy?: "all" | "vacant" | "occupied";
    query?: string;
  } = {}
): AreaDetailResponse | null {
  const db = getDb();

  const areaRow = db
    .prepare(`
      SELECT
        ia.*,
        a.id AS auth_id, a.name AS auth_name, a.short_name AS auth_short_name,
        a.address AS auth_address, a.email AS auth_email, a.phone AS auth_phone,
        a.website_url AS auth_website_url, a.portal_url AS auth_portal_url,
        s.id AS src_id, s.organization AS src_org, s.title AS src_title,
        s.url AS src_url, s.publication_date AS src_pub_date,
        s.retrieved_at AS src_retrieved_at, s.source_type AS src_type
      FROM industrial_areas ia
      JOIN authorities a ON a.id = ia.authority_id
      JOIN sources s ON s.id = ia.source_id
      WHERE ia.id = ?
    `)
    .get(areaId) as RawAreaRow | undefined;

  if (!areaRow) return null;

  const entityRows = db
    .prepare(`
      SELECT
        e.*,
        s.id AS src_id, s.organization AS src_org, s.title AS src_title,
        s.url AS src_url, s.publication_date AS src_pub_date,
        s.retrieved_at AS src_retrieved_at, s.source_type AS src_type
      FROM entities e
      JOIN sources s ON s.id = e.source_id
      WHERE e.industrial_area_id = ?
      ORDER BY
        CASE e.occupancy_status
          WHEN 'vacant' THEN 0
          WHEN 'occupied' THEN 1
          WHEN 'facility' THEN 2
          ELSE 3
        END,
        CASE e.verification_status
          WHEN 'Official source' THEN 0
          WHEN 'Other published source' THEN 1
          WHEN 'Verified by platform' THEN 2
          ELSE 3
        END,
        e.name ASC
    `)
    .all(areaId) as RawEntityRow[];

  const allEntities = entityRows.map(mapEntityRow);
  const filtered = filterEntities(allEntities, filters);

  const sectors = Array.from(new Set(allEntities.map((e) => e.sector_trade))).sort();
  const zones = Array.from(new Set(allEntities.map((e) => e.zone_label))).sort();

  let infrastructure: string[] = [];
  try {
    infrastructure = JSON.parse(areaRow.infrastructure_json) as string[];
  } catch {
    infrastructure = [];
  }

  const area: IndustrialAreaDetail = {
    id: areaRow.id,
    name: areaRow.name,
    aliases: areaRow.aliases,
    area_type: areaRow.area_type,
    state: areaRow.state,
    district: areaRow.district,
    sub_location: areaRow.sub_location,
    lat: areaRow.lat,
    lng: areaRow.lng,
    boundary_geojson: areaRow.boundary_geojson,
    total_area_acres: areaRow.total_area_acres,
    description: areaRow.description,
    infrastructure,
    verification_status: areaRow.verification_status,
    coverage_status: areaRow.coverage_status,
    entity_count: allEntities.length,
    vacant_count: allEntities.filter((e) => e.occupancy_status === "vacant").length,
    occupied_count: allEntities.filter((e) => e.occupancy_status === "occupied").length,
    authority: {
      id: areaRow.auth_id,
      name: areaRow.auth_name,
      short_name: areaRow.auth_short_name,
      address: areaRow.auth_address,
      email: areaRow.auth_email,
      phone: areaRow.auth_phone,
      website_url: areaRow.auth_website_url,
      portal_url: areaRow.auth_portal_url,
    },
    source: {
      id: areaRow.src_id,
      organization: areaRow.src_org,
      title: areaRow.src_title,
      url: areaRow.src_url,
      publication_date: areaRow.src_pub_date,
      retrieved_at: areaRow.src_retrieved_at,
      source_type: areaRow.src_type,
    },
  };

  return {
    area,
    entities: filtered,
    facets: { sectors, zones },
    counts: {
      total: allEntities.length,
      vacant: allEntities.filter((e) => e.entity_kind === "vacant_plot").length,
      workshops: allEntities.filter((e) => e.entity_kind === "workshop").length,
      factories: allEntities.filter((e) => e.entity_kind === "factory").length,
      warehouses: allEntities.filter((e) => e.entity_kind === "warehouse").length,
      facilities: allEntities.filter((e) => e.entity_kind === "facility").length,
    },
  };
}

export function getExistingEntityKeys(): { areaIds: Set<string>; keys: ExistingKey[] } {
  const db = getDb();
  const areaRows = db.prepare("SELECT id FROM industrial_areas").all() as Array<{ id: string }>;
  const entityRows = db
    .prepare("SELECT industrial_area_id, name, plot_number FROM entities")
    .all() as ExistingKey[];
  return {
    areaIds: new Set(areaRows.map((r) => r.id)),
    keys: entityRows,
  };
}

export function commitImportedRows(
  filename: string,
  rows: ParsedImportRow[],
  meta: { totalRows: number; flaggedDuplicates: number; errorCount: number }
): { insertedRows: number } {
  const db = getDb();
  const now = new Date().toISOString().slice(0, 10);

  const insertSource = db.prepare(`
    INSERT INTO sources (id, organization, title, url, publication_date, retrieved_at, source_type)
    VALUES (@id, @organization, @title, @url, @publication_date, @retrieved_at, @source_type)
  `);

  const insertEntity = db.prepare(`
    INSERT INTO entities (
      id, industrial_area_id, name, entity_kind, occupancy_status, zone_label,
      plot_number, sector_trade, products_summary, area_sqm, lat, lng,
      contact_name, contact_phone, contact_email, website_url, address_line,
      source_id, observation_date, last_checked_at, verification_status
    ) VALUES (
      @id, @industrial_area_id, @name, @entity_kind, @occupancy_status, @zone_label,
      @plot_number, @sector_trade, @products_summary, @area_sqm, @lat, @lng,
      @contact_name, @contact_phone, @contact_email, @website_url, @address_line,
      @source_id, @observation_date, @last_checked_at, @verification_status
    )
  `);

  const updateAreaCoverage = db.prepare(
    "UPDATE industrial_areas SET coverage_status = 'pilot_active' WHERE id = ?"
  );

  const insertLog = db.prepare(`
    INSERT INTO import_logs (filename, total_rows, inserted_rows, flagged_duplicates, error_count, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const tx = db.transaction(() => {
    const stamp = Date.now();
    rows.forEach((row, idx) => {
      const sourceId = `src-imp-${stamp}-${idx}`;
      const entityId = `ent-imp-${stamp}-${idx}`;
      insertSource.run({
        id: sourceId,
        organization: row.source_organization,
        title: row.source_title,
        url: row.source_url,
        publication_date: row.observation_date,
        retrieved_at: now,
        source_type: row.verification_status,
      });
      insertEntity.run({
        id: entityId,
        industrial_area_id: row.industrial_area_id,
        name: row.name,
        entity_kind: row.entity_kind,
        occupancy_status: row.occupancy_status,
        zone_label: row.zone_label,
        plot_number: row.plot_number,
        sector_trade: row.sector_trade,
        products_summary: row.products_summary,
        area_sqm: row.area_sqm,
        lat: row.lat,
        lng: row.lng,
        contact_name: row.contact_name,
        contact_phone: row.contact_phone,
        contact_email: row.contact_email,
        website_url: row.website_url,
        address_line: row.address_line,
        source_id: sourceId,
        observation_date: row.observation_date,
        last_checked_at: now,
        verification_status: row.verification_status,
      });
      updateAreaCoverage.run(row.industrial_area_id);
    });

    insertLog.run(
      filename,
      meta.totalRows,
      rows.length,
      meta.flaggedDuplicates,
      meta.errorCount,
      new Date().toISOString()
    );
  });

  tx();
  return { insertedRows: rows.length };
}
