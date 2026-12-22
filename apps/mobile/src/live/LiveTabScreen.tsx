import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import LiveFeedPage from '../feed/LiveFeedPage';
import ScreenHeader from '../ui/ScreenHeader';
import TabScene from '../ui/TabScene';

// Anlık Akış sekmesi (revizyon kararı): alt menüde Topluluk'tan ayrı, kendi sekmesi. Başlık satırı Topluluk ve
// Stüdyo ile aynı (büyük başlık, sağda zil ve profil); altında paylaşım kartı, gün seçici ve günün paylaşımları.
export default function LiveTabScreen() {
  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.header}>
          <ScreenHeader title="Akış" />
        </View>
        <LiveFeedPage />
      </SafeAreaView>
    </TabScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
});
