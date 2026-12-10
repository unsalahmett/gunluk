// 19 · GNL-2.4-T2 · Talebi düzenleme: başlık, açıklama ve proje önerisi alanlarını günceller.
// Kim, ne zaman düzenleyebilir kuralı veritabanında (divizyon-veri #112, gunluk.can_edit_request):
// yalnız talep sahibi, talep Açık ya da Üstlenildi iken ve ilk yanıt gelmeden. İki politika bu fonksiyona bağlı:
//   "requests: sahibi ilk yanita kadar gunceller" (istemcinin yazabildiği kolonlar yalnız title ve description) ve
//   "request_project_details: sahibi ilk yanita kadar gunceller" (dört alan; AC4).
// Kural burada kopyalanmaz: ekranı atlayan istek de reddedilir.
//
// Ekler attachment-update.ts'te (kaldırma ve ekleme); ekran önce bunu, sonra ekleri yazar.

import { supabase } from '../lib/supabase';
import type { ProjectProposal } from './project-proposal';

/** Yalnız değişen kısımlar verilir; verilmeyen kısma yazılmaz. */
export type RequestChanges = {
  /** Başlık ve açıklama; ikisi birlikte yazılır. */
  text?: { title: string; description: string };
  /** Proje önerisinin dört alanı (yalnız proje önerisi türünde). */
  projectProposal?: ProjectProposal;
};

/**
 * updated: kaydedildi. notEditable: kural reddetti (ekran açıkken ilk yanıt geldi, talep kapandı ya da sahibi
 * değil); RLS bu durumda hata vermez, hiçbir satırı güncellemez.
 */
export type UpdateRequestResult = 'updated' | 'notEditable';

/**
 * Değişiklikleri yazar. Ağ ya da veritabanı hatasında fırlatır.
 *
 * Başlık ve proje alanları iki ayrı tabloda; istemciden tek işlemde yazılamaz. İlk yazma başarılı olup ikincisi
 * hata verirse ekran formu açık tutar ve "tekrar dene" der; aynı değerlerle tekrar yazmak zararsızdır.
 * Çok nadir bir durum: başlık yazıldıktan hemen sonra talebe ilk yanıt gelirse proje alanları yazılmaz (notEditable)
 * ama başlık değişmiş kalır. İkisini tek işlemde yazan bir veritabanı fonksiyonu bunu tamamen kapatır.
 */
export async function updateRequest(requestId: string, changes: RequestChanges): Promise<UpdateRequestResult> {
  if (changes.text) {
    const { data, error } = await supabase
      .schema('gunluk')
      .from('requests')
      .update({ title: changes.text.title, description: changes.text.description })
      .eq('id', requestId)
      .select('id');

    if (error) {
      throw error;
    }
    if (data.length === 0) {
      return 'notEditable';
    }
  }

  if (changes.projectProposal) {
    const proposal = changes.projectProposal;
    const { data, error } = await supabase
      .schema('gunluk')
      .from('request_project_details')
      .update({
        problem: proposal.problem,
        target_audience: proposal.targetAudience,
        why_now: proposal.whyNow,
        team_need: proposal.teamNeed,
      })
      .eq('request_id', requestId)
      .select('request_id');

    if (error) {
      throw error;
    }
    if (data.length === 0) {
      return 'notEditable';
    }
  }

  return 'updated';
}

/**
 * Talebin client_request_id'si (19 · GNL-2.4-T2): düzenlemede eklenen dosyalar talebin kendi klasörüne
 * (<user_id>/<client_request_id>/) yüklenir. Satır görünmezse null. Ağ ya da veritabanı hatasında fırlatır.
 */
export async function fetchClientRequestId(requestId: string): Promise<string | null> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('requests')
    .select('client_request_id')
    .eq('id', requestId)
    .maybeSingle<{ client_request_id: string }>();
  if (error) {
    throw error;
  }
  return data?.client_request_id ?? null;
}
