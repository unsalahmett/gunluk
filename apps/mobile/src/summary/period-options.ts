// 03 · GNL-9.1-T2 · Kazanım özeti: dönem seçicinin seçenekleri. Supabase'e bağlı değil; birim testi
// (period-options.test.ts) cihazsız çalışsın diye sorgudan ayrıldı.
//
// Seçenekler (görev açıklaması, tasarım GNL-9/10-T0): "Bu sprint" (varsayılan), geçmiş sprintler (yeniden eskiye) ve
// "Programın tamamı". Başlamamış sprint gösterilmez. Yalnız varsayılan sprintin iterasyonundaki (programdaki) sprintler
// listelenir: başka iterasyonların aynı adlı sprintleri ("Sprint 1") karışmasın.

export type Sprint = { id: number; iterationId: number; name: string; startsOn: string; endsOn: string };

export type Period = {
  /** Menü anahtarı: "sprint:<id>" ya da "all". */
  key: string;
  /** Dönemin kısa adı: "Sprint 3" ya da "Programın tamamı" (Profil kartı). */
  name: string;
  /** Menüdeki ad: "Bu sprint", "Sprint 2 · 16 Kasım–4 Aralık", "Programın tamamı". */
  label: string;
  /** Özet kartının başlığı: "Sprint 3 · 7–11 Aralık" ya da "Programın tamamı". */
  title: string;
  /** Boş durum: "Bu sprintte henüz kaydın yok." */
  emptyTitle: string;
  /** Sorgu aralığı, İstanbul günü, iki uç dahil. null: sınır yok (programın başı / bugün). */
  from: string | null;
  to: string | null;
};

export const ALL_PERIOD_KEY = 'all';

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** "2026-12-07", "2026-12-11" → "7–11 Aralık"; ay farklıysa "16 Kasım–4 Aralık"; yıl farklıysa yıllar da yazılır. */
export function formatDateRange(from: string, to: string): string {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  if (fy !== ty) return `${fd} ${MONTHS[fm - 1]} ${fy}–${td} ${MONTHS[tm - 1]} ${ty}`;
  if (fm !== tm) return `${fd} ${MONTHS[fm - 1]}–${td} ${MONTHS[tm - 1]}`;
  return `${fd}–${td} ${MONTHS[tm - 1]}`;
}

function sprintPeriod(sprint: Sprint, isCurrent: boolean): Period {
  const range = formatDateRange(sprint.startsOn, sprint.endsOn);
  return {
    key: `sprint:${sprint.id}`,
    name: sprint.name,
    label: isCurrent ? 'Bu sprint' : `${sprint.name} · ${range}`,
    title: `${sprint.name} · ${range}`,
    emptyTitle: 'Bu sprintte henüz kaydın yok.',
    from: sprint.startsOn,
    to: sprint.endsOn,
  };
}

const ALL_PERIOD: Period = {
  key: ALL_PERIOD_KEY,
  name: 'Programın tamamı',
  label: 'Programın tamamı',
  title: 'Programın tamamı',
  emptyTitle: 'Programda henüz kaydın yok.',
  from: null,
  to: null,
};

/**
 * Dönem seçenekleri, menüdeki sırayla. İlki varsayılandır: bugünü kapsayan sprint; bugün iki sprint arasındaysa en
 * son biten sprint; hiç başlamış sprint yoksa "Programın tamamı".
 */
export function buildPeriods(sprints: readonly Sprint[], today: string): Period[] {
  const started = sprints
    .filter((sprint) => sprint.startsOn <= today)
    .sort((a, b) => (a.startsOn < b.startsOn ? 1 : a.startsOn > b.startsOn ? -1 : b.id - a.id));
  const current = started.find((sprint) => sprint.endsOn >= today) ?? null;
  const first = current ?? started[0];
  if (!first) return [ALL_PERIOD];
  const program = started.filter((sprint) => sprint.iterationId === first.iterationId);
  return [...program.map((sprint) => sprintPeriod(sprint, sprint === current)), ALL_PERIOD];
}

/** "Program günlerinin 4 / 5'inde kayıt bıraktın." — Türkçe bulunma ekinin ünlü uyumu Y'nin okunuşuna göre. */
export function dayCounterSentence(entryDays: number, programDays: number): string {
  return `Program günlerinin ${entryDays} / ${programDays}${locativeSuffix(programDays)} kayıt bıraktın.`;
}

/** 5 → "'inde", 2 → "'sinde", 10 → "'unda", 6 → "'sında". Sayının son okunan kelimesine göre. */
export function locativeSuffix(value: number): string {
  const n = Math.abs(value);
  if (n === 0) return "'ında";
  // Son sıfır olmayan basamak ya da yuvarlak sayının adı belirler (10 on, 20 yirmi, 100 yüz, 1000 bin...).
  const units = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  const tens = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
  let word: string;
  if (n % 10 !== 0) word = units[n % 10];
  else if (n % 100 !== 0) word = tens[(n % 100) / 10];
  else if (n % 1000 !== 0) word = 'yüz';
  else if (n % 1000000 !== 0) word = 'bin';
  else word = 'milyon';
  const vowels = word.match(/[aeıioöuü]/g) ?? ['e'];
  const last = vowels[vowels.length - 1];
  const front = 'eiöü'.includes(last);
  const rounded = 'oöuü'.includes(last);
  const vowel = front ? (rounded ? 'ü' : 'i') : rounded ? 'u' : 'ı';
  const endsWithVowel = /[aeıioöuü]$/.test(word);
  return `'${endsWithVowel ? 's' : ''}${vowel}nd${front ? 'e' : 'a'}`;
}
