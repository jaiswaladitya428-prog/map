"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Download, ShieldAlert, Upload } from "lucide-react";
import { CSV_IMPORT_HEADERS } from "@/lib/csv";

const SAMPLE_TEMPLATE = [
  CSV_IMPORT_HEADERS.join(","),
  [
    "gida-sector-28",
    "Example Plastic Recycling Unit",
    "factory",
    "occupied",
    "Sector 28 — Polymer & Recycling Block",
    "R-12",
    "Polymers & Raw Material",
    "HDPE regrind and recycled pellets",
    "1500",
    "26.7441",
    "83.2252",
    "Public Sales Desk",
    "+91-0000000000",
    "info@example.com",
    "https://example.com",
    "Plot R-12, Sector 28, GIDA, Gorakhpur",
    "Official GIDA Register",
    "Sector 28 Verified Allottee Sheet",
    "https://gidagkp.in",
    "2026-12-28",
    "Official source",
  ].join(","),
].join("\n");

interface IssueItem {
  rowNumber: number;
  name: string;
  reason: string;
}

interface PreviewResponse {
  mode: "preview" | "commit";
  totalRows: number;
  validCount?: number;
  insertedRows?: number;
  errorCount: number;
  duplicateCount: number;
  previewRows?: Array<{ rowNumber: number; name: string; entity_kind: string; sector_trade: string }>;
  errors: IssueItem[];
  duplicates: IssueItem[];
  error?: string;
}

export default function AdminImportPage() {
  const [passcode, setPasscode] = useState("");
  const [filename, setFilename] = useState("sector28-import.csv");
  const [csvText, setCsvText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<PreviewResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function downloadTemplate() {
    const blob = new Blob([SAMPLE_TEMPLATE], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gida-sector28-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(file: File | null) {
    if (!file) return;
    setFilename(file.name);
    const text = await file.text();
    setCsvText(text);
    setResult(null);
    setErrorMsg(null);
  }

  async function runImport(mode: "preview" | "commit") {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-passcode": passcode,
        },
        body: JSON.stringify({ csvText, mode, filename }),
      });
      const data = (await res.json()) as PreviewResponse;
      if (!res.ok) {
        setErrorMsg(data.error ?? "Request failed.");
        if (data.errors || data.duplicates) setResult(data);
      } else {
        setResult(data);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Network error.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to search
            </Link>
            <h1 className="text-base font-semibold text-slate-900">Admin CSV Import</h1>
          </div>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Download Template
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <p className="text-xs leading-relaxed text-slate-600">
            <strong>Read-only deployment:</strong> Validate CSV files and check for duplicates
            against the indexed GIDA sectors below. Every row requires a valid{" "}
            <code className="font-mono">source_url</code> and{" "}
            <code className="font-mono">verification_status</code>. Saving new rows online is
            disabled in static read-only mode (update <code className="font-mono">src/db/gida-data.json</code>{" "}
            in GitHub or connect a hosted DB). Local dev passcode defaults to{" "}
            <code className="font-mono">gida-admin-dev</code> (configure via{" "}
            <code className="font-mono">ADMIN_PASSCODE</code>).
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="passcode" className="block text-xs font-medium text-slate-700">
                Admin passcode
              </label>
              <input
                id="passcode"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter ADMIN_PASSCODE"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="csv-file" className="block text-xs font-medium text-slate-700">
                Upload CSV file
              </label>
              <input
                id="csv-file"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="csv-text" className="block text-xs font-medium text-slate-700">
              Or paste CSV content
            </label>
            <textarea
              id="csv-text"
              rows={7}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setResult(null);
              }}
              placeholder={SAMPLE_TEMPLATE}
              className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-[11px] outline-none focus:border-slate-900"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !csvText.trim()}
              onClick={() => runImport("preview")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900 bg-white px-4 py-2 text-xs font-medium text-slate-900 hover:bg-slate-100 disabled:opacity-50"
            >
              Preview Validation &amp; Duplicates
            </button>
            <button
              type="button"
              disabled
              title="Read-only deployment: commit disabled"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-300 px-4 py-2 text-xs font-medium text-slate-600 cursor-not-allowed"
            >
              <Upload className="h-3.5 w-3.5" /> Commit Disabled (Read-Only)
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {errorMsg}
            </div>
          )}
        </section>

        {result && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              {result.mode === "commit" && (result.insertedRows ?? 0) > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Inserted {result.insertedRows} row(s)
                </span>
              )}
              <span className="text-slate-700">Total rows: {result.totalRows}</span>
              {typeof result.validCount === "number" && (
                <span className="text-emerald-700">Valid ready: {result.validCount}</span>
              )}
              <span className="text-amber-700">Duplicates flagged: {result.duplicateCount}</span>
              <span className="text-red-700">Errors: {result.errorCount}</span>
            </div>

            {result.duplicates.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <p className="mb-1.5 flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="h-4 w-4" /> Probable Duplicates (skipped)
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  {result.duplicates.map((d) => (
                    <li key={`${d.rowNumber}-${d.name}`}>
                      Row {d.rowNumber} ({d.name}): {d.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.errors.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                <p className="mb-1.5 font-semibold">Validation Errors (skipped)</p>
                <ul className="list-disc pl-5 space-y-1">
                  {result.errors.map((e) => (
                    <li key={`${e.rowNumber}-${e.name}`}>
                      Row {e.rowNumber} ({e.name}): {e.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {result.previewRows && result.previewRows.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3">Row</th>
                      <th className="py-1.5 pr-3">Name</th>
                      <th className="py-1.5 pr-3">Type</th>
                      <th className="py-1.5">Sector / Trade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.previewRows.map((row) => (
                      <tr key={row.rowNumber}>
                        <td className="py-1.5 pr-3">{row.rowNumber}</td>
                        <td className="py-1.5 pr-3 font-medium text-slate-900">{row.name}</td>
                        <td className="py-1.5 pr-3">{row.entity_kind}</td>
                        <td className="py-1.5">{row.sector_trade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
