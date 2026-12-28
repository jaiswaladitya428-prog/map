# Implementation Plan — Gorakhpur GIDA Sector 28 MVP

## Goal Description

Build a lean, single-application MVP in `c:\Users\adity\OneDrive\Desktop\map` for the **India Industrial Intelligence & Research Platform**, piloted on **Gorakhpur Industrial Development Authority (GIDA) — Sector 28 (Plastic Park)**.

Aligned with our confirmed intent:
1. **Area-first progressive disclosure:** Users land on a clean area search (no upfront national table/dashboard clutter). Detailed zones, units, plots, and contacts appear **only after selecting an area**.
2. **Role & sector/trade filtering:** Users select an operational role (**Manufacturer / Plot-Seeker**, **Logistics / Warehouse**, **Buyer / Vendor / Contractor**, or **All**) and filter by trade/sector (e.g., *Plastic Goods & Packaging*, *Machinery & Tooling*, *Polymers & Raw Material*, *Warehousing & Logistics*, *Testing & Training*).
3. **Next-step routing by occupancy:**
   - **Vacant plots** route the user to the managing authority (**GIDA** official address, email, phone, and portal links).
   - **Occupied units** (workshops, factories, warehouses) display **public business/owner contact details** where sourced (explicitly showing `Not available` when missing—never `0` or fabricated data).
4. **Source & freshness transparency:** Every area, plot, and unit shows its source organization/URL, observation/publication date, last-checked date, and verification status badge (`Official source`, `Other published source`, `Unverified`).
5. **Admin CSV import & CSV export:** Authorized admins can import/update plot and unit CSVs with validation + duplicate detection; public users can compare selected records side-by-side and export filtered results to CSV with provenance columns.

---

## User Review Required

> [!IMPORTANT]
> **Local Database Choice (`better-sqlite3` vs PostgreSQL/PostGIS):**
> Environment checks showed Node.js `v22.18.0` and `npm 10.9.3` are installed, while `psql` and `docker` are **not** installed on this machine. To ensure the MVP runs immediately with `npm run dev` without blocking on database installation, this plan uses **SQLite (`better-sqlite3`)** with a relational schema matching the PRD (`authorities`, `industrial_areas`, `sectors`, `entities`, `sources`, `imports`) and spatial bounding-box/coordinate queries. Switching to PostgreSQL/PostGIS later only requires replacing the query helpers in `src/db/`.

> [!WARNING]
> **Gorakhpur GIDA Sector 28 Data Provenance Boundary:**
> Publicly verifiable facts from official/news sources (GIDA Sector-7 office details, `gidagkp.in`, `gidasewa.in`, `niveshmitra.up.gov.in`, `onemapup.nic.in/gida/`, Sector 28 Plastic Park ~88–90 acres across Narkatha & Bhagwanpur along Gorakhpur Link Expressway, CIPET, GAIL tie-up, 132 KV substation, and publicly reported allottee names like Technoplast Packaging, Om Flax Industries, Gajanan Polyplast, APL Apollo Tubes, Greentech Bharat, Kapila Agro) will be seeded as **`Official source`** or **`Other published source`**.
>
> Because exact plot-by-plot layout coordinates, individual unit contact phone numbers, and live plot vacancy statuses are not openly published in machine-readable form, plot-level pins/vacant-plot slots and sample workshops/warehouses will be seeded explicitly tagged as **`Unverified`** (pilot sample) with a visible banner so users are never misled into treating sample records as live allotment availability.

> [!NOTE]
> **Admin Route Protection:**
> `/admin` (CSV import & duplicate review) will require a passcode verified against `ADMIN_PASSCODE` (defaulting to a documented local-dev value in `.env.local` if unset) so public visitors cannot modify records.

---

## Open Questions

1. **Do you already have an official GIDA Sector 28 plot list, brochure PDF, or spreadsheet/CSV** you want imported into the pilot seed, or should we launch with the verified Sector 28 profile + explicitly labeled `Unverified` sample plots/units that you can replace via `/admin`?
2. **Database confirmation:** Are you happy starting with **zero-setup local SQLite** for this MVP, or do you want to connect an external hosted PostgreSQL/PostGIS instance (`DATABASE_URL`) right away?

---

## Proposed Changes

### Architecture & User Flow

```mermaid
flowchart LR
  U["Normal User"] --> S1["1. Search & Select Area<br/>(e.g. GIDA Sector 28)"]
  S1 -->|"Area selected"| WS["2. Area Workspace Revealed"]
  WS --> R["Pick Role + Sector/Trade<br/>(Manufacturer / Logistics / Buyer)"]
  R -->|"Filters update dynamically"| V["Synced MapLibre Map + Result List"]
  V -->|"Vacant plot"| VA["Detail Card -> GIDA Authority<br/>(Office, Email, Nivesh Mitra)"]
  V -->|"Occupied unit"| OC["Detail Card -> Business/Owner<br/>(Public Phone, Email, Products)"]
  V --> EX["Compare & Export CSV (with Source)"]
  A["Admin (/admin)"] -->|"Upload CSV + Dedupe Check"| DB[("SQLite DB")]
  DB --> WS
```

---

### 1. Project Foundation & Dependencies

Initialize a lean Next.js (App Router, TypeScript, Tailwind CSS) project at `c:\Users\adity\OneDrive\Desktop\map`.

#### [NEW] [package.json](file:///c:/Users/adity/OneDrive/Desktop/map/package.json)
- Dependencies: `next`, `react`, `react-dom`, `better-sqlite3`, `maplibre-gl`, `lucide-react`
- Dev dependencies: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/better-sqlite3`, `tailwindcss`, `@tailwindcss/postcss`
- Scripts: `dev`, `build`, `start`, `lint`, `test` (`node --test --experimental-strip-types tests/*.test.ts`)

#### [NEW] [next.config.ts](file:///c:/Users/adity/OneDrive/Desktop/map/next.config.ts)
- Configure `serverExternalPackages: ['better-sqlite3']` so Next.js server routes/components load native SQLite cleanly.

#### [NEW] [.env.example](file:///c:/Users/adity/OneDrive/Desktop/map/.env.example)
- `DATABASE_PATH=./data/gida-mvp.db`
- `ADMIN_PASSCODE=gida-admin-dev`

---

### 2. Relational Database, Schema & Gorakhpur GIDA Sector 28 Seed

#### [NEW] [schema.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/db/schema.ts)
Defines normalized SQLite tables matching the PRD data model:
- `sources`: `id`, `organization`, `title`, `url`, `publication_date`, `retrieved_at`, `source_type` (`Official source` | `Other published source` | `Verified by platform` | `Derived` | `Estimated` | `Unverified`)
- `authorities`: `id`, `name`, `short_name`, `address`, `email`, `phone`, `website_url`, `portal_url`
- `industrial_areas`: `id`, `name`, `aliases`, `area_type`, `state`, `district`, `sub_location`, `lat`, `lng`, `boundary_geojson`, `total_area_acres`, `authority_id`, `description`, `infrastructure_json`, `source_id`, `verification_status`
- `entities`: `id`, `industrial_area_id`, `name`, `entity_kind` (`vacant_plot` | `workshop` | `factory` | `warehouse` | `facility`), `occupancy_status` (`vacant` | `occupied` | `facility` | `unknown`), `zone_label` (e.g., `Sector 28 - Phase A`, `Sector 28 - Plastic Processing Zone`), `plot_number`, `sector_trade` (e.g., `Plastic Goods & Packaging`, `Machinery & Tooling`, `Polymers & Raw Material`, `Warehousing & Logistics`), `products_summary`, `area_sqm`, `lat`, `lng`, `contact_name`, `contact_phone`, `contact_email`, `website_url`, `address_line`, `source_id`, `observation_date`, `last_checked_at`, `verification_status`
- `import_logs`: `id`, `filename`, `total_rows`, `inserted_rows`, `flagged_duplicates`, `error_count`, `created_at`

#### [NEW] [index.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/db/index.ts)
- Opens SQLite connection (`DATABASE_PATH`), initializes tables idempotently, and auto-seeds if `industrial_areas` is empty.

#### [NEW] [seed-gida.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/db/seed-gida.ts)
Seeds **Gorakhpur GIDA — Sector 28 (Plastic Park)** with strict provenance separation:
- **Authority (`Official source`):** Gorakhpur Industrial Development Authority (GIDA), Sector-7, GIDA, Gorakhpur, UP 273212, `ceogida-up@up.gov.in`, `+91-8004293447 / +91-9580509234`, `https://gidagkp.in`, `https://gidasewa.in`, `https://niveshmitra.up.gov.in`.
- **Industrial Area (`Official source` / `Other published source`):** `Gorakhpur GIDA — Sector 28 (Plastic Park)` across Narkatha & Bhagwanpur villages near Gorakhpur Link Expressway (~88–90 acres), including verified infrastructure notes (CIPET center, GAIL raw-material linkage, 132 KV substation, internal roads, drainage, fire station). Also includes an unseeded placeholder/stub entry or search disclosure rule for other GIDA sectors (`Sector 13`, `Sector 15`, `Sector 27`) showing `"Coverage pending import"` if searched, so users see honest missingness.
- **Entities inside Sector 28:**
  - Reported real facilities/allottees (`Other published source` for publicly reported names/roles like *CIPET Gorakhpur*, *Technoplast Packaging Pvt. Ltd.*, *Om Flax Industries*, *Gajanan Polyplast*, *APL Apollo Tubes*, *Greentech Bharat (SLMG Group)*, *Kapila Agro Industries* — with coordinates/contacts explicitly marked `Unverified` / `Not available` where not publicly published).
  - Representative Sector 28 sample records tagged **`Unverified`** (labeled clearly as pilot sample data pending official GIDA layout import) covering:
    - **Vacant plots** (e.g., Sample Plots `P-14`, `P-22`, `P-31` in Plastic Processing & Ancillary zones with sqm sizes and authority routing).
    - **Workshops** (e.g., injection-molding die & tooling repair, plastic extruder maintenance).
    - **Factories** (e.g., blown-film packaging, PVC pipe/profile molding, polymer recycling).
    - **Warehouses** (e.g., resin/polymer storage & Link Expressway dispatch hub).

---

### 3. Role Mapping, Search & CSV Logic

#### [NEW] [roles.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/lib/roles.ts)
Pure, testable role-filtering and routing helper:
- `manufacturer` -> prioritizes `vacant_plot` (+ supporting polymer/utility `facility`)
- `logistics` -> prioritizes `warehouse` (+ expressway/connectivity context)
- `buyer` -> prioritizes `workshop` and `factory` (filtered by `sector_trade` like plastic goods or machineries)
- `all` -> shows all plots, units, and facilities in the selected area

#### [NEW] [csv.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/lib/csv.ts)
- RFC-4180 compliant CSV parser (handles quoted commas/newlines) and CSV serializer.
- Validates required fields (`name`, `industrial_area_id`, `entity_kind`, `occupancy_status`, `source_url`, `verification_status`), prevents numeric coercion of missing values to `0`, and flags probable duplicates (normalized name or `plot_number` match within the same `industrial_area_id`).

---

### 4. API Routes

#### [NEW] [src/app/api/areas/route.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/api/areas/route.ts)
- `GET /api/areas?q=...&state=...&district=...`: Returns matching industrial areas (for the initial area search dropdown/cards) with entity counts and coverage status. Never implies missing areas don't exist.

#### [NEW] [src/app/api/areas/[id]/route.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/api/areas/[id]/route.ts)
- `GET /api/areas/[id]?role=...&sector=...&status=...&q=...`: Returns full area profile, managing authority details, available `sector_trade` facets, and filtered `entities` (plots/workshops/factories/warehouses) + summary counts for the selected area.

#### [NEW] [src/app/api/export/route.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/api/export/route.ts)
- `GET /api/export?areaId=...&role=...&sector=...&status=...`: Streams `text/csv` attachment of the filtered entities with area name, authority/contact fields, source title/URL, observation date, last-checked date, and verification status.

#### [NEW] [src/app/api/admin/import/route.ts](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/api/admin/import/route.ts)
- `POST /api/admin/import`: Checks `x-admin-passcode` header against `ADMIN_PASSCODE`. Supports `mode=preview` (returns row validation errors & probable duplicates without writing) and `mode=commit` (inserts non-conflicting/approved rows into SQLite inside a transaction and writes to `import_logs`).

---

### 5. Frontend UI (Area-First Progressive Discovery + Map)

#### [NEW] [src/app/page.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/page.tsx) & [src/components/AreaExplorer.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/components/AreaExplorer.tsx)
Implements the **two-stage progressive disclosure** experience:
1. **Stage 1 — Initial Landing (No area selected yet):**
   - Clean, calm search hero: *"Search Industrial Area"* (autocomplete/search across indexed areas + quick-select pilot pill for **Gorakhpur GIDA — Sector 28 (Plastic Park)**).
   - Clear coverage notice: *"Currently seeded: Gorakhpur GIDA Sector 28 (Plastic Park). Select an area to view sector specialization, workshops, factories, warehouses, and vacant plots."*
   - **No** plots table, map clutter, or detailed cards shown until an area is selected.
2. **Stage 2 — Area Workspace (Revealed & dynamically updated after selecting an area):**
   - **Top Bar:** Selected area switcher, explicit pilot/coverage disclaimer banner, **CSV Export** button, and **Compare (`n`)** drawer toggle.
   - **Role & Sector Filter Bar:**
     - **Role pills:** `All`, `Manufacturer (Vacant Plots)`, `Logistics (Warehouses)`, `Buyer / Vendor (Workshops & Factories)`.
     - **Sector / Trade filter:** e.g. `Plastic Goods & Packaging`, `Machinery & Tooling`, `Polymers & Raw Material`, `Warehousing & Logistics`, plus keyword input (e.g. searching `"plastic"` or `"extruder"`).
     - **Occupancy toggle:** `All` / `Vacant Only` / `Occupied Only`.
   - **Split View (Desktop) / Toggleable Map-List (Mobile):**
     - **Left/List:** Result cards showing name, kind badge (`Vacant Plot`, `Workshop`, `Factory`, `Warehouse`), zone & plot number, trade/sector tag, verification status pill, and quick Compare checkbox.
     - **Right/Map ([src/components/SectorMap.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/components/SectorMap.tsx)):** Interactive **MapLibre GL JS** map centered on Gorakhpur GIDA Sector 28 with Sector 28 boundary overlay, color-coded pins (green = vacant plot, blue = workshop/factory, amber = warehouse, slate = facility), synced selection highlighting with the list.
   - **Selected Record Detail Drawer ([src/components/EntityDetailDrawer.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/components/EntityDetailDrawer.tsx)):**
     - If `occupancy_status === 'vacant'`: Prominent **"Connect to Managing Authority"** box showing GIDA's Sector-7 office address, `ceogida-up@up.gov.in`, phone numbers, and external links (`gidagkp.in`, `gidasewa.in`, `niveshmitra.up.gov.in`) + explicit note that live allotment status must be confirmed with GIDA.
     - If `occupancy_status === 'occupied'`: Prominent **"Business / Owner Contact Details"** box showing public phone/email/website/address or explicit `Not available` labels.
     - **Provenance Footer:** Source title & link, observation date, last-checked date, and verification status explanation.
   - **Side-by-Side Comparison Modal ([src/components/CompareModal.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/components/CompareModal.tsx)):** Compare 2–3 selected plots/units across type, occupancy, sector/trade, zone, area (sqm), contact/authority, and verification status.

#### [NEW] [src/app/admin/page.tsx](file:///c:/Users/adity/OneDrive/Desktop/map/src/app/admin/page.tsx)
- Clean admin CSV import screen: passcode input, downloadable CSV template for Sector 28 plots/units, file upload or paste, **Preview Validation & Duplicates** step showing row-level errors and flagged duplicate matches, and **Commit Import** action.

---

## Verification Plan

### Automated Tests
After implementation, run:
1. `npm test` (`node --test --experimental-strip-types tests/*.test.ts`) covering:
   - Role filtering (`manufacturer` -> vacant plots, `logistics` -> warehouses, `buyer` -> workshops & factories) and sector/trade filtering (`plastic`, `machinery`).
   - CSV parser & duplicate detection (quoted fields, missing source URL errors, missing values preserved as `null` not `0`, duplicate plot/name flagging).
   - Seed integrity & API data contracts (vacant plots resolve GIDA authority details; occupied units carry provenance metadata; `/api/export` includes source columns).
2. `npm run lint` — verify TypeScript & ESLint pass cleanly.
3. `npm run build` — verify production Next.js build succeeds cleanly.

### Manual Verification
Start the app locally (`npm run dev` on `http://localhost:3000`) and verify:
1. **Area-first gate:** Initial load shows only the clean area search bar and pilot area selector — no upfront plot/unit tables.
2. **Dynamic reflection on selection:** Selecting `Gorakhpur GIDA — Sector 28 (Plastic Park)` reveals the map, role selector, sector/trade filters, and list.
3. **Role & sector switch:** Switching between `Manufacturer`, `Logistics`, and `Buyer / Vendor` and filtering by `Plastic Goods & Packaging` or `Machinery & Tooling` updates both the MapLibre markers and result list in sync.
4. **Vacant vs. Occupied routing:** Clicking a vacant plot displays GIDA's Sector-7 contact info and portal links; clicking an occupied factory/workshop shows its trade details, public contact fields (or explicit `Not available`), and provenance badge.
5. **Compare & Export:** Selecting 2 records opens the side-by-side comparison modal; clicking Export downloads a valid CSV with provenance columns.
6. **Admin CSV Import:** Visiting `/admin`, entering the dev passcode, previewing a CSV with a valid row + a duplicate/invalid row flags the duplicate/error accurately and imports the valid row so it immediately appears on the map/search.
