import { supabase } from '../../lib/supabase';
import { createRequestRpc } from './create-request-rpc';
import { createRequestSubmitter } from './submit-request';
import { removeAttachmentFiles, uploadAttachment } from './upload-attachment';

/** Gerçek bağımlılıklarla bir talep göndericisi; talep formu açık kaldığı sürece tek örnek kullanılır. */
export function createDeviceRequestSubmitter() {
  return createRequestSubmitter({
    getUserId: async () => (await supabase.auth.getSession()).data.session?.user.id ?? null,
    uploadFile: uploadAttachment,
    removeFiles: removeAttachmentFiles,
    createRequest: createRequestRpc,
  });
}
