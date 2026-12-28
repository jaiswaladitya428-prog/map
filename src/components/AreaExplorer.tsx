"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Download,
  GitCompareArrows,
  Info,
  List,
  Map as MapIcon,
  Search,
  Upload,
} from "lucide-react";
import type {
  AreaDetailResponse,
  EntityRecord,
  IndustrialAreaSummary,
  UserRole,
} from "@/lib/types";
import { ROLE_OPTIONS } from "@/lib/roles";
import { SectorMap } from "./SectorMap";
import { EntityDetailDrawer } from "./EntityDetailDrawer";
import { CompareModal } from "./CompareModal";
import { KindBadge, VerificationBadge } from "./StatusBadge";

interface AreaExplorerProps {
  initialAreas: IndustrialAreaSummary[];
}

export function AreaExplorer({ initialAreas }: AreaExplorerProps) {
  const [searchInput, setSearchInput] = useState("");
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [role, setRole] = useState<UserRole>("all");
  const [sector, setSector] = useState<string>("all");
  const [occupancy, setOccupancy] = useState<"all" | "vacant" | "occupied">("all");
  const [unitQuery, setUnitQuery] = useState("");
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

  const [detail, setDetail] = useState<AreaDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const matchingAreas = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) return initialAreas;
    return initialAreas.filter((area) =>
      [area.name, area.aliases, area.district, area.state, area.sub_location]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [initialAreas, searchInput]);

  useEffect(() => {
    if (!selectedAreaId) {
      setDetail(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({ role });
    if (sector !== "all") params.set("sector", sector);
    if (occupancy !== "all") params.set("status", occupancy);
    if (unitQuery.trim()) params.set("q", unitQuery.trim());

    fetch(`/api/areas/${encodeURIComponent(selectedAreaId)}?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load area details.");
        return (await res.json()) as AreaDetailResponse;
      })
      .then((data) => {
        setDetail(data);
        setSelectedEntityId((prev) =>
          prev && data.entities.some((e) => e.id === prev) ? prev : null
        );
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load area details.");
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [selectedAreaId, role, sector, occupancy, unitQuery]);

  function selectArea(areaId: string) {
    setSelectedAreaId(areaId);
    setRole("all");
    setSector("all");
    setOccupancy("all");
    setUnitQuery("");
    setSelectedEntityId(null);
    setCompareIds([]);
    setShowCompare(false);
  }

  function resetToSearch() {
    setSelectedAreaId(null);
    setDetail(null);
    setSelectedEntityId(null);
    setCompareIds([]);
    setShowCompare(false);
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  const selectedEntity: EntityRecord | null = useMemo(() => {
    if (!detail || !selectedEntityId) return null;
    return detail.entities.find((e) => e.id === selectedEntityId) ?? null;
  }, [detail, selectedEntityId]);

  const compareEntities: EntityRecord[] = useMemo(() => {
    if (!detail) return [];
    return detail.entities.filter((e) => compareIds.includes(e.id));
  }, [detail, compareIds]);

  const exportUrl = useMemo(() => {
    if (!selectedAreaId) return "#";
    const params = new URLSearchParams({ areaId: selectedAreaId, role });
    if (sector !== "all") params.set("sector", sector);
    if (occupancy !== "all") params.set("status", occupancy);
    if (unitQuery.trim()) params.set("q", unitQuery.trim());
    return `/api/export?${params.toString()}`;
  }, [selectedAreaId, role, sector, occupancy, unitQuery]);

  // Stage 1: Clean Area-First Landing (no plot tables/details until an area is selected)
  if (!selectedAreaId) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100">
        <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-900">
                India Industrial Discovery
              </p>
              <p className="text-[11px] text-slate-500">Gorakhpur GIDA — All Indexed Sectors</p>
            </div>
          </div>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" /> Admin Import
          </Link>
        </header>

        <main className="mx-auto flex max-w-3xl flex-col items-center px-4 pb-16 pt-14 text-center sm:px-6 sm:pt-20">
          <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800">
            Area-first search · Role-based plot &amp; unit discovery
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Search an industrial area first
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
            Select an area to reveal dedicated sectors (like plastics or machinery), workshops,
            factories, warehouses, vacant plots, and the right contact route.
          </p>

          <div className="mt-8 w-full max-w-xl text-left">
            <label htmlFor="area-search" className="sr-only">
              Search industrial area
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input
                id="area-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by sector, park, trade, or town (e.g. Sector 28 Plastic, Sector 23 Steel, Bheeti Rawat, Dhuriyapar)..."
                className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-900 shadow-sm outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>

            <div className="mt-4 space-y-2">
              {matchingAreas.map((area) => {
                const isActive = area.coverage_status === "pilot_active";
                return (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => selectArea(area.id)}
                    className="flex w-full items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-slate-400 hover:shadow"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-slate-900">{area.name}</p>
                      <p className="text-xs text-slate-500">
                        {area.sub_location} · {area.district}, {area.state}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {isActive ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-200">
                          Pilot ready · {area.entity_count} records
                        </span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                          Coverage pending
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {matchingAreas.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-600">
                  No indexed area matched &ldquo;{searchInput}&rdquo;. Absence from this pilot
                  directory does not mean the area does not exist — add records via{" "}
                  <Link href="/admin" className="font-medium text-slate-900 underline">
                    Admin Import
                  </Link>
                  .
                </div>
              )}
            </div>
          </div>

          <p className="mt-8 flex max-w-lg items-start gap-2 rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-left text-[11px] text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Coverage: <strong>Gorakhpur GIDA Sectors 7, 13, 15, 22, 23, 26 (Bheeti Rawat), 27, 28 (Plastic Park), and Dhuriyapar</strong>.
              Published records show sources and mark unavailable contacts or plot vacancies explicitly.
            </span>
          </p>
        </main>
      </div>
    );
  }

  // Stage 2: Area Selected — Reveal role/sector filters, synced map/list, and next-step routing
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetToSearch}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Change area
            </button>
            <div>
              <h1 className="text-sm font-semibold text-slate-900 sm:text-base">
                {detail?.area.name ?? "Loading area..."}
              </h1>
              {detail && (
                <p className="text-[11px] text-slate-500">
                  {detail.area.sub_location}
                  {detail.area.total_area_acres ? ` · ~${detail.area.total_area_acres} acres` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowCompare(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <GitCompareArrows className="h-3.5 w-3.5" /> Compare ({compareIds.length})
              </button>
            )}
            <a
              href={exportUrl}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" /> Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-4 sm:px-6">
        {detail && detail.area.coverage_status === "coverage_pending" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Plot &amp; unit dataset not yet imported for this area.</p>
            <p className="mt-1 text-xs">
              Managing authority:{" "}
              <a
                href={detail.area.authority.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                {detail.area.authority.name}
              </a>{" "}
              ({detail.area.authority.address}). You can import records for this sector via{" "}
              <Link href="/admin" className="font-semibold underline">
                /admin
              </Link>
              .
            </p>
          </div>
        )}

        {detail && detail.area.coverage_status === "pilot_active" && (
          <>
            {/* Role & Trade Filter Panel */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  1. Select your role to reflect relevant records
                </p>
                <div className="flex flex-wrap gap-2 text-[11px] text-slate-600">
                  <span>{detail.counts.vacant} vacant plots</span>
                  <span>·</span>
                  <span>{detail.counts.factories} factories</span>
                  <span>·</span>
                  <span>{detail.counts.workshops} workshops</span>
                  <span>·</span>
                  <span>{detail.counts.warehouses} warehouses</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const active = role === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRole(opt.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={unitQuery}
                    onChange={(e) => setUnitQuery(e.target.value)}
                    placeholder="Keyword (e.g. plastic, die, plot)..."
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-slate-400 focus:bg-white"
                  />
                </div>

                <select
                  aria-label="Filter by sector or trade"
                  value={sector}
                  onChange={(e) => setSector(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
                >
                  <option value="all">All sectors / trades</option>
                  {detail.facets.sectors.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by occupancy status"
                  value={occupancy}
                  onChange={(e) => setOccupancy(e.target.value as "all" | "vacant" | "occupied")}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-slate-400 focus:bg-white"
                >
                  <option value="all">All occupancy states</option>
                  <option value="vacant">Vacant plots only (→ Authority)</option>
                  <option value="occupied">Occupied units only (→ Contact)</option>
                </select>
              </div>
            </section>

            {/* Mobile List / Map Toggle */}
            <div className="flex gap-2 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                  mobileView === "list"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <List className="h-4 w-4" /> List ({detail.entities.length})
              </button>
              <button
                type="button"
                onClick={() => setMobileView("map")}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium ${
                  mobileView === "map"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <MapIcon className="h-4 w-4" /> Map
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
                {error}
              </div>
            )}

            {/* Main Split Workspace */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div
                className={`space-y-2.5 lg:col-span-5 ${
                  mobileView === "map" ? "hidden lg:block" : "block"
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Showing <strong>{detail.entities.length}</strong> matching record
                    {detail.entities.length === 1 ? "" : "s"}
                  </span>
                  {loading && <span className="text-slate-400">Updating…</span>}
                </div>

                <div className="max-h-[600px] space-y-2.5 overflow-y-auto pr-1">
                  {detail.entities.map((ent) => {
                    const isSelected = ent.id === selectedEntityId;
                    const inCompare = compareIds.includes(ent.id);
                    return (
                      <article
                        key={ent.id}
                        className={`rounded-xl border bg-white p-3.5 transition ${
                          isSelected
                            ? "border-slate-900 ring-1 ring-slate-900/20 shadow-md"
                            : "border-slate-200 hover:border-slate-400"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedEntityId(ent.id)}
                            className="flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <KindBadge kind={ent.entity_kind} />
                              <VerificationBadge status={ent.verification_status} />
                            </div>
                            <h3 className="mt-1.5 text-sm font-semibold text-slate-900">
                              {ent.name}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-600">
                              {ent.sector_trade} · {ent.zone_label}
                            </p>
                            <p className="mt-1 text-[11px] text-slate-500">
                              {ent.occupancy_status === "vacant"
                                ? `Vacant → Connect to ${detail.area.authority.short_name}`
                                : ent.contact_phone || ent.contact_email
                                  ? "Public business contact available"
                                  : "Contact: Not available yet"}
                              {ent.area_sqm !== null
                                ? ` · ${ent.area_sqm.toLocaleString("en-IN")} sq m`
                                : ""}
                            </p>
                          </button>

                          <label className="mt-0.5 inline-flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                            <input
                              type="checkbox"
                              checked={inCompare}
                              onChange={() => toggleCompare(ent.id)}
                              className="h-3.5 w-3.5 rounded border-slate-300"
                            />
                            Compare
                          </label>
                        </div>
                      </article>
                    );
                  })}

                  {detail.entities.length === 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
                      No matching records for this role/sector filter. Try switching to{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setRole("all");
                          setSector("all");
                          setOccupancy("all");
                          setUnitQuery("");
                        }}
                        className="font-semibold text-slate-900 underline"
                      >
                        All Records
                      </button>
                      .
                    </div>
                  )}
                </div>
              </div>

              <div
                className={`h-[520px] lg:col-span-7 lg:h-[628px] ${
                  mobileView === "list" ? "hidden lg:block" : "block"
                }`}
              >
                <SectorMap
                  area={detail.area}
                  entities={detail.entities}
                  selectedEntityId={selectedEntityId}
                  onSelectEntity={setSelectedEntityId}
                />
              </div>
            </div>

            {/* Area Infrastructure & Provenance Footer */}
            <section className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-700 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold text-slate-900">
                  About {detail.area.name}
                </h2>
                <VerificationBadge status={detail.area.verification_status} />
              </div>
              <p className="leading-relaxed text-slate-600">{detail.area.description}</p>
              {detail.area.infrastructure.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {detail.area.infrastructure.map((item) => (
                    <span
                      key={item}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              )}
              <p className="pt-1 text-[11px] text-slate-500">
                Source: {detail.area.source.organization} · Last checked:{" "}
                {detail.area.source.retrieved_at} · Official portal:{" "}
                <a
                  href={detail.area.authority.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {detail.area.authority.website_url}
                </a>
              </p>
            </section>
          </>
        )}
      </main>

      {detail && (
        <EntityDetailDrawer
          entity={selectedEntity}
          authority={detail.area.authority}
          onClose={() => setSelectedEntityId(null)}
        />
      )}

      {detail && showCompare && (
        <CompareModal
          entities={compareEntities}
          authority={detail.area.authority}
          onClose={() => setShowCompare(false)}
          onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
        />
      )}
    </div>
  );
}
