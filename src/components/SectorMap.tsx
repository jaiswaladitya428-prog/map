"use client";

import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import type { EntityKind, EntityRecord, IndustrialAreaDetail } from "@/lib/types";

const PIN_COLORS: Record<EntityKind, string> = {
  vacant_plot: "#059669",
  workshop: "#2563eb",
  factory: "#4338ca",
  warehouse: "#d97706",
  facility: "#475569",
};

interface SectorMapProps {
  area: IndustrialAreaDetail;
  entities: EntityRecord[];
  selectedEntityId: string | null;
  onSelectEntity: (entityId: string) => void;
}

export function SectorMap({
  area,
  entities,
  selectedEntityId,
  onSelectEntity,
}: SectorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const onSelectRef = useRef(onSelectEntity);
  onSelectRef.current = onSelectEntity;

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            attribution: "© OpenStreetMap contributors",
          },
        },
        layers: [{ id: "osm-tiles", type: "raster", source: "osm" }],
      },
      center: [area.lng, area.lat],
      zoom: 14.5,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      if (area.boundary_geojson) {
        try {
          const parsed = JSON.parse(area.boundary_geojson);
          map.addSource("sector-boundary", { type: "geojson", data: parsed });
          map.addLayer({
            id: "sector-boundary-fill",
            type: "fill",
            source: "sector-boundary",
            paint: {
              "fill-color": "#0284c7",
              "fill-opacity": 0.12,
            },
          });
          map.addLayer({
            id: "sector-boundary-outline",
            type: "line",
            source: "sector-boundary",
            paint: {
              "line-color": "#0369a1",
              "line-width": 2,
              "line-dasharray": [3, 2],
            },
          });
        } catch {
          // Invalid GeoJSON is ignored safely so markers still render.
        }
      }
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, [area.id, area.lat, area.lng, area.boundary_geojson]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current.clear();

    const geocoded = entities.filter(
      (e): e is EntityRecord & { lat: number; lng: number } =>
        typeof e.lat === "number" && typeof e.lng === "number"
    );

    for (const ent of geocoded) {
      const isSelected = ent.id === selectedEntityId;
      const el = document.createElement("button");
      el.type = "button";
      el.title = `${ent.name} (${ent.sector_trade})`;
      el.setAttribute("aria-label", `Select ${ent.name}`);
      el.style.width = isSelected ? "22px" : "16px";
      el.style.height = isSelected ? "22px" : "16px";
      el.style.borderRadius = "9999px";
      el.style.backgroundColor = PIN_COLORS[ent.entity_kind];
      el.style.border = isSelected ? "3px solid #0f172a" : "2px solid #ffffff";
      el.style.boxShadow = isSelected
        ? "0 0 0 4px rgba(15, 23, 42, 0.2)"
        : "0 2px 6px rgba(15, 23, 42, 0.3)";
      el.style.cursor = "pointer";
      el.style.transition = "transform 120ms ease";

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectRef.current(ent.id);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([ent.lng, ent.lat])
        .addTo(map);
      markersRef.current.set(ent.id, marker);
    }

    if (selectedEntityId) {
      const selected = geocoded.find((e) => e.id === selectedEntityId);
      if (selected) {
        map.easeTo({ center: [selected.lng, selected.lat], duration: 350 });
      }
    }
  }, [entities, selectedEntityId]);

  return (
    <div className="relative h-full min-h-[380px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-white/95 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur">
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Vacant Plot
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-indigo-700" /> Factory
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Workshop
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Warehouse
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2.5 w-2.5 rounded-full bg-slate-600" /> Facility
        </span>
      </div>
      <div className="pointer-events-none absolute top-3 left-3 rounded-md border border-amber-200 bg-amber-50/95 px-2 py-1 text-[10px] font-medium text-amber-900 shadow-sm">
        Approximate cluster pins — verify exact plot boundaries on OneMapUP / GIDA
      </div>
    </div>
  );
}
