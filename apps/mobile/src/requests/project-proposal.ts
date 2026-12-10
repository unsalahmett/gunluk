// 22 · GNL-2.3-T3 · Proje önerisi alanlarını talep detayında göster.
// Dört alan divizyon-veri'deki gunluk.request_project_details tablosunda durur (GNL-2.3-T1,
// 20261208095000_gunluk_talep_sema.sql). Okuma kuralı veritabanında: talebi görebilen, alanlarını
// da görür (RLS "request_project_details: gorebilen okur"); burada ek filtre gerekmez.

import { supabase } from '../lib/supabase';

/**
 * Proje önerisi türünün kodu (gunluk.request_types.code; formda RequestType.code).
 * Tür id'si uuid'dir ve ortama göre değişir; türe özel davranış her zaman koda bakar.
 */
export const PROJECT_PROPOSAL_TYPE_CODE = 'project_proposal';

/** Proje önerisinin dört alanı. Dördü de zorunlu, en fazla 500 karakter (veritabanı kısıtı). */
export type ProjectProposal = {
  problem: string;
  targetAudience: string;
  whyNow: string;
  teamNeed: string;
};

/** Detayda gösterilen sıra ve başlıklar (AC4: alanlar kendi başlıklarıyla görünür). */
export const PROJECT_PROPOSAL_FIELDS: readonly { key: keyof ProjectProposal; title: string }[] = [
  { key: 'problem', title: 'Problem' },
  { key: 'targetAudience', title: 'Hedef kullanıcı' },
  { key: 'whyNow', title: 'Neden şimdi?' },
  { key: 'teamNeed', title: 'Ekip ihtiyacı' },
];

/** gunluk.request_project_details'ten okunan sütunlar. */
type ProjectProposalRow = {
  problem: string;
  target_audience: string;
  why_now: string;
  team_need: string;
};

const PROJECT_PROPOSAL_COLUMNS = 'problem, target_audience, why_now, team_need';

/** Bölüm yalnız proje önerisi türünde gösterilir ("Diğer türdeki taleplerde bu bölüm görünmesin"). */
export function isProjectProposal(requestTypeCode: string | null | undefined): boolean {
  return requestTypeCode === PROJECT_PROPOSAL_TYPE_CODE;
}

export function toProjectProposal(row: ProjectProposalRow): ProjectProposal {
  return {
    problem: row.problem,
    targetAudience: row.target_audience,
    whyNow: row.why_now,
    teamNeed: row.team_need,
  };
}

/**
 * Talebin proje önerisi alanlarını getirir. Satır yoksa (talep proje önerisi değilse) null döner.
 * Hata olursa fırlatır; detay ekranı (18 · GNL-2.6-T3) hata durumunu gösterir.
 */
export async function fetchProjectProposal(requestId: string): Promise<ProjectProposal | null> {
  const { data, error } = await supabase
    .schema('gunluk')
    .from('request_project_details')
    .select(PROJECT_PROPOSAL_COLUMNS)
    .eq('request_id', requestId)
    .maybeSingle<ProjectProposalRow>();

  if (error) {
    throw error;
  }
  return data ? toProjectProposal(data) : null;
}

// 16 · GNL-2.3-T2 · Talep formundaki proje önerisi alanları.

/** Her alan en fazla 500 karakter (AC2; veritabanında request_project_details kısıtıyla aynı). */
export const PROJECT_PROPOSAL_MAX_LENGTH = 500;

/** Formun başlangıç değeri: dört alan boş. */
export const EMPTY_PROJECT_PROPOSAL: ProjectProposal = {
  problem: '',
  targetAudience: '',
  whyNow: '',
  teamNeed: '',
};

/** Dört alan da dolu mu? Yalnız boşluktan oluşan alan boş sayılır (AC2: dördü zorunlu). */
export function isProjectProposalComplete(proposal: ProjectProposal): boolean {
  return PROJECT_PROPOSAL_FIELDS.every((field) => proposal[field.key].trim().length > 0);
}

/**
 * Formdan gönderilecek proje alanları. Tür proje önerisi değilse null döner: alanlara yazılmış
 * bir şey olsa bile gönderilmez ("Başka bir tür seçilince alanlar gönderilmesin").
 * Veritabanı da yalnız proje önerisi türünde bu alanları kabul eder (create_request).
 */
export function projectProposalToSend(
  requestTypeCode: string | null | undefined,
  proposal: ProjectProposal,
): ProjectProposal | null {
  if (!isProjectProposal(requestTypeCode)) {
    return null;
  }
  return trimProjectProposal(proposal);
}

/** Dört alanın baştaki ve sondaki boşlukları atılır (yeni talep ve düzenleme, GNL-2.4-T2, aynı kuralı kullanır). */
export function trimProjectProposal(proposal: ProjectProposal): ProjectProposal {
  return {
    problem: proposal.problem.trim(),
    targetAudience: proposal.targetAudience.trim(),
    whyNow: proposal.whyNow.trim(),
    teamNeed: proposal.teamNeed.trim(),
  };
}

/** gunluk.create_request'in p_project parametresi (kaydetme işlemi, GNL-2.1-T6, bunu kullanır). */
export function toProjectProposalParam(proposal: ProjectProposal): Record<string, string> {
  return {
    problem: proposal.problem,
    target_audience: proposal.targetAudience,
    why_now: proposal.whyNow,
    team_need: proposal.teamNeed,
  };
}
