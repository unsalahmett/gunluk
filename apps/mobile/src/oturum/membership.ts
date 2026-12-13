// Üyelik durumu (etkin / pasif). Tek kaynak ortak.users.is_active (divizyon-veri T-19.1, Selçuk TL kararı 10 Aralık):
// programdan ayrılan kişi silinmez, pasife alınır. Oturum açan herkes ortak.users'ı okuyabilir.
// Burada yalnız arayüzün neyi göstereceğine karar verilir; yeni kaydı asıl reddeden veritabanıdır (04 · GNL-4.2-T1).
// Aynı kontrolü Akış ve tepki tarafı (GNL-5.1-T5) da kullanabilir.

import { useEffect, useState } from 'react';

import { supabase } from '../lib/supabase';
import { useOturum } from './OturumSaglayici';

export type MembershipStatus = 'loading' | 'active' | 'passive';

// Aynı oturumda her ekran ayrı sorgu atmasın diye kişi başına tek istek tutulur.
const cache = new Map<string, Promise<boolean>>();

/** Kişi etkin mi? Okunamazsa fırlatır. */
export async function fetchIsActive(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .schema('ortak')
    .from('users')
    .select('is_active')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    throw new Error(`Üyelik durumu okunamadı: ${error.message}`);
  }
  // Satır yoksa (beklenmez) kişi etkin sayılır; kayıt izni zaten has_permission ve veritabanı kuralıyla denetlenir.
  return data?.is_active !== false;
}

function cachedIsActive(userId: string): Promise<boolean> {
  let pending = cache.get(userId);
  if (!pending) {
    pending = fetchIsActive(userId);
    // Hata önbellekte kalmasın; bir sonraki ekran yeniden denesin.
    pending.catch(() => cache.delete(userId));
    cache.set(userId, pending);
  }
  return pending;
}

/**
 * Oturumdaki kişinin üyelik durumu. Okunamazsa kişi etkin sayılır: arayüz yanlışlıkla düğme gizlemesin,
 * pasif kişinin kaydını veritabanı yine reddeder.
 * Örnek: `const membership = useMembership(); if (membership === 'passive') ...`
 */
export function useMembership(): MembershipStatus {
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  // Sonuç hangi kişi için okunduysa onunla birlikte tutulur; kişi değişince eski sonuç kullanılmaz.
  const [result, setResult] = useState<{ userId: string; status: MembershipStatus } | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    cachedIsActive(userId)
      .then((active) => {
        if (!cancelled) setResult({ userId, status: active ? 'active' : 'passive' });
      })
      .catch((error: unknown) => {
        console.error('Üyelik durumu okunamadı', error);
        if (!cancelled) setResult({ userId, status: 'active' });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return result && result.userId === userId ? result.status : 'loading';
}
