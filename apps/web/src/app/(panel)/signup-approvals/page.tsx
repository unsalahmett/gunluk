import type { Metadata } from "next";
import { Suspense } from "react";
import AccessDenied from "@/components/AccessDenied";
import SignupApprovals from "@/components/SignupApprovals";
import { checkRecordsAccess } from "@/lib/panel-access";
import { SAMPLE_SIGNUPS } from "@/lib/signup-sample";

export const metadata: Metadata = {
  title: "Üyelik onayı",
};

// GNL-8.4-T2 · Mobil uygulamaya kaydolanların onaylandığı sayfanın vitrini: arayüz çalışır, veri örnektir
// (lib/signup-sample.ts) ve kararlar kaydedilmez. Kişi bazlı olduğu için yalnız Program ekibi açar.
// Oturum isteğe bağlı okunduğu için Suspense içinde çalışır (cacheComponents).
export default function SignupApprovalsPage() {
  return (
    <Suspense fallback={<p>Yükleniyor…</p>}>
      <SignupApprovalsContent />
    </Suspense>
  );
}

async function SignupApprovalsContent() {
  const access = await checkRecordsAccess();
  if (access.status === "denied") {
    return <AccessDenied />;
  }
  return <SignupApprovals initial={SAMPLE_SIGNUPS} />;
}
