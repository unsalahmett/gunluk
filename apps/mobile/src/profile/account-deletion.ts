import { uuid } from 'expo-modules-core';

import { supabase } from '../lib/supabase';
import { createRequestRpc } from '../requests/submit/create-request-rpc';

/** Hesap silme talebinin açıldığı tür; id ortama göre değiştiği için koddan bulunur. */
const DELETION_TYPE_CODE = 'support';

export type AccountDeletionResult = { ok: true } | { ok: false };

/**
 * Ayarlar → "Hesabımı sil". Ayrı backend olmadığı ve kullanıcıyı silmek gizli anahtar istediği için hesap istemciden
 * silinmez; program ekibine "Destek" türünde bir talep açılır, ekip hesabı ve kayıtları panelden siler.
 * Talep yalnız sorumlulara görünür (responsible_only).
 */
export async function requestAccountDeletion(email: string): Promise<AccountDeletionResult> {
  try {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('request_types')
      .select('id')
      .eq('code', DELETION_TYPE_CODE)
      .maybeSingle();
    if (error || data === null) {
      console.error('Hesap silme talebi için tür bulunamadı', error);
      return { ok: false };
    }
    const result = await createRequestRpc({
      clientRequestId: uuid.v4(),
      typeId: data.id,
      subtypeId: null,
      title: 'Hesap silme talebi',
      description: `${email} hesabının ve bu hesaba ait günlük kayıtlarının silinmesini istiyorum. (Uygulama içinden, Ayarlar → Hesabımı sil ile gönderildi.)`,
      audience: 'responsible_only',
      projectProposal: null,
      attachments: [],
    });
    return result.ok ? { ok: true } : { ok: false };
  } catch (error: unknown) {
    console.error('Hesap silme talebi gönderilemedi', error);
    return { ok: false };
  }
}
