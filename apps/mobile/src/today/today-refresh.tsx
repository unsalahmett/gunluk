import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';

import { useAsyncData } from '../lib/use-async-data';

// Bugün ekranında aşağı çekip yenileme: ekran bir sayaç artırır, her bölüm kendi verisini yeniden yükler.
// Bölümler birbirini beklemez; biri hata verirse diğerleri çalışmaya devam eder (revizyon task 04).
const RefreshTokenContext = createContext(0);

export function TodayRefreshProvider({ token, children }: { token: number; children: ReactNode }) {
  return <RefreshTokenContext.Provider value={token}>{children}</RefreshTokenContext.Provider>;
}

/** Bir Bugün bölümünün verisi: `useAsyncData` gibi, ekran yenilenince de yeniden yüklenir. */
export function useSectionData<T>(load: () => Promise<T>) {
  const token = useContext(RefreshTokenContext);
  const result = useAsyncData(load);
  const { reload } = result;
  const seen = useRef(token);
  useEffect(() => {
    if (seen.current === token) return;
    seen.current = token;
    reload();
  }, [token, reload]);
  return result;
}
