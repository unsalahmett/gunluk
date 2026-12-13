// Talebi gönderme akışı (GNL-2.1-T6): ekleri yükle, sonra `create_request`'i çağır.
// React Native'e bağımlı değildir; yükleme, silme ve çağrı dışarıdan verilir, böylece tek başına denenebilir.
//
// Neden bu sıra: `create_request` tek işlemdir ve ek satırlarını dosya yoluyla ekler; dosya talepten önce
// Storage'da bulunmalıdır (divizyon-veri docs/gunluk/talep-ekleri.md). Dosya yolu `<user_id>/<client_request_id>/<n>.<uzantı>`.
//
// Aynı talep iki kez oluşmaz (AC5): `client_request_id` form açılınca bir kez üretilir ve her denemede aynı
// gider; sunucu aynı kimliği ikinci kez görürse yeni kayıt açmaz, var olanı döner. Gönderim sürerken gelen
// ikinci çağrı yeni iş başlatmaz, sürenin sonucunu paylaşır.
//
// Ağ hatasında (AC7) yüklenmiş dosyalar saklanır: "Tekrar dene" yalnız eksik olanları yükler. Sunucu isteği
// reddederse (izin, kısıt) yeniden denemek işe yaramaz, yüklenen dosyalar hemen silinir; silinemezse
// saatlik temizlik işi bağlanmamış dosyaları 24 saat sonra siler.

import type { Audience } from '../audience';
import type { PickedAttachment } from '../attachments/attachment-types';
import type { ProjectProposal } from '../project-proposal';

/** offline = ağa ulaşılamadı (tekrar denenebilir); rejected = sunucu reddetti ya da beklenmeyen hata. */
export type SubmitFailure = 'offline' | 'rejected';

/** Başarıda talebin id'si (detay ekranı açılır, 33 · GNL-2.R1) ve takip numarası (bildirimde görünür). */
export type SubmitResult =
  | { ok: true; requestId: string; trackingNo: string }
  | { ok: false; failure: SubmitFailure };

export type SubmitInput = {
  clientRequestId: string;
  typeId: string;
  subtypeId: string | null;
  title: string;
  description: string;
  audience: Audience;
  // Yalnız proje önerisi türünde dolu (GNL-2.3-T2); `create_request`'in `p_project` parametresine gider.
  projectProposal: ProjectProposal | null;
  attachments: PickedAttachment[];
};

/** `create_request`'in `p_attachments` dizisindeki bir öğe. */
export type UploadedAttachment = {
  storage_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
};

export type SubmitDeps = {
  /** Oturumdaki kullanıcının kimliği; yoksa null. Dosya klasörü bununla başlar. */
  getUserId: () => Promise<string | null>;
  uploadFile: (file: {
    uri: string;
    path: string;
    mimeType: string;
  }) => Promise<{ ok: true } | { ok: false; failure: SubmitFailure }>;
  /** Yüklenmiş dosyaları siler; silinemezse fırlatır. */
  removeFiles: (paths: string[]) => Promise<void>;
  createRequest: (payload: {
    clientRequestId: string;
    typeId: string;
    subtypeId: string | null;
    title: string;
    description: string;
    audience: Audience;
    projectProposal: ProjectProposal | null;
    attachments: UploadedAttachment[];
  }) => Promise<SubmitResult>;
};

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/** Dosya yolunda Türkçe karakter ya da boşluk olmasın diye ad yerine sıra ve uzantı kullanılır. */
export function storagePath(userId: string, clientRequestId: string, seq: number, mimeType: string): string {
  const extension = EXTENSIONS[mimeType.toLowerCase()] ?? 'bin';
  return `${userId}/${clientRequestId}/${seq}.${extension}`;
}

/**
 * Bir talep formu için gönderici. Form açıkken tek örnek kullanılır: yüklenmiş dosyalar örnekte tutulur ve
 * "Tekrar dene" onları yeniden yüklemez.
 */
export function createRequestSubmitter(deps: SubmitDeps): (input: SubmitInput) => Promise<SubmitResult> {
  // Ek kimliği -> yüklenmiş dosya.
  const uploaded = new Map<string, UploadedAttachment>();
  // Ek kimliği -> dosya yolu. Yol ek ilk işlendiğinde atanır ve yükleme başarısız olsa da korunur: yükleme
  // sunucuda bitip yanıt telefona ulaşmadıysa aynı yola tekrar yüklemek "zaten var" döner ve başarı sayılır.
  // Sıra numarası hiç yeniden kullanılmaz: kaldırılan ekin yoluna başka dosya düşmesin.
  const paths = new Map<string, string>();
  let seq = 0;
  let running: Promise<SubmitResult> | null = null;

  async function discard(paths: string[]): Promise<void> {
    if (paths.length === 0) return;
    try {
      await deps.removeFiles(paths);
    } catch (error) {
      // Hata yutulmaz, kaydedilir; kalan dosyaları saatlik temizlik işi siler.
      console.error('Yüklenen ekler silinemedi', error);
    }
  }

  async function discardAll(): Promise<void> {
    const files = [...uploaded.values()].map((file) => file.storage_path);
    uploaded.clear();
    await discard(files);
  }

  async function run(input: SubmitInput): Promise<SubmitResult> {
    const userId = await deps.getUserId();
    if (userId === null) return { ok: false, failure: 'rejected' };

    // Forma bakıp çıkarılmış eklerin dosyaları artık gereksiz.
    const current = new Set(input.attachments.map((attachment) => attachment.id));
    const stale = [...uploaded.entries()].filter(([id]) => !current.has(id));
    for (const [id] of stale) {
      uploaded.delete(id);
      paths.delete(id);
    }
    await discard(stale.map(([, file]) => file.storage_path));

    for (const attachment of input.attachments) {
      if (uploaded.has(attachment.id)) continue;
      // Biçim ve boyut ekleme sırasında denetlenir (GNL-2.2-T3); burada eksikse gönderilmez.
      if (attachment.mimeType === null || attachment.size === null) {
        await discardAll();
        return { ok: false, failure: 'rejected' };
      }
      let path = paths.get(attachment.id);
      if (path === undefined) {
        seq += 1;
        path = storagePath(userId, input.clientRequestId, seq, attachment.mimeType);
        paths.set(attachment.id, path);
      }
      const result = await deps.uploadFile({ uri: attachment.uri, path, mimeType: attachment.mimeType });
      if (!result.ok) {
        if (result.failure === 'rejected') await discardAll();
        return result;
      }
      uploaded.set(attachment.id, {
        storage_path: path,
        file_name: attachment.name,
        mime_type: attachment.mimeType,
        size_bytes: attachment.size,
      });
    }

    const result = await deps.createRequest({
      clientRequestId: input.clientRequestId,
      typeId: input.typeId,
      subtypeId: input.subtypeId,
      title: input.title,
      description: input.description,
      audience: input.audience,
      projectProposal: input.projectProposal,
      attachments: input.attachments.map((attachment) => uploaded.get(attachment.id) as UploadedAttachment),
    });
    if (!result.ok && result.failure === 'rejected') await discardAll();
    return result;
  }

  return (input) => {
    // Gönderim sürerken gelen ikinci çağrı yeni iş başlatmaz (AC5).
    if (running !== null) return running;
    running = run(input).finally(() => {
      running = null;
    });
    return running;
  };
}
