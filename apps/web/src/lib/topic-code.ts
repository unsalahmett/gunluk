// GNL-8.1-T2 · Yeni konunun gizli ve kalıcı `code` değerini addan üretir (kullanıcıya gösterilmez, sonradan değişmez).
// Kural geçici: Program İzleme'nin yanıtı bekleniyor (pizle_gunluk_talep_v1 yalnız type_code'u açıyor).
// Kural değişirse yalnız bu fonksiyon değişir.

const TURKISH_MAP: Record<string, string> = {
  ç: "c",
  Ç: "c",
  ğ: "g",
  Ğ: "g",
  ı: "i",
  İ: "i",
  ö: "o",
  Ö: "o",
  ş: "s",
  Ş: "s",
  ü: "u",
  Ü: "u",
};

const MAX_BASE_LENGTH = 40;

export function topicCodeFromName(name: string): string {
  const base = name
    .replace(/[çÇğĞıİöÖşŞüÜ]/g, (c) => TURKISH_MAP[c] ?? c)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_BASE_LENGTH)
    .replace(/_+$/g, "");

  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 4);
  return `${base || "topic"}_${suffix}`;
}
