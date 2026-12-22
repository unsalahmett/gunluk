import { Tabs } from 'expo-router/js-tabs';

import BottomNav from '../../feed/BottomNav';
import { GlassProvider } from '../../ui/glass/GlassTarget';

// Giriş yapmış kullanıcının ana ekranları: Bugün (açılış), Akış, + (yeni kayıt), Topluluk, Stüdyo (20 Aralık revizesi).
// Anlık Akış, Topluluk'un içindeki sekme yerine alt menüde kendi sekmesi (revizyon kararı).
// Profil menüde yok, sağ üstten açılır (revizyon 03). Talepler Profil altına taşındı (revizyon 20); eski
// my-requests rotası yeni sayfaya yönlendirir.
export default function SekmeDuzeni() {
  return (
    <GlassProvider>
      <Tabs
        tabBar={(props) => <BottomNav {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Bugün' }} />
        <Tabs.Screen name="live" options={{ title: 'Akış' }} />
        <Tabs.Screen name="feed" options={{ title: 'Topluluk' }} />
        <Tabs.Screen name="studio" options={{ title: 'Stüdyo' }} />
        <Tabs.Screen name="my-requests" options={{ title: 'Talepler' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
      </Tabs>
    </GlassProvider>
  );
}
