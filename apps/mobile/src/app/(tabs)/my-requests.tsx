import { Redirect } from 'expo-router';

// 34 · GNL-2.R2: Talepler alt menüden çıktı, Profil altındaki sayfaya taşındı; eski bağlantılar yeni sayfaya gider.
export default function OldRequestsTab() {
  return <Redirect href="/requests" />;
}
