"use client";

import {
  Building2,
  Calendar,
  ExternalLink,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  UserCheck,
  X,
} from "lucide-react";
import type { AuthorityRecord, EntityRecord } from "@/lib/types";
import { KindBadge, VerificationBadge } from "./StatusBadge";

interface EntityDetailDrawerProps {
  entity: EntityRecord | null;
  authority: AuthorityRecord;
  onClose: () => void;
}

function fieldOrUnavailable(value: string | number | null | undefined, suffix = ""): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "Not available";
  }
  return `${value}${suffix}`;
}

export function EntityDetailDrawer({ entity, authority, onClose }: EntityDetailDrawerProps) {
  if (!entity) return null;

  const isVacant = entity.occupancy_status === "vacant";
  const isUnverified = entity.verification_status === "Unverified";

  return (
    <div
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
      role="dialog"
      aria-label={`Details for ${entity.name}`}
    >
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <KindBadge kind={entity.entity_kind} />
            <VerificationBadge status={entity.verification_status} />
          </div>
          <h2 className="text-lg font-semibold leading-snug text-slate-900">{entity.name}</h2>
          <p className="text-xs text-slate-600">
            {entity.zone_label}
            {entity.plot_number ? ` · Plot ${entity.plot_number}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          aria-label="Close details panel"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {isUnverified && (
          <div className="flex gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Pilot sample record:</strong> Not yet verified against the official GIDA plot
              register. Replace via <span className="font-mono">/admin</span> CSV import once
              official records are ready.
            </p>
          </div>
        )}

        {/* Primary Next-Step Routing Card */}
        {isVacant ? (
          <section className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
              <Building2 className="h-4 w-4 text-emerald-700" />
              Connect to Managing Authority ({authority.short_name})
            </div>
            <p className="text-xs text-emerald-900/90">
              This plot is marked vacant in the current dataset. Confirm live availability, plot
              rates, and allotment rules directly with {authority.name}.
            </p>
            <dl className="space-y-2 text-xs text-slate-800">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span>{authority.address}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                <span>{fieldOrUnavailable(authority.phone)}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                {authority.email ? (
                  <a
                    href={`mailto:${authority.email}`}
                    className="font-medium text-emerald-800 underline underline-offset-2"
                  >
                    {authority.email}
                  </a>
                ) : (
                  <span>Not available</span>
                )}
              </div>
            </dl>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={authority.website_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Open GIDA Portal <ExternalLink className="h-3 w-3" />
              </a>
              {authority.portal_url && (
                <a
                  href={authority.portal_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                >
                  Apply on Nivesh Mitra <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </section>
        ) : (
          <section className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-blue-950">
              <UserCheck className="h-4 w-4 text-blue-700" />
              {entity.occupancy_status === "facility"
                ? "Facility Information & Desk"
                : "Public Business / Owner Contact"}
            </div>
            <dl className="space-y-2 text-xs text-slate-800">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Contact / Desk</dt>
                <dd className="text-right font-medium">{fieldOrUnavailable(entity.contact_name)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Phone</dt>
                <dd className="text-right font-medium">{fieldOrUnavailable(entity.contact_phone)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Email</dt>
                <dd className="text-right font-medium">
                  {entity.contact_email ? (
                    <a
                      href={`mailto:${entity.contact_email}`}
                      className="text-blue-700 underline underline-offset-2"
                    >
                      {entity.contact_email}
                    </a>
                  ) : (
                    "Not available"
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Website</dt>
                <dd className="text-right font-medium">
                  {entity.website_url ? (
                    <a
                      href={entity.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 underline underline-offset-2"
                    >
                      Visit site <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    "Not available"
                  )}
                </dd>
              </div>
            </dl>
            {!entity.contact_phone && !entity.contact_email && (
              <p className="text-[11px] text-slate-600">
                Only legally permitted public business contacts are published. Contact details for
                this unit have not yet been imported.
              </p>
            )}
          </section>
        )}

        {/* Structured Profile Attributes */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sector & Plot Details
          </h3>
          <dl className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
            <div className="flex justify-between gap-3 px-3 py-2">
              <dt className="text-slate-500">Sector / Trade</dt>
              <dd className="text-right font-medium text-slate-900">{entity.sector_trade}</dd>
            </div>
            <div className="flex justify-between gap-3 px-3 py-2">
              <dt className="text-slate-500">Occupancy</dt>
              <dd className="text-right font-medium capitalize text-slate-900">
                {entity.occupancy_status}
              </dd>
            </div>
            <div className="flex justify-between gap-3 px-3 py-2">
              <dt className="text-slate-500">Plot Area</dt>
              <dd className="text-right font-medium text-slate-900">
                {fieldOrUnavailable(
                  entity.area_sqm !== null ? entity.area_sqm.toLocaleString("en-IN") : null,
                  " sq m"
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-3 px-3 py-2">
              <dt className="text-slate-500">Plot / Unit No.</dt>
              <dd className="text-right font-medium text-slate-900">
                {fieldOrUnavailable(entity.plot_number)}
              </dd>
            </div>
            <div className="px-3 py-2 space-y-1">
              <dt className="text-slate-500">Address / Location Note</dt>
              <dd className="font-medium text-slate-900">
                {fieldOrUnavailable(entity.address_line)}
              </dd>
            </div>
            <div className="px-3 py-2 space-y-1">
              <dt className="text-slate-500">Products / Summary</dt>
              <dd className="leading-relaxed text-slate-800">
                {fieldOrUnavailable(entity.products_summary)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Provenance Section */}
        <section className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-700">Source & Freshness</span>
            <VerificationBadge status={entity.verification_status} />
          </div>
          <p className="text-slate-700">{entity.source.organization}</p>
          <a
            href={entity.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sky-700 underline underline-offset-2 break-all"
          >
            {entity.source.title} <ExternalLink className="h-3 w-3 shrink-0" />
          </a>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              Observed: {entity.observation_date ?? "Not available"}
            </span>
            <span>Last checked: {entity.last_checked_at}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
