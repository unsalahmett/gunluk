// attachment-update.ts'in gerçek bağımlılıkları: Supabase (request_attachments) ve talep gönderme akışının
// yükleme ve silme fonksiyonları (#95). Ayrı dosya: mantık dosyası Supabase'e bağlı kalmadan denenebilsin.

import { supabase } from '../lib/supabase';
import type { AttachmentUpdateDeps } from './attachment-update';
import { removeAttachmentFiles, uploadAttachment } from './submit/upload-attachment';

export const supabaseAttachmentDeps: AttachmentUpdateDeps = {
  async getUserId() {
    const { data } = await supabase.auth.getSession();
    return data.session?.user.id ?? null;
  },
  async deleteRows(requestId, ids) {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('request_attachments')
      .delete()
      .eq('request_id', requestId)
      .in('id', ids)
      .select('id');
    if (error) return { error };
    return { ids: (data ?? []).map((row: { id: string }) => row.id) };
  },
  uploadFile: uploadAttachment,
  async insertRows(requestId, rows) {
    const { error } = await supabase
      .schema('gunluk')
      .from('request_attachments')
      .insert(rows.map((row) => ({ request_id: requestId, ...row })));
    if (error) return { error };
    return { ok: true };
  },
  removeFiles: removeAttachmentFiles,
};
