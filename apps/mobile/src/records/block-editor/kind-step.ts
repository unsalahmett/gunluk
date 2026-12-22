import type { PickableKind } from '../record-types';

// Yeni kaydın ilk adımı (revizyon task 12): üç tür, her birinde kısa açıklama ve formun üstünde türe özel soru.
// Metinler yerel prototip önerisidir; PO onayıyla değişebilir (yer tutucu ipuçları record-hints.ts'te, PO onaylı).
export const KIND_STEP: Record<PickableKind, { description: string; question: string }> = {
  interaction: {
    description: 'Biriyle konuştun, birlikte çalıştın ya da aklında kalan bir an oldu.',
    question: 'Bugün kiminle ne paylaştın?',
  },
  experience: {
    description: 'Yeni bir şey denedin, bir şey öğrendin ya da fark ettin.',
    question: 'Bugün ne denedin, ne öğrendin?',
  },
  work_done: {
    description: 'Üzerinde çalıştığın, bitirdiğin ya da ilerlettiğin bir iş.',
    question: 'Bugün neyi ilerlettin?',
  },
};
