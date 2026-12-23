// GEÇİCİ ÖRNEK VERİ: Üyelik onayı sayfası veritabanına bağlanana kadar bu kurgusal kişilerle çizilir.
// Sayfada "Örnek" etiketiyle işaretlidir; Onayla ve Reddet yalnız ekrandaki listeyi değiştirir, hiçbir yere kaydedilmez.
// Gerçek veriye geçince (GNL-8.4-T2) bu dosya silinir.

export type SignupStatus = "pending" | "approved" | "rejected";

export type Signup = {
  id: number;
  name: string;
  email: string;
  /** Başvuru günü (YYYY-AA-GG) ve saati. */
  day: string;
  time: string;
  /** Boşsa kişi squad seçmemiştir. */
  squad: string;
  role: string;
  /** E-posta program listesinde var mı? */
  listed: boolean;
  status: SignupStatus;
  reason?: string;
};

export const SAMPLE_SQUADS = ["Squad 01", "Squad 02", "Squad 03", "Squad 04"];
export const SAMPLE_ROLES = ["Katılımcı", "Mentor"];

export const SAMPLE_SIGNUPS: Signup[] = [
  { id: 1, name: "Ece Kaya", email: "ece.kaya@ornek.com", day: "2026-12-21", time: "09.14", squad: "Squad 01", role: "Katılımcı", listed: true, status: "pending" },
  { id: 2, name: "Mert Yılmaz", email: "mert.yilmaz@ornek.com", day: "2026-12-21", time: "16.40", squad: "Squad 02", role: "Katılımcı", listed: true, status: "pending" },
  { id: 3, name: "Baran Demir", email: "baran.demir@ornek.net", day: "2026-12-22", time: "11.05", squad: "", role: "Katılımcı", listed: false, status: "pending" },
  { id: 4, name: "Selin Tunç", email: "selin.tunc@ornek.com", day: "2026-12-23", time: "08.52", squad: "Squad 03", role: "Katılımcı", listed: true, status: "pending" },
  { id: 5, name: "Zeynep Arslan", email: "zeynep.arslan@ornek.com", day: "2026-12-18", time: "10.20", squad: "Squad 01", role: "Katılımcı", listed: true, status: "approved" },
  { id: 6, name: "Deniz Aksoy", email: "deniz.aksoy@ornek.com", day: "2026-12-17", time: "14.33", squad: "Squad 02", role: "Mentor", listed: true, status: "approved" },
  { id: 7, name: "Onur Şen", email: "onur.sen@ornek.net", day: "2026-12-17", time: "19.02", squad: "", role: "Katılımcı", listed: false, status: "rejected", reason: "Bu dönem programda yer almıyor." },
];
