import gidaData from "./gida-data.json";
import type {
  AreaDetailResponse,
  AuthorityRecord,
  EntityKind,
  EntityRecord,
  IndustrialAreaDetail,
  IndustrialAreaSummary,
  OccupancyStatus,
  SourceRecord,
  UserRole,
  VerificationStatus,
} from "@/lib/types";
import { filterEntities } from "@/lib/roles";
import type { ExistingKey } from "@/lib/csv";

interface RawArea {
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
  authority_id: string;
  description: string;
  infrastructure_json: string;
  source_id: string;
  verification_status: string;
  coverage_status: string;
}

interface RawEntity {
  id: string;
  industrial_area_id: string;
  name: string;
  entity_kind: string;
  occupancy_status: string;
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
  source_id: string;
  observation_date: string | null;
  last_checked_at: string;
  verification_status: string;
}

const sourcesById = new Map<string, SourceRecord>(
  gidaData.sources.map((s) => [
    s.id,
    {
      ...s,
      source_type: s.source_type as VerificationStatus,
    },
  ])
);

const authoritiesById = new Map<string, AuthorityRecord>(
  gidaData.authorities.map((a) => [a.id, a])
);

const areas = gidaData.industrial_areas as RawArea[];
const entities = gidaData.entities as RawEntity[];

const OCCUPANCY_ORDER: Record<string, number> = {
  vacant: 0,
  occupied: 1,
  facility: 2,
  unknown: 3,
};

const VERIFICATION_ORDER: Record<string, number> = {
  "Official source": 0,
  "Other published source": 1,
  "Verified by platform": 2,
};

function mapEntity(row: RawEntity): EntityRecord {
  const source = sourcesById.get(row.source_id);
  if (!source) {
    throw new Error(`Missing source '${row.source_id}' for entity '${row.id}'`);
  }
  return {
    id: row.id,
    industrial_area_id: row.industrial_area_id,
    name: row.name,
    entity_kind: row.entity_kind as EntityKind,
    occupancy_status: row.occupancy_status as OccupancyStatus,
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
    verification_status: row.verification_status as VerificationStatus,
    source,
  };
}

export function listIndustrialAreas(
  query?: string,
  state?: string,
  district?: string
): IndustrialAreaSummary[] {
  const q = (query ?? "").trim().toLowerCase();
  const st = (state ?? "").trim().toLowerCase();
  const dist = (district ?? "").trim().toLowerCase();

  return areas
    .map((ia): IndustrialAreaSummary => {
      const areaEntities = entities.filter((e) => e.industrial_area_id === ia.id);
      return {
        id: ia.id,
        name: ia.name,
        aliases: ia.aliases,
        area_type: ia.area_type,
        state: ia.state,
        district: ia.district,
        sub_location: ia.sub_location,
        total_area_acres: ia.total_area_acres,
        verification_status: ia.verification_status as VerificationStatus,
        coverage_status: ia.coverage_status as "pilot_active" | "coverage_pending",
        entity_count: areaEntities.length,
        vacant_count: areaEntities.filter((e) => e.occupancy_status === "vacant").length,
        occupied_count: areaEntities.filter((e) => e.occupancy_status === "occupied").length,
      };
    })
    .filter((row) => {
      if (st && row.state.toLowerCase() !== st) return false;
      if (dist && row.district.toLowerCase() !== dist) return false;
      if (!q) return true;
      const haystack = [row.name, row.aliases, row.area_type, row.state, row.district, row.sub_location]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    })
    .sort((a, b) => {
      const activeDiff = (a.coverage_status === "pilot_active" ? 0 : 1) - (b.coverage_status === "pilot_active" ? 0 : 1);
      return activeDiff !== 0 ? activeDiff : a.name.localeCompare(b.name);
    });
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
  const areaRow = areas.find((a) => a.id === areaId);
  if (!areaRow) return null;

  const authority = authoritiesById.get(areaRow.authority_id);
  const source = sourcesById.get(areaRow.source_id);
  if (!authority || !source) {
    throw new Error(`Missing authority or source for area '${areaId}'`);
  }

  const allEntities = entities
    .filter((e) => e.industrial_area_id === areaId)
    .map(mapEntity)
    .sort((a, b) => {
      const occDiff = (OCCUPANCY_ORDER[a.occupancy_status] ?? 3) - (OCCUPANCY_ORDER[b.occupancy_status] ?? 3);
      if (occDiff !== 0) return occDiff;
      const verDiff = (VERIFICATION_ORDER[a.verification_status] ?? 3) - (VERIFICATION_ORDER[b.verification_status] ?? 3);
      if (verDiff !== 0) return verDiff;
      return a.name.localeCompare(b.name);
    });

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
    verification_status: areaRow.verification_status as VerificationStatus,
    coverage_status: areaRow.coverage_status as "pilot_active" | "coverage_pending",
    entity_count: allEntities.length,
    vacant_count: allEntities.filter((e) => e.occupancy_status === "vacant").length,
    occupied_count: allEntities.filter((e) => e.occupancy_status === "occupied").length,
    authority,
    source,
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
  return {
    areaIds: new Set(areas.map((a) => a.id)),
    keys: entities.map((e) => ({
      industrial_area_id: e.industrial_area_id,
      name: e.name,
      plot_number: e.plot_number,
    })),
  };
}
