import { supabase } from '../../lib/supabase';
import type { Audience } from '../audience';
import { toProjectProposalParam, type ProjectProposal } from '../project-proposal';
import type { SubmitFailure, SubmitResult, UploadedAttachment } from './submit-request';

type Payload = {
  clientRequestId: string;
  typeId: string;
  subtypeId: string | null;
  title: string;
  description: string;
  audience: Audience;
  projectProposal: ProjectProposal | null;
  attachments: UploadedAttachment[];
};

/**
 * Talebi `gunluk.create_request` ile yazar (GNL-2.1-T3). Takip numarası, sahip ve tarih sunucudan gelir;
 * istemci göndermez. Proje önerisi türünde dört alan `p_project` ile aynı işlemde yazılır (GNL-2.3-T2).
 */
export async function createRequestRpc(payload: Payload): Promise<SubmitResult> {
  try {
    const { data, error, status } = await supabase.schema('gunluk').rpc('create_request', {
      p_client_request_id: payload.clientRequestId,
      p_type_id: payload.typeId,
      p_subtype_id: payload.subtypeId,
      p_title: payload.title,
      p_description: payload.description,
      p_audience: payload.audience,
      p_project: payload.projectProposal === null ? null : toProjectProposalParam(payload.projectProposal),
      p_attachments: payload.attachments,
    });
    if (error) {
      // Hata yutulmaz, kaydedilir; kullanıcıya iç ayrıntı (SQL, kod) gösterilmez.
      console.error('Talep gönderilemedi', error);
      return { ok: false, failure: classifyFailure(status, error.code) };
    }
    // create_request talebin satırını döner (gunluk.requests): id detay ekranı, tracking_no bildirim içindir.
    const trackingNo = readTrackingNo(data);
    const requestId = readRequestId(data);
    if (trackingNo === null || requestId === null) {
      console.error('create_request talep id\'si ya da takip numarası döndürmedi');
      return { ok: false, failure: 'rejected' };
    }
    return { ok: true, requestId, trackingNo };
  } catch (error: unknown) {
    console.error('Talep gönderilirken beklenmeyen hata', error);
    return { ok: false, failure: 'rejected' };
  }
}

/** İstek sunucuya ulaşamadıysa PostgREST `status: 0` ve boş kod döner; reddin her zaman bir kodu vardır. */
export function classifyFailure(status: number, code: string | null | undefined): SubmitFailure {
  return status === 0 || !code ? 'offline' : 'rejected';
}

function readRequestId(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const value = (data as { id?: unknown }).id;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function readTrackingNo(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const value = (data as { tracking_no?: unknown }).tracking_no;
  if (typeof value === 'string' && value.length > 0) return value;
  if (typeof value === 'number') return String(value);
  return null;
}
