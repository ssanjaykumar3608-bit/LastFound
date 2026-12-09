import { DetectiveDashboard } from "@/components/DetectiveDashboard";
import { getPublicDashboardPayload } from "@/lib/store";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const initialDashboard = getPublicDashboardPayload();
  return <DetectiveDashboard initialDashboard={initialDashboard} />;
}
