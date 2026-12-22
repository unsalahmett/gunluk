import { StyleSheet, View } from 'react-native';

import StatusMessage from './StatusMessage';

/** Henüz doldurulmamış ekranın yer tutucusu (R · T-02): rota ve menü yuvası hazır, içerik kendi task'ında gelir. */
export default function PlaceholderScreen({ title }: { title: string }) {
  return (
    <View style={styles.fill}>
      <StatusMessage testID="placeholder-screen" title={title} body="Bu ekran yakında geliyor." />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, justifyContent: 'center', padding: 16 } });
