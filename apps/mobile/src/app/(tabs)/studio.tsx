import { SafeAreaView } from 'react-native-safe-area-context';

import PlaceholderScreen from '../../ui/PlaceholderScreen';
import ScreenHeader from '../../ui/ScreenHeader';
import TabScene from '../../ui/TabScene';

// Stüdyo sekmesi: yer tutucu. İçi R · T-18'de dolar.
export default function StudioTab() {
  return (
    <TabScene>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16, paddingTop: 16 }} edges={['top']}>
        <ScreenHeader title="Stüdyo" />
        <PlaceholderScreen title="Stüdyo" />
      </SafeAreaView>
    </TabScene>
  );
}
