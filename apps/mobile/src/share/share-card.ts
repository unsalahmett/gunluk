// 06 · GNL-9.3-T1 · Paylaşılabilir özet görselinin içeriği (ekrandan bağımsız, birim testli).
// Görsele yalnız dönem, sayılar ve kişinin kendi öne çıkan kayıtlarının metni girer (AC2): fotoğraf, ad alanı, mentor ya da
// başka katılımcı bilgisi bu yapıda yoktur. Kişi kendi metnine birinin adını yazdıysa o metin olduğu gibi görünür
// (SharePreview bunu söyler). Öne çıkan yoksa görsel sayılarla ve türlere göre dağılımla oluşur (AC4).

/** Görseldeki öne çıkan kayıt sayısı üst sınırı (task: "öne çıkan kayıtların metni (en çok 5)"). */
export const SHARE_HIGHLIGHT_MAX = 5;

/** Bir öne çıkan metninin görseldeki en uzun hâli; fazlası "…" ile kısalır (kayıt metni 2.000 karaktere kadar). */
export const SHARE_TEXT_MAX = 140;

export type ShareKindCount<K extends string = string> = { kind: K; count: number };

export type ShareCardData<K extends string = string> = {
  /** Dönem etiketi: "Sprint 3 · 7–11 Aralık" ya da "Programın tamamı". */
  periodTitle: string;
  entryCount: number;
  /** "4 / 5"; sayaç okunamadıysa null (görselde ikinci kart çıkmaz). */
  dayCounter: string | null;
  /** Öne çıkanların metni, en çok 5; boşsa görsel türlere göre dağılımı gösterir. */
  highlights: string[];
  /** Türlere göre kayıt sayısı, çoktan aza (eşitse gelen sıra korunur); yalnız kaydı olan türler. */
  kinds: ShareKindCount<K>[];
};

/** Metni tek paragrafa indirir (satır sonu ve fazla boşluk tek boşluk olur) ve uzunsa kelime sınırından kısaltır. */
export function shareText(body: string, max: number = SHARE_TEXT_MAX): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export function buildShareCard<K extends string>(input: {
  periodTitle: string;
  entryCount: number;
  entryDays: number | null;
  programDays: number | null;
  featuredBodies: readonly string[];
  groups: readonly ShareKindCount<K>[];
}): ShareCardData<K> {
  return {
    periodTitle: input.periodTitle,
    entryCount: input.entryCount,
    dayCounter: input.entryDays !== null && input.programDays !== null ? `${input.entryDays} / ${input.programDays}` : null,
    highlights: input.featuredBodies
      .map((body) => shareText(body))
      .filter((text) => text !== '')
      .slice(0, SHARE_HIGHLIGHT_MAX),
    kinds: input.groups
      .filter((group) => group.count > 0)
      .map((group, index) => ({ group, index }))
      .sort((a, b) => b.group.count - a.group.count || a.index - b.index)
      .map(({ group }) => ({ kind: group.kind, count: group.count })),
  };
}
