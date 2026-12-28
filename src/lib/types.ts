export type VerificationStatus =
  | "Official source"
  | "Other published source"
  | "Verified by platform"
  | "Derived"
  | "Estimated"
  | "Unverified";

export type EntityKind =
  | "vacant_plot"
  | "workshop"
  | "factory"
  | "warehouse"
  | "facility";

export type OccupancyStatus = "vacant" | "occupied" | "facility" | "unknown";

export type UserRole = "all" | "manufacturer" | "logistics" | "buyer";

export interface SourceRecord {
  id: string;
  organization: string;
  title: string;
  url: string;
  publication_date: string | null;
  retrieved_at: string;
  source_type: VerificationStatus;
}

export interface AuthorityRecord {
  id: string;
  name: string;
  short_name: string;
  address: string;
  email: string | null;
  phone: string | null;
  website_url: string;
  portal_url: string | null;
}

export interface IndustrialAreaSummary {
  id: string;
  name: string;
  aliases: string;
  area_type: string;
  state: string;
  district: string;
  sub_location: string;
  total_area_acres: number | null;
  verification_status: VerificationStatus;
  entity_count: number;
  vacant_count: number;
  occupied_count: number;
  coverage_status: "pilot_active" | "coverage_pending";
}

export interface IndustrialAreaDetail extends IndustrialAreaSummary {
  lat: number;
  lng: number;
  boundary_geojson: string | null;
  description: string;
  infrastructure: string[];
  authority: AuthorityRecord;
  source: SourceRecord;
}

export interface EntityRecord {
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
  source: SourceRecord;
}

export interface AreaDetailResponse {
  area: IndustrialAreaDetail;
  entities: EntityRecord[];
  facets: {
    sectors: string[];
    zones: string[];
  };
  counts: {
    total: number;
    vacant: number;
    workshops: number;
    factories: number;
    warehouses: number;
    facilities: number;
  };
}
