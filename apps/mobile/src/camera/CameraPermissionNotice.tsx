import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import Text from '../ui/AppText';
import { FONT } from '../theme/fonts';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';

type Props = {
  onDismiss: () => void;
  /** Varsayılanlar kayıt formundaki görsel eklemeye göredir; başka akışlar kendi metnini verir. */
  title?: string;
  body?: string;
  dismissLabel?: string;
};

/** Kamera izni yokken gösterilir; kullanıcı ayarlara gidebilir ya da görselsiz devam eder. */
export default function CameraPermissionNotice({
  onDismiss,
  title = 'Kamera izni gerekiyor',
  body = 'Görsel eklemek için Günlük’ün kameraya erişmesine izin vermen gerekiyor. İzni telefonun ayarlarından açabilirsin. Dilersen görsel eklemeden de kaydı tamamlayabilirsin.',
  dismissLabel = 'Görselsiz devam et',
}: Props) {
  const [error, setError] = useState<string | null>(null);

  async function openSettings() {
    setError(null);
    try {
      await Linking.openSettings();
    } catch (e) {
      console.error('Ayarlar açılamadı', e);
      setError('Ayarlar açılamadı. Telefonun ayarlarından Günlük için kamera iznini açabilirsin.');
    }
  }

  return (
    <StackScene>
      <View style={styles.screen}>
      <View style={styles.center}>
        <GlassView variant="clear" radius={32} style={styles.icon}>
          <Icon name="image" color={RENK.turuncuKoyu} size={28} />
        </GlassView>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.body}>{body}</Text>
        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>
      <GlassButton label="Ayarları aç" onPress={() => void openSettings()} accessibilityLabel="Ayarları aç" style={styles.action} />
      <GlassButton
        variant="clear"
        label={dismissLabel}
        onPress={onDismiss}
        accessibilityLabel={dismissLabel}
        style={styles.action}
      />
      </View>
    </StackScene>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24, paddingBottom: 24 },
  center: { flex: 1, justifyContent: 'center', gap: 14 },
  icon: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 10, fontFamily: FONT.bold, fontSize: 26, lineHeight: 32, color: RENK.metin },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 23, color: RENK.ikincil },
  error: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    overflow: 'hidden',
    fontFamily: FONT.medium,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  action: { marginTop: 8 },
});
