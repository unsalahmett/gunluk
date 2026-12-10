// 19 · GNL-2.4-T2 (AC1) · Talep düzenlemede ekler: kaldırılan ekler talepten çıkar, yeni ekler yüklenip bağlanır.
// Kural veritabanında (divizyon-veri #112): talep sahibi, ilk yanıta kadar talebin kendi eklerini ekler ve kaldırır
// ("request_attachments: sahibi ilk yanita kadar ekler / kaldirir", can_edit_request). Sayı, boyut, biçim ve dosyanın
// sahibin klasöründe olması tetikleyicide (request_attachments_check).
//
// Sıra:
//   1. Kaldırılan eklerin satırları silinir. Önce bu: ek sayısı sınırı mevcut + yeni toplamına uygulanır.
//   2. Yeni dosyalar yüklenir (talep gönderme akışıyla aynı fonksiyon, #95). Yol <user_id>/<client_request_id>/<n>.<uzantı>.
//   3. Yeni ek satırları eklenir.
//   4. Kaldırılan eklerin dosyaları Storage'dan silinir (bağlantısı kalktığı için yükleyen silebilir). Silinemezse
//      saatlik temizlik siler; kullanıcıya hata gösterilmez.
// İstemciden tek işlemde yazılamaz. "Tekrar dene"de biten adımlar tekrarlanmaz: silinen satırlar, yüklenen dosyalar
// ve eklenen satırlar bu örnekte tutulur. Bu yüzden ekran açıkken tek örnek kullanılır.
//
// Sıra numarası: kaldırılan bir ekin dosyası Storage'da bir süre kalabilir. Yeni ek aynı yola yüklenirse yükleme
// "zaten var" döner ve başarı sayılır; eski dosya yeni ek gibi bağlanırdı. Bu yüzden numaralar zamana dayalı bir
// başlangıçtan verilir ve hiç yeniden kullanılmaz.

import type { PickedAttachment } from './attachments/attachment-types';
import type { RequestAttachment } from './attachments/request-attachments-query';
import { storagePath, type UploadedAttachment } from './submit/submit-request';

export type AttachmentChanges = {
  /** Talepten çıkarılacak mevcut ekler. */
  removed: RequestAttachment[];
  /** Formda yeni seçilen ekler (cihazdaki dosyalar). */
  added: PickedAttachment[];
};

/**
 * updated: kaydedildi. notEditable: kural reddetti (ekran açıkken ilk yanıt geldi, talep kapandı).
 * failed: ağ hatası (offline, tekrar denenebilir) ya da sunucu reddi (rejected: sınır, biçim, beklenmeyen hata).
 */
export type AttachmentUpdateResult =
  | { status: 'updated' }
  | { status: 'notEditable' }
  | { status: 'failed'; failure: 'offline' | 'rejected' };

/** Veritabanı hata kodları: RLS reddi ve tetikleyici kısıtı. */
const RLS_DENIED = '42501';

export type AttachmentUpdateDeps = {
  getUserId: () => Promise<string | null>;
  /** request_attachments satırlarını siler; silinen satırların kimliklerini döner. */
  deleteRows: (requestId: string, ids: string[]) => Promise<{ ids: string[] } | { error: { code?: string | null } }>;
  uploadFile: (file: {
    uri: string;
    path: string;
    mimeType: string;
  }) => Promise<{ ok: true } | { ok: false; failure: 'offline' | 'rejected' }>;
  /** request_attachments satırlarını ekler. */
  insertRows: (
    requestId: string,
    rows: UploadedAttachment[],
  ) => Promise<{ ok: true } | { error: { code?: string | null } }>;
  /** Bağlantısı kalkmış dosyaları siler; silinemezse fırlatır. */
  removeFiles: (paths: string[]) => Promise<void>;
  /** Sıra numarası başlangıcı; varsayılan zaman. Testte sabit verilir. */
  now?: () => number;
};

/** Ağ hatası mı? PostgREST ağa ulaşamayınca kodsuz hata döner. */
function failureOf(error: { code?: string | null }): 'offline' | 'rejected' {
  return error.code ? 'rejected' : 'offline';
}

/** Bir düzenleme ekranı için ek güncelleyici. Ekran açıkken tek örnek kullanılır (biten adımlar tutulur). */
export function createAttachmentUpdater(
  requestId: string,
  clientRequestId: string,
  deps: AttachmentUpdateDeps,
): (changes: AttachmentChanges) => Promise<AttachmentUpdateResult> {
  const removedRows = new Set<string>(); // satırı silinmiş ek kimlikleri
  const uploaded = new Map<string, UploadedAttachment>(); // seçilen ek kimliği -> yüklenmiş dosya
  const paths = new Map<string, string>(); // seçilen ek kimliği -> dosya yolu (ilk atamada sabitlenir)
  const inserted = new Set<string>(); // satırı eklenmiş seçilen ek kimlikleri
  const seqBase = (deps.now ?? Date.now)();
  let seq = 0;

  return async function update(changes: AttachmentChanges): Promise<AttachmentUpdateResult> {
    const userId = await deps.getUserId();
    if (userId === null) return { status: 'failed', failure: 'rejected' };

    // Önceki denemede yüklenip sonra formdan çıkarılan yeni eklerin dosyaları artık gereksiz (bağlanmadılar).
    const current = new Set(changes.added.map((a) => a.id));
    const stale = [...uploaded.entries()].filter(([id]) => !current.has(id) && !inserted.has(id));
    for (const [id] of stale) {
      uploaded.delete(id);
      paths.delete(id);
    }
    if (stale.length > 0) {
      deps.removeFiles(stale.map(([, file]) => file.storage_path)).catch((error: unknown) =>
        console.error('Formdan çıkarılan eklerin dosyaları silinemedi', error),
      );
    }

    // 1. Kaldırılan eklerin satırları
    const toDelete = changes.removed.map((a) => a.id).filter((id) => !removedRows.has(id));
    if (toDelete.length > 0) {
      const result = await deps.deleteRows(requestId, toDelete);
      if ('error' in result) return { status: 'failed', failure: failureOf(result.error) };
      result.ids.forEach((id) => removedRows.add(id));
      // RLS silemediği satırda hata vermez, satırı atlar: kural reddetti.
      if (result.ids.length < toDelete.length) return { status: 'notEditable' };
    }

    // 2. Yeni dosyaların yüklenmesi
    for (const attachment of changes.added) {
      if (uploaded.has(attachment.id)) continue;
      // Biçim ve boyut seçerken denetlenir (AttachmentPicker); eksikse gönderilmez.
      if (attachment.mimeType === null || attachment.size === null) {
        return { status: 'failed', failure: 'rejected' };
      }
      let path = paths.get(attachment.id);
      if (path === undefined) {
        seq += 1;
        path = storagePath(userId, clientRequestId, seqBase + seq, attachment.mimeType);
        paths.set(attachment.id, path);
      }
      const result = await deps.uploadFile({ uri: attachment.uri, path, mimeType: attachment.mimeType });
      if (!result.ok) return { status: 'failed', failure: result.failure };
      uploaded.set(attachment.id, {
        storage_path: path,
        file_name: attachment.name,
        mime_type: attachment.mimeType,
        size_bytes: attachment.size,
      });
    }

    // 3. Yeni ek satırları
    const toInsert = changes.added.filter((a) => !inserted.has(a.id));
    if (toInsert.length > 0) {
      const rows = toInsert.map((a) => uploaded.get(a.id)).filter((row): row is UploadedAttachment => !!row);
      const result = await deps.insertRows(requestId, rows);
      if ('error' in result) {
        // Ekleme politikası reddederse Postgres hata verir (42501): ilk yanıt geldi ya da talep kapandı.
        if (result.error.code === RLS_DENIED) return { status: 'notEditable' };
        return { status: 'failed', failure: failureOf(result.error) };
      }
      toInsert.forEach((a) => inserted.add(a.id));
    }

    // 4. Kaldırılan eklerin dosyaları (en iyi çaba)
    const removedPaths = changes.removed.filter((a) => removedRows.has(a.id)).map((a) => a.storagePath);
    if (removedPaths.length > 0) {
      deps.removeFiles(removedPaths).catch((error: unknown) =>
        console.error('Talepten çıkarılan eklerin dosyaları silinemedi', error),
      );
    }

    return { status: 'updated' };
  };
}
