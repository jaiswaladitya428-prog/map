import type { EntityKind, EntityRecord, UserRole } from "./types.ts";

export interface RoleOption {
  id: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  kinds: EntityKind[];
}

export const ROLE_OPTIONS: RoleOption[] = [
  {
    id: "all",
    label: "All Records",
    shortLabel: "All",
    description: "View plots, workshops, factories, warehouses, and shared facilities.",
    kinds: ["vacant_plot", "workshop", "factory", "warehouse", "facility"],
  },
  {
    id: "manufacturer",
    label: "Manufacturer / Plot-Seeker",
    shortLabel: "Manufacturer",
    description: "Prioritize vacant plots and supporting raw-material/testing infrastructure.",
    kinds: ["vacant_plot", "facility"],
  },
  {
    id: "logistics",
    label: "Logistics / Warehouse",
    shortLabel: "Logistics",
    description: "Prioritize warehouses, dispatch hubs, and expressway-linked plots.",
    kinds: ["warehouse", "facility"],
  },
  {
    id: "buyer",
    label: "Buyer / Vendor / Contractor",
    shortLabel: "Buyer / Vendor",
    description: "Prioritize workshops and factories dealing in specific trades like plastics or machinery.",
    kinds: ["workshop", "factory"],
  },
];

export const ENTITY_KIND_LABELS: Record<EntityKind, string> = {
  vacant_plot: "Vacant Plot",
  workshop: "Workshop",
  factory: "Factory",
  warehouse: "Warehouse",
  facility: "Shared Facility",
};

export function normalizeRole(input: string | null | undefined): UserRole {
  if (input === "manufacturer" || input === "logistics" || input === "buyer" || input === "all") {
    return input;
  }
  return "all";
}

export function getRoleKinds(role: UserRole): EntityKind[] {
  return ROLE_OPTIONS.find((item) => item.id === role)?.kinds ?? ROLE_OPTIONS[0].kinds;
}

export function filterEntities(
  entities: EntityRecord[],
  options: {
    role?: UserRole;
    sector?: string;
    occupancy?: "all" | "vacant" | "occupied";
    query?: string;
  }
): EntityRecord[] {
  const role = options.role ?? "all";
  const allowedKinds = new Set(getRoleKinds(role));
  const sector = (options.sector ?? "").trim().toLowerCase();
  const occupancy = options.occupancy ?? "all";
  const query = (options.query ?? "").trim().toLowerCase();

  return entities.filter((entity) => {
    if (!allowedKinds.has(entity.entity_kind)) return false;

    if (occupancy === "vacant" && entity.occupancy_status !== "vacant") return false;
    if (occupancy === "occupied" && entity.occupancy_status !== "occupied") return false;

    if (sector && sector !== "all" && entity.sector_trade.toLowerCase() !== sector) {
      return false;
    }

    if (query) {
      const haystack = [
        entity.name,
        entity.plot_number ?? "",
        entity.zone_label,
        entity.sector_trade,
        entity.products_summary ?? "",
        entity.entity_kind.replace("_", " "),
        entity.contact_name ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}
