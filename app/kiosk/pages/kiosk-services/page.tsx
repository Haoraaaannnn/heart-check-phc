import { createClient } from "@/lib/supabase/server";
import KioskServicesGrid from "@/app/kiosk/pages/kiosk-services/components/KioskServicesGrid";
import { Service } from "@/types/Services";
import { getCachedServices } from "@/lib/cache/facilityMetadataCache";

interface KioskPageProps {

  searchParams: Promise<{
    /** Patient type chosen on the previous screen: "new" or "old". */
    type?: string;
  }>;
}

export default async function KioskPage({ searchParams }: KioskPageProps) {
  const supabase = await createClient();
  const { type } = await searchParams;

  // Keep cached catalog loading and a retryable error when the initial cache read fails.
  let services = await getCachedServices(supabase);
  if (services.length === 0) {
    const { data, error } = await supabase.from("services").select("*").order("display_order", { ascending: true });
    if (error) throw new Error('Unable to load services. Please try again.');
    services = data ?? [];
  }

  // Keep only the services this patient type is allowed to see.
  const visibleServices =
    services?.filter((service: Service) => {
      if (type === "new") return service.patient_type === "new" || service.patient_type === "both";
      if (type === "old") return service.patient_type === "old" || service.patient_type === "both";
      return true;
    }) ?? [];

  // Anything other than "new" or "old" is treated as "not provided".
  const patientType = type === "new" || type === "old" ? type : undefined;

  return (
    <KioskServicesGrid services={visibleServices} patientType={patientType} />
  );
}
