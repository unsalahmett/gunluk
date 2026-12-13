import { Tabs } from 'expo-router/js-tabs';

import BottomNav from '../../feed/BottomNav';
import { GlassProvider } from '../../ui/glass/GlassTarget';

// Giriş yapmış kullanıcının ana ekranları (docs/tasarim/design-rules.md): Günlük (açılış), Akış, Taleplerim, Profil.
// Alt bar BottomNav'dır; ortada + yoktur: kayıt ve talep ekleme ekranların sağ üstündeki turuncu düğmeyle yapılır.
export default function SekmeDuzeni() {
  return (
    <GlassProvider>
      <Tabs
        tabBar={(props) => <BottomNav {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Günlük' }} />
        <Tabs.Screen name="feed" options={{ title: 'Akış' }} />
        <Tabs.Screen name="my-requests" options={{ title: 'Taleplerim' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
      </Tabs>
    </GlassProvider>
  );
}
