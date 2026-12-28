import type Database from "better-sqlite3";

export function initializeSchema(db: Database.Database): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS sources (
      id TEXT PRIMARY KEY,
      organization TEXT NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      publication_date TEXT,
      retrieved_at TEXT NOT NULL,
      source_type TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS authorities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      address TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      website_url TEXT NOT NULL,
      portal_url TEXT
    );

    CREATE TABLE IF NOT EXISTS industrial_areas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      aliases TEXT NOT NULL DEFAULT '',
      area_type TEXT NOT NULL,
      state TEXT NOT NULL,
      district TEXT NOT NULL,
      sub_location TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      boundary_geojson TEXT,
      total_area_acres REAL,
      authority_id TEXT NOT NULL REFERENCES authorities(id),
      description TEXT NOT NULL,
      infrastructure_json TEXT NOT NULL DEFAULT '[]',
      source_id TEXT NOT NULL REFERENCES sources(id),
      verification_status TEXT NOT NULL,
      coverage_status TEXT NOT NULL DEFAULT 'pilot_active'
    );

    CREATE TABLE IF NOT EXISTS entities (
      id TEXT PRIMARY KEY,
      industrial_area_id TEXT NOT NULL REFERENCES industrial_areas(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      entity_kind TEXT NOT NULL,
      occupancy_status TEXT NOT NULL,
      zone_label TEXT NOT NULL,
      plot_number TEXT,
      sector_trade TEXT NOT NULL,
      products_summary TEXT,
      area_sqm REAL,
      lat REAL,
      lng REAL,
      contact_name TEXT,
      contact_phone TEXT,
      contact_email TEXT,
      website_url TEXT,
      address_line TEXT,
      source_id TEXT NOT NULL REFERENCES sources(id),
      observation_date TEXT,
      last_checked_at TEXT NOT NULL,
      verification_status TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_entities_area ON entities(industrial_area_id);
    CREATE INDEX IF NOT EXISTS idx_entities_kind ON entities(entity_kind);
    CREATE INDEX IF NOT EXISTS idx_entities_sector ON entities(sector_trade);

    CREATE TABLE IF NOT EXISTS import_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      total_rows INTEGER NOT NULL,
      inserted_rows INTEGER NOT NULL,
      flagged_duplicates INTEGER NOT NULL,
      error_count INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}
