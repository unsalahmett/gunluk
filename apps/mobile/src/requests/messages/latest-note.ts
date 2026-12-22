// CU-z8r3fee5bw · "Sorumlunun notu": talebin mesajlarından gösterilecek son notu seçer.
//
// Saf fonksiyon (React Native ve Supabase importu yok); birim testi latest-note.test.ts.
// Not: talep sahibi dışındaki birinin (sender_role ≠ owner) yazdığı, çözüm olarak işaretlenmemiş SON mesaj.
// Çözüm mesajı not olarak dönmez; çözümü durum kutusundaki Çözüm bölümü gösterir (RequestResolutions).

// Talep sahibinin mesajında veritabanı tetikleyicisinin yazdığı sender_role
// (request_messages_before_insert). Etiketi sender-role.ts'te.
const OWNER_SENDER_ROLE = 'owner';

export type NoteCandidate = {
  id: string;
  senderRole: string;
  isResolution: boolean;
  // ISO 8601 (sunucunun yazdığı created_at)
  createdAt: string;
};

export type NoteSelection<T> =
  // Çözüm olmayan son sorumlu mesajı.
  | { kind: 'note'; message: T }
  // Not yok ama çözüm var: not bölümü çizilmez, çözüm Çözüm bölümünde görünür.
  | { kind: 'resolution-only' }
  // Ne not ne çözüm var: "Henüz yanıt yok".
  | { kind: 'empty' };

/** a, b'den daha yeniyse true. Zaman eşitse büyük id daha yeni sayılır (sorgu sırasıyla aynı). */
function isNewer(a: NoteCandidate, b: NoteCandidate): boolean {
  const diff = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (diff !== 0) return diff > 0;
  return a.id > b.id;
}

/** Mesajlardan gösterilecek notu seçer. Girdinin sırasına güvenmez. */
export function selectLatestNote<T extends NoteCandidate>(messages: readonly T[]): NoteSelection<T> {
  let latest: T | null = null;
  let hasResolution = false;
  for (const message of messages) {
    if (message.isResolution) {
      hasResolution = true;
      continue;
    }
    if (message.senderRole === OWNER_SENDER_ROLE) continue;
    if (latest === null || isNewer(message, latest)) latest = message;
  }
  if (latest !== null) return { kind: 'note', message: latest };
  return hasResolution ? { kind: 'resolution-only' } : { kind: 'empty' };
}
