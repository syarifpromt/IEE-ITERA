import { Suspense } from "react";
import { connection } from "next/server";
import { AcademicPublicPortal } from "@/components/academic/AcademicPublicPortal";
import { getPublicAcademicPortalData } from "@/lib/academic/repository";

async function PublicPortalContent() {
  await connection();
  const data = await getPublicAcademicPortalData();

  return (
    <AcademicPublicPortal
      schedules={data.schedules}
      beritaAcara={data.beritaAcara}
      schedulesSource={data.schedulesSource}
      beritaAcaraSource={data.beritaAcaraSource}
    />
  );
}

export default function PublicPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F7FA] flex items-center justify-center p-6 text-xs text-[#606F86]">
          Memuat Portal Akademik IEE ITERA...
        </div>
      }
    >
      <PublicPortalContent />
    </Suspense>
  );
}
