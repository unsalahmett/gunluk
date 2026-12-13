// Talep türü ve durum rozet renkleri (docs/tasarim/design-rules.md §2: "Talep türleri" ve "Durumlar" tabloları).
// Tür adı tablodan gelir; tasarımdaki adla eşleşmeyen tür "Diğer" renginde görünür.

export type BadgeColors = { background: string; color: string };

const TYPE_COLORS: Record<string, BadgeColors> = {
  'ekipman desteği': { background: '#E7EEFB', color: '#2F57A8' },
  'teknik destek': { background: '#E7EEFB', color: '#2F57A8' },
  'proje önerisi': { background: '#EFEAFE', color: '#5B3FB8' },
  'program ve mentorluk': { background: '#E0F4F1', color: '#11695E' },
  'mekân ve operasyon': { background: '#F7EAE3', color: '#8A4A2B' },
};

const OTHER_TYPE_COLORS: BadgeColors = { background: '#EDEFF4', color: '#4A5262' };

export function requestTypeColors(typeName: string): BadgeColors {
  return TYPE_COLORS[typeName.trim().toLocaleLowerCase('tr-TR')] ?? OTHER_TYPE_COLORS;
}

const OPEN_COLORS: BadgeColors = { background: '#E7EEFB', color: '#2F57A8' };
const CLAIMED_COLORS: BadgeColors = { background: '#FDEBCB', color: '#8A5300' };
const SOLVED_COLORS: BadgeColors = { background: '#E3F6F0', color: '#1F7A5E' };
const CANCELLED_COLORS: BadgeColors = { background: '#EDEFF4', color: '#4A5262' };

/** Çözüm kutusunun (kesik çizgili) rengi: "Çözüldü" rozetiyle aynı. */
export const RESOLUTION_COLORS = SOLVED_COLORS;

/** Durum kodu (gunluk.request_statuses.code) → rozet rengi. Tasarımda olmayan "Yanıtlandı" Üstlenildi gibi görünür. */
export function requestStatusColors(statusCode: string): BadgeColors {
  switch (statusCode) {
    case 'open':
      return OPEN_COLORS;
    case 'closed':
      return SOLVED_COLORS;
    case 'cancelled':
      return CANCELLED_COLORS;
    default:
      return CLAIMED_COLORS;
  }
}

/**
 * Ekranda görünen durum adı. Tasarımda kapanmış talep "Çözüldü" adını taşır (veritabanında "Kapandı");
 * diğer durumlar tablodaki adla görünür.
 */
export function requestStatusName(statusCode: string, tableLabel: string): string {
  return statusCode === 'closed' ? 'Çözüldü' : tableLabel;
}
