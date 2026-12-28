import { listIndustrialAreas } from "@/db";
import { AreaExplorer } from "@/components/AreaExplorer";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const areas = listIndustrialAreas();
  return <AreaExplorer initialAreas={areas} />;
}
