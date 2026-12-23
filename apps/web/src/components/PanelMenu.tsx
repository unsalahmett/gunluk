import { getPanelRole, type PanelRole } from "@/lib/panel-role";
import { AWAITING_REPLY_STATUSES, fetchPanelRequests } from "@/lib/requests-query";
import PanelNav, { type NavSection } from "./PanelNav";

// Direktörlük kişi bazlı veri görmez: kayıtlar, kişi bazlı katılım ve talep ayarları menüde yoktur.
// "Katılım (toplu)" Direktörlük için ekip karşılaştırma ekranıdır.
function sections(role: PanelRole, awaiting: number): NavSection[] {
  const overview: NavSection = { label: "Özet", items: [{ href: "/overview", label: "Genel bakış", icon: "overview" }] };
  const requests = { href: "/requests", label: "Talepler", icon: "requests", badge: awaiting } as const;
  if (role === "director") {
    return [
      overview,
      {
        label: "Toplu sonuçlar",
        items: [
          requests,
          { href: "/team-comparison", label: "Katılım (toplu)", icon: "attendance" },
          // Direktörlük bu sayfada yalnız QR'ı görür; kişi bazlı katılımcı listesi gösterilmez.
          { href: "/event-attendance", label: "Etkinlik QR", icon: "calendar" },
        ],
      },
    ];
  }
  return [
    overview,
    {
      label: "Yönetim",
      items: [
        { href: "/records", label: "Kayıtlar", icon: "records" },
        requests,
        { href: "/attendance", label: "Katılım", icon: "attendance" },
        { href: "/event-attendance", label: "Etkinlik katılımı", icon: "calendar" },
        { href: "/team-comparison", label: "Ekip karşılaştırma", icon: "compare" },
        { href: "/signup-approvals", label: "Üyelik onayı", icon: "approval" },
        { href: "/studio", label: "Stüdyo onayı", icon: "studio" },
        { href: "/program-calendar", label: "Program takvimi", icon: "calendar" },
        { href: "/request-settings", label: "Talep ayarları", icon: "settings" },
      ],
    },
  ];
}

// Menü yalnız gezinme içindir; erişimi sayfalar ve RLS belirler. Rolü olmayan (ör. mentor) menü görmez.
// Talepler rozeti: yanıt bekleyen talep sayısı (RLS'e göre kişinin görebildikleri). Okunamazsa rozet gösterilmez.
export default async function PanelMenu() {
  const { role } = await getPanelRole();
  if (!role) return null;
  let awaiting = 0;
  try {
    awaiting = (await fetchPanelRequests()).filter((r) => AWAITING_REPLY_STATUSES.includes(r.status)).length;
  } catch {
    // Rozet yalnız bilgi amaçlı; hata sayfayı bozmaz (fetchPanelRequests hatayı zaten kaydeder).
  }
  return <PanelNav sections={sections(role, awaiting)} />;
}
