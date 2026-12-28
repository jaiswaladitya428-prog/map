import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "India Industrial Area Discovery — Gorakhpur GIDA Sector 28 MVP",
  description:
    "Area-first, role-based discovery for industrial areas, vacant plots, workshops, factories, and warehouses with source provenance.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
