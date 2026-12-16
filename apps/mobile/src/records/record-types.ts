// GEÇİCİ TİPLER: veritabanından üretilen tipler @gunluk/shared'e gelince (T35) bu dosya onlara bağlanır.
// Değerler divizyon-veri migration'larından: gunluk.entry_kind (20261208130200_gunluk_kayit; interaction ve memory
// 20261209282200_gunluk_kayit_turu ile eklendi, divizyon-veri #84).
// Görünürlük yok: PO revizyonu (6 Aralık, GNL-1.8) ile kişi/squad kapsamı kaldırıldı, programa kayıtlı
// herkes her kaydı görür; kartta kapsam etiketi gösterilmez.
// Kod adları İngilizce olduğu için veritabanı değerleri olduğu gibi kullanılır; ekrandaki Türkçe
// etiketler ayrı bir haritada durur.


import type { ReactionState } from '../reactions/reaction-state';

/** Yapılan iş, Deneyim, Etkileşim, Anı, Öğrenme. Sıra veritabanındaki gibi (GNL-1.3). */
export const RECORD_KINDS = ['work_done', 'experience', 'interaction', 'memory', 'learning'] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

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
};

/** İmleç tabanlı sayfalamanın bir sayfası. `nextCursor` null ise başka sayfa yoktur. */
export type RecordPage = {
  records: RecordSummary[];
  nextCursor: string | null;
};
