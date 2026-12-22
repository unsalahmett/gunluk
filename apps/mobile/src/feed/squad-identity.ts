// Squad kimliği (yerel tasarım çalışması): her squad'ın rengi ve amblemi. Akış'ı Günlük'ten ayırır; Akış ekiplerin
// ortak alanıdır, gönderinin hangi ekipten geldiği renkten tek bakışta anlaşılır.

export type SquadIdentity = {
  key: string;
  name: string;
  /** Amblemdeki kısa ad. */
  mark: string;
  /** Halkanın altındaki kısa ad. */
  short: string;
  color: string;
  soft: string;
};

export const SQUADS: readonly SquadIdentity[] = [
  { key: 'gunluk', name: 'Divizyon Günlüğü', mark: 'DG', short: 'Günlük', color: '#E0701A', soft: '#FFEBD6' },
  { key: 'deg360', name: '360 Değerlendirme', mark: '360', short: '360', color: '#7E4FC0', soft: '#EFE7FB' },
  { key: 'marketplace', name: 'Marketplace', mark: 'MP', short: 'Market', color: '#23955A', soft: '#E2F5E8' },
  { key: 'izleme', name: 'Program İzleme', mark: 'Pİ', short: 'İzleme', color: '#2F7FD0', soft: '#E3EFFC' },
];

const MATCHERS: readonly [string, RegExp][] = [
  ['gunluk', /g[üu]nl[üu]/i],
  ['deg360', /360/],
  ['marketplace', /market/i],
  ['izleme', /[iİ]zleme/i],
];

/** Squad adına göre kimlik; bilinmeyen addaki ekip (ör. test ekipleri) addan türetilen sabit bir kimlik alır. */
export function squadIdentity(name: string | null): SquadIdentity | null {
  if (!name) return null;
  const match = MATCHERS.find(([, pattern]) => pattern.test(name));
  if (match) return SQUADS.find((squad) => squad.key === match[0]) ?? null;
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const base = SQUADS[hash % SQUADS.length];
  const mark = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase('tr-TR') ?? '')
    .join('');
  return { ...base, key: `other:${name}`, name, short: name, mark: mark || '?' };
}
