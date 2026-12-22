import AsyncStorage from '@react-native-async-storage/async-storage';
import { File } from 'expo-file-system';

import { RECORD_KINDS } from '../record-types';
import { fromStoredBlocks, toStoredBlocks } from './blocks-json';
import { draftHasContent, parseDraft, serializeDraft, type Draft } from './draft-data';

// R · T-06 (PO kararı, 21 Aralık): yeni kayıt taslağı yalnız bu telefonda durur, veritabanına yazılmaz.
// Kişi başına tek taslak: yenisi eskisinin üstüne yazılır. Anahtar kişiye özeldir; aynı telefonda başka hesap görmez.
// Görseller kopyalanmaz: önbellekteki dosyası silinen görsel taslakta görünmez.

const keyOf = (userId: string) => `editor.draft.v1.${userId}`;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/** Taslak değişince (saklandı, silindi) haber verir; Bugün kartı kendini tazeler. */
export function onDraftChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function imageExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch (error) {
    console.error('Taslaktaki görsel dosyası okunamadı', error);
    return false;
  }
}

/** Kişinin taslağı; yoksa, okunamayacak kadar bozuksa ya da geriye içerik kalmadıysa null. */
export async function loadDraft(userId: string): Promise<Draft | null> {
  const raw = await AsyncStorage.getItem(keyOf(userId));
  if (raw === null) return null;
  const draft = parseDraft(raw, { fromStoredBlocks, kinds: RECORD_KINDS, imageExists });
  if (draft === null) console.error('Taslak okunamadı: biçimi tanınmıyor');
  return draft !== null && draftHasContent(draft) ? draft : null;
}

export async function saveDraft(userId: string, draft: Draft): Promise<void> {
  await AsyncStorage.setItem(keyOf(userId), serializeDraft(draft, toStoredBlocks));
  notify();
}

export async function clearDraft(userId: string): Promise<void> {
  await AsyncStorage.removeItem(keyOf(userId));
  notify();
}
