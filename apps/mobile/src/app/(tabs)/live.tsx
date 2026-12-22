import { SafeAreaView } from 'react-native-safe-area-context';

import PlaceholderScreen from '../../ui/PlaceholderScreen';
import ScreenHeader from '../../ui/ScreenHeader';
import TabScene from '../../ui/TabScene';

// Akış (Anlık Akış) sekmesi: yer tutucu. İçi R · T-11'de dolar.
export default function LiveTab() {
  return (
    <TabScene>
      <SafeAreaView style={{ flex: 1, paddingHorizontal: 16, paddingTop: 16 }} edges={['top']}>
        <ScreenHeader title="Akış" />
        <PlaceholderScreen title="Anlık Akış" />
      </SafeAreaView>
    </TabScene>
  );
}
