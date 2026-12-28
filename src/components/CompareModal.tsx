"use client";

import { X } from "lucide-react";
import type { AuthorityRecord, EntityRecord } from "@/lib/types";
import { ENTITY_KIND_LABELS } from "@/lib/roles";
import { VerificationBadge } from "./StatusBadge";

interface CompareModalProps {
  entities: EntityRecord[];
  authority: AuthorityRecord;
  onClose: () => void;
  onRemove: (id: string) => void;
}

export function CompareModal({ entities, authority, onClose, onRemove }: CompareModalProps) {
  if (entities.length === 0) return null;

  const rows: Array<{ label: string; render: (e: EntityRecord) => React.ReactNode }> = [
    { label: "Type", render: (e) => ENTITY_KIND_LABELS[e.entity_kind] },
    { label: "Occupancy", render: (e) => <span className="capitalize">{e.occupancy_status}</span> },
    { label: "Zone", render: (e) => e.zone_label },
    { label: "Plot No.", render: (e) => e.plot_number ?? "Not available" },
    { label: "Sector / Trade", render: (e) => e.sector_trade },
    {
      label: "Area (sq m)",
      render: (e) => (e.area_sqm !== null ? e.area_sqm.toLocaleString("en-IN") : "Not available"),
    },
    {
      label: "Next-Step Contact",
      render: (e) =>
        e.occupancy_status === "vacant"
          ? `${authority.short_name} (${authority.email ?? authority.website_url})`
          : e.contact_phone ?? e.contact_email ?? e.contact_name ?? "Not available",
    },
    {
      label: "Status / Provenance",
      render: (e) => <VerificationBadge status={e.verification_status} />,
    },
    { label: "Last Checked", render: (e) => e.last_checked_at },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-label="Compare selected records"
    >
      <div className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">
            Side-by-Side Comparison ({entities.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close comparison"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-auto p-5">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="w-36 py-2 pr-3 font-semibold text-slate-500">Field</th>
                {entities.map((ent) => (
                  <th key={ent.id} className="px-3 py-2 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-slate-900">{ent.name}</span>
                      <button
                        type="button"
                        onClick={() => onRemove(ent.id)}
                        className="text-slate-400 hover:text-slate-700"
                        aria-label={`Remove ${ent.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="py-2.5 pr-3 font-medium text-slate-500">{row.label}</td>
                  {entities.map((ent) => (
                    <td key={ent.id} className="px-3 py-2.5 text-slate-800">
                      {row.render(ent)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[11px] text-slate-500">
            Missing values are shown explicitly as &ldquo;Not available&rdquo; (never zero). Always
            confirm live plot availability with {authority.short_name}.
          </p>
        </div>
      </div>
    </div>
  );
}
