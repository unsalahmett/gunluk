// 05 · GNL-9.2-T2 · Öne çıkarma: ekrandan bağımsız kurallar (birim testli).
// Veri tarafı divizyon-veri #265: gunluk.featured_entries (satır varsa kayıt öne çıkarılmıştır; yalnız sahibi okur ve
// yazar; kaydın sprinti başına en çok 5, 6.'sı 23514). docs/gunluk/one-cikarma.md.

/**
 * Sprint başına en çok öne çıkan kayıt. Asıl sınır veritabanında (gunluk.settings.featured_entries_per_sprint_max);
 * bu sayı yalnız ekrandaki "N / 5" ve uyarı metni için. Ayar değişirse bu da değişmeli.
 */
export const FEATURED_LIMIT = 5;

/** Sınır uyarısı (GNL-9.2 AC3; tasarım GNL-9/10-T0 · "Öne çıkarma sınırı" penceresi). */
export const FEATURED_LIMIT_TITLE = 'Öne çıkarma sınırı';
export const FEATURED_LIMIT_MESSAGE = `Bir sprintte en çok ${FEATURED_LIMIT} kayıt öne çıkarabilirsin.`;
export const FEATURED_LIMIT_DETAIL = `${FEATURED_LIMIT_MESSAGE} Yenisini öne çıkarmak için önce birini kaldır.`;

/**
 * Öne çıkan kayıt, Kazanım özetinde kendi türünün grubunda da gösterilsin mi?
 * Task metni: "öne çıkanlar en üstte ayrı bölümde, diğerleri altında"; tamamlanma koşulu: "kaldırınca normal gruba
 * dönüyor". PO kararı (Aziz, 17 Aralık): yalnız üstteki bölümde görünür, tür gruplarında tekrar edilmez.
 */
export const FEATURED_ALSO_IN_GROUPS = false;

export type FeatureOutcome = 'done' | 'limit' | 'denied' | 'unavailable' | 'failed';

/** PostgREST / Postgres hata kodundan kullanıcıya gösterilecek sonuç. */
export function featureOutcomeOf(error: { code?: string | null } | null | undefined): FeatureOutcome {
  if (!error) return 'done';
  switch (error.code) {
    case '23514':
      return 'limit'; // sprintte 5 öne çıkan var
    case '23505':
      return 'done'; // zaten öne çıkarılmış (başka cihazdan): sonuç aynı
    case '42501':
      return 'denied'; // başkasının, yayından kaldırılmış kaydı ya da pasif hesap
    case 'PGRST205':
    case '42P01':
      return 'unavailable'; // tablo veritabanına henüz uygulanmamış
    default:
      return 'failed';
  }
}

/** Sonuç mesajı; başarıda null. */
export function featureOutcomeMessage(outcome: FeatureOutcome): string | null {
  switch (outcome) {
    case 'done':
      return null;
    case 'limit':
      return FEATURED_LIMIT_MESSAGE;
    case 'denied':
      return 'Bu kaydı öne çıkaramazsın.';
    case 'unavailable':
      return 'Öne çıkarma şu an kullanılamıyor.';
    case 'failed':
      return 'Kaydedilemedi. Bağlantını kontrol edip tekrar dene.';
  }
}

type Grouped = { count: number; records: readonly { id: string }[] };

/**
 * Kazanım özeti: dönemin öne çıkan kayıtları en üstte, diğerleri türlerine göre altta (GNL-9.2 AC2).
 * Öne çıkanlar gruplarda tekrar edilmez (`alsoInGroups` false): grubun sayısından düşülür, boşalan grup gösterilmez.
 * Sıra korunur (kayıtlar zaten en yeni üstte gelir).
 */
export function splitFeatured<G extends Grouped>(
  groups: readonly G[],
  featuredIds: ReadonlySet<string>,
  alsoInGroups: boolean = FEATURED_ALSO_IN_GROUPS,
): { featured: G['records'][number][]; groups: G[] } {
  const featured = groups.flatMap((group) => group.records.filter((record) => featuredIds.has(record.id)));
  if (alsoInGroups || featured.length === 0) return { featured, groups: [...groups] };
  const rest: G[] = [];
  for (const group of groups) {
    const records = group.records.filter((record) => !featuredIds.has(record.id));
    const count = group.count - (group.records.length - records.length);
    if (count > 0) rest.push({ ...group, records, count });
  }
  return { featured, groups: rest };
}

export type FeaturedRow = { entryId: string; entryDate: string | null; sprintId: number | null; removed: boolean };

/** Dönemdeki (iki uç dahil; null sınırsız) yayında olan öne çıkan kayıt sayısı: Profil kartındaki "N öne çıkan". */
export function countFeaturedInRange(rows: readonly FeaturedRow[], from: string | null, to: string | null): number {
  return rows.filter(
    (row) => !row.removed && row.entryDate !== null && (from === null || row.entryDate >= from) && (to === null || row.entryDate <= to),
  ).length;
}

/**
 * Kaydın sprintinde yayında olan öne çıkan kayıt sayısı (veritabanındaki sınır sayımıyla aynı: sprinti boş kayıtlar
 * kendi aralarında bir grup).
 */
export function countFeaturedInSprint(rows: readonly FeaturedRow[], sprintId: number | null): number {
  return rows.filter((row) => !row.removed && row.sprintId === sprintId).length;
}

/**
 * Kayıt detayındaki kartın alt satırı (tasarım): "Kazanım özetinde en üstte görünür · Bu sprintte 4 / 5".
 * Öne çıkarılmışsa "görünüyor". Kaydın sprinti yoksa sayı kısmı yazılmaz.
 */
export function featureCardSubtitle(featured: boolean, sprintId: number | null, sprintCount: number): string {
  const first = featured ? 'Kazanım özetinde en üstte görünüyor' : 'Kazanım özetinde en üstte görünür';
  return sprintId === null ? first : `${first} · Bu sprintte ${sprintCount} / ${FEATURED_LIMIT}`;
}

/** Öne çıkarmadan önce: sprint doluysa istek atmadan uyarı gösterilir (veritabanı yine son sözü söyler). */
export function isSprintFull(featured: boolean, sprintCount: number): boolean {
  return !featured && sprintCount >= FEATURED_LIMIT;
}

/** Kazanım özetindeki "Öne çıkanlar" rozeti: sprint döneminde "5 / 5", programın tamamında yalnız sayı. */
export function featuredBadge(count: number, isSprintPeriod: boolean): string {
  return isSprintPeriod ? `${count} / ${FEATURED_LIMIT}` : String(count);
}

/** Profil kartının alt satırı (tasarım): "Sprint 3 · 14 kayıt, 5 öne çıkan"; öne çıkan yoksa "Sprint 3 · 14 kayıt". */
export function summaryLinkSubtitle(periodName: string, entryCount: number, featuredCount: number): string {
  const base = `${periodName} · ${entryCount} kayıt`;
  return featuredCount > 0 ? `${base}, ${featuredCount} öne çıkan` : base;
}

