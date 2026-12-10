import { Tabs } from 'expo-router/js-tabs';

import BottomNav from '../../feed/BottomNav';
import { RENK } from '../../giris/tema';

// Giriş yapmış kullanıcının ana ekranları: Akış (açılış), Takvim, Kayıtlarım, Profil. Alt menü BottomNav'dır (tasarım: "Ana menü");
// `+` düğmesi sekme değildir, kayıt oluşturma ekranını (create-record) üstte açar.
export default function SekmeDuzeni() {
  return (
    <Tabs
      tabBar={(props) => <BottomNav {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: RENK.zemin } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Akış' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Takvim' }} />
      <Tabs.Screen name="records" options={{ title: 'Kayıtlarım' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil' }} />
    </Tabs>
  );
}
