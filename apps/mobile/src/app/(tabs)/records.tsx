import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RENK } from '../../giris/tema';
import { useMembership } from '../../oturum/membership';
import { useOturum } from '../../oturum/OturumSaglayici';
import MyRecordsScreen from '../../records/MyRecordsScreen';
import PassiveNotice from '../../records/PassiveNotice';
import { RECORD_BACKGROUND } from '../../records/ScreenHeader';

// Kayıtlar sekmesi: Kayıtlarım listesi (20 · GNL-1.10-T2). Alt menüdeki sekme olduğu için geri oku yoktur.
// Boş durumdaki "Kayıt oluştur" kayıt formunu açar (10 · GNL-1.1-T2, #48).
// 04 · GNL-4.2-T1: pasif katılımcı eski kayıtlarını görür, detay ve filtre çalışır; "Kayıt oluştur" yok (AC2),
// ilk açılışta bir kez bilgi çıkar (AC4). Durum okunurken düğme gösterilmez, sonradan kaybolmasın.
export default function RecordsTab() {
  const { kullanici } = useOturum();
  const membership = useMembership();
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <Text style={styles.title} accessibilityRole="header">
        Kayıtlarım
      </Text>
      {membership === 'passive' && kullanici ? <PassiveNotice userId={kullanici.id} /> : null}
      <MyRecordsScreen
        onSelectRecord={(record) =>
          router.push({ pathname: '/my-records/[id]', params: { id: record.id } })
        }
        onCreateRecord={membership === 'active' ? () => router.push('/create-record') : undefined}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: RECORD_BACKGROUND,
  },
  title: {
    paddingHorizontal: 16,
    paddingTop: 12,
    fontSize: 24,
    fontWeight: '700',
    color: RENK.metin,
  },
});
