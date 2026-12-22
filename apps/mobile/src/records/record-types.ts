// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu dosya onlara bağlanır.
// Değerler divizyon-veri migration'larından: gunluk.entry_kind (20261208130200_gunluk_kayit; interaction ve memory
// 20261209282200_gunluk_kayit_turu ile eklendi, divizyon-veri #84).
// Görünürlük yok: PO revizyonu (6 Aralık, GNL-1.8) ile kişi/squad kapsamı kaldırıldı, programa kayıtlı
// herkes her kaydı görür; kartta kapsam etiketi gösterilmez.
// Kod adları İngilizce olduğu için veritabanı değerleri olduğu gibi kullanılır; ekrandaki Türkçe
// etiketler ayrı bir haritada durur.


import type { ReactionState } from '../reactions/reaction-state';
import type { RecordAuthor } from './record-author';

/** Yapılan iş, Deneyim, Etkileşim, Anı, Öğrenme. Sıra veritabanındaki gibi (GNL-1.3). */
export const RECORD_KINDS = ['work_done', 'experience', 'interaction', 'memory', 'learning'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

/**
 * Revizyon task 11 (yerel prototip): ekranda üç tür. Veritabanında beş değer duruyor (tür göçü divizyon-veri'de, karar
 * bekliyor); eski değerler gruplarına eşlenir: Anı → Etkileşim ve anı, Öğrenme → Deneyim ve öğrenme.
 * Her grup, yeni kayıtta yazılacak değeriyle anılır (interaction, experience, work_done).
 */
export const PICKABLE_KINDS = ['interaction', 'experience', 'work_done'] as const satisfies readonly RecordKind[];
export type PickableKind = (typeof PICKABLE_KINDS)[number];

const KIND_GROUP: Record<RecordKind, PickableKind> = {
  interaction: 'interaction',
  memory: 'interaction',
  experience: 'experience',
  learning: 'experience',
  work_done: 'work_done',
};

/** Eski ya da yeni değerin ekrandaki grubu. */
export function kindGroupOf(kind: RecordKind): PickableKind {
  return KIND_GROUP[kind];
}

/**
 * Veritabanından gelen tür başına sayıları ekrandaki üç gruba toplar: Anı Etkileşim'e, Öğrenme Deneyim'e eklenir
 * (kazanım özeti). Tanınmayan türler ayrıca döner, sayıya katılmaz; çağıran kaydeder.
 */
export function countByGroup(counts: ReadonlyMap<string, number>): { groups: Map<PickableKind, number>; unknown: string[] } {
  const groups = new Map<PickableKind, number>();
  const unknown: string[] = [];
  for (const [kind, count] of counts) {
    if (!(RECORD_KINDS as readonly string[]).includes(kind)) {
      unknown.push(kind);
      continue;
    }
    const group = KIND_GROUP[kind as RecordKind];
    groups.set(group, (groups.get(group) ?? 0) + count);
  }
  return { groups, unknown };
}

/** Bir grubun veritabanındaki bütün değerleri (süzgeç ve sayım için). */
export function kindsInGroup(group: PickableKind): RecordKind[] {
  return RECORD_KINDS.filter((kind) => KIND_GROUP[kind] === group);
}

/** Kayıtlarım listesinde bir kartın ihtiyaç duyduğu alanlar. */
export type RecordSummary = {
  id: string;
  /** Kaydın ait olduğu gün, YYYY-MM-DD. */
  recordDate: string;
  /** Oluşturulma anı, ISO 8601. Aynı gündeki kayıtları sıralamak için. */
  createdAt: string;
  /**
   * Program günü sırası ("12. gün"); program dışı günde ve henüz çözülmediyse null. Listede çözülmez (kart başına
   * sorgu yapılmaz), yalnız detayda doldurulur (23 · GNL-1.2-T4, bkz. record-context.ts).
   */
  programDay: number | null;
  /** gunluk.entries.program_day_id (ortak.events). divizyon-veri #31 dev'e uygulanana kadar satırda yok → null. */
  programDayId: number | null;
  /** gunluk.entries.sprint_id (ortak.sprints). Aynı koşulla null. */
  sprintId: number | null;
  /**
   * Program dışı gün (GNL-1.2 AC4): kaydın tarihinde program günü yok. Sunucu ekleme anında yazar. Kolon henüz
   * yoksa false: bilinmeyen durum "program dışı" diye gösterilmez.
   */
  isOffProgram: boolean;
  kind: RecordKind;
  body: string;
  /** Son düzenlenme anı (ISO 8601); hiç düzenlenmediyse null (32 · GNL-1.12-T3). */
  editedAt: string | null;
  /**
   * Program ekibi kaydı yayından kaldırdıysa gerekçesi (04 · GNL-8.2-T2); yayındaysa null. Kaldırılan kaydı başkaları
   * görmez, yalnız sahibi görür.
   */
  removalReason: string | null;
  /** Kaydın etiketleri, ada göre (tr) sıralı; etiketsiz kayıtta boş (42 · GNL-1.14-T3). */
  tags: string[];
};

/** Kayda ait bir görsel. Gerçekte özel bucket'tan imzalı URL ({ uri }) ile gelir. */
export type RecordImage = {
  id: string;
  source: { uri: string };
  /** entry-images bucket'ındaki yol; düzenlemede (31 · GNL-1.12-T2) görselin kayıtta kalıp kalmadığını söyler. */
  storagePath: string;
};

/** Kayıt detay ekranının ihtiyaç duyduğu alanlar (21 · GNL-1.10-T3). */
export type RecordDetail = RecordSummary & {
  /** Yazar satırı (ad, resim, squad); okunamazsa null ve satır gösterilmez (21 · GNL-1.10-T3). */
  author: RecordAuthor | null;
  /** Kaydın sahibi (gunluk.entries.user_id). "Düzenle" yalnız sahibine görünür (31 · GNL-1.12-T2, AC1). */
  ownerId: string;
  images: RecordImage[];
  /**
   * Kaydın bütün görselleri okunup imzalandı mı? Okunamayan ya da imzalanamayan görsel `images`'ta yoktur (detay yine
   * açılır). Düzenleme eksik listeyle açılmaz: update_entry listede olmayan görseli kayıttan çıkarıp siler.
   */
  imagesComplete: boolean;
  /** Kaydın sprinti (ortak.sprints.name); sprint yoksa ya da okunamadıysa null (23 · GNL-1.2-T4). */
  sprintName: string | null;
  /** Oturumdaki kişi; tepki çubuğu kendi tepkisini bununla bulur (07 · GNL-5.3-T2). */
  viewerId: string;
  /** Kaydın tepkileri; okunamazsa boş (detay yine açılır). */
  reactions: ReactionState;
  /** Kaydın başlığı (10 · GNL-1.1-T2); boş olabilir. */
  title: string | null;
  /** Biçimli bloklar (gunluk.entries.blocks, jsonb); yok ya da eski kayıtta null. Çözme: block-editor/blocks-json.ts. */
  blocks: unknown;
  /** Kaydın kazanımı (R · T-09); yoksa null. */
  gain: string | null;
};

/** İmleç tabanlı sayfalamanın bir sayfası. `nextCursor` null ise başka sayfa yoktur. */
export type RecordPage = {
  records: RecordSummary[];
  nextCursor: string | null;
};
