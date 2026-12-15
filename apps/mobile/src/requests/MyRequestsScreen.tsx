import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import GlassButton from '../ui/glass/GlassButton';
import Icon from '../ui/Icon';
import ScreenHeader from '../ui/ScreenHeader';
import TabScene from '../ui/TabScene';
import MyRequestsPanel from './MyRequestsPanel';

/**
 * TALEPLER (alt bar sekmesi, docs/tasarim/design-rules.md §8; 34 · GNL-2.R2, önceden "Taleplerim"): başlık solda,
 * altında "X talep · Y açık", ana eylem "Talep oluştur" sağ üstte turuncu cam düğme. Arama, filtre düğmeleri ve
 * liste MyRequestsPanel'dedir. Dosya ve rota adları (my-requests) değişmedi.
 */
export default function MyRequestsScreen() {
  const [summary, setSummary] = useState<string | null>(null);
  return (
    <TabScene>
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.titleRow}>
          <ScreenHeader
            title="Talepler"
            subtitle={summary ?? undefined}
            right={
              <GlassButton
                testID="create-request-button"
                label="Talep oluştur"
                height={48}
                onPress={() => router.push('/requests/new')}
                icon={<Icon name="plus" color={RENK.turuncuUstu} size={20} />}
                style={styles.create}
              />
            }
          />
        </View>
        <MyRequestsPanel onSummary={setSummary} />
      </SafeAreaView>
    </TabScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  titleRow: { paddingHorizontal: 16, paddingTop: 16 },
  create: { flexShrink: 0 },
});
