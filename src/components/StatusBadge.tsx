import type { EntityKind, VerificationStatus } from "@/lib/types";
import { ENTITY_KIND_LABELS } from "@/lib/roles";

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const styles: Record<VerificationStatus, string> = {
    "Official source": "bg-emerald-50 text-emerald-800 border-emerald-200",
    "Other published source": "bg-sky-50 text-sky-800 border-sky-200",
    "Verified by platform": "bg-indigo-50 text-indigo-800 border-indigo-200",
    Derived: "bg-violet-50 text-violet-800 border-violet-200",
    Estimated: "bg-amber-50 text-amber-800 border-amber-200",
    Unverified: "bg-orange-50 text-orange-800 border-orange-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function KindBadge({ kind }: { kind: EntityKind }) {
  const styles: Record<EntityKind, string> = {
    vacant_plot: "bg-emerald-600 text-white",
    workshop: "bg-blue-600 text-white",
    factory: "bg-indigo-700 text-white",
    warehouse: "bg-amber-600 text-white",
    facility: "bg-slate-600 text-white",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${styles[kind]}`}
    >
      {ENTITY_KIND_LABELS[kind]}
    </span>
  );
}
