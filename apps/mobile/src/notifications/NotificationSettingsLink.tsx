import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import Icon from '../ui/Icon';

/** 07 · GNL-7.5-T2: Profil'deki "Bildirimler" satırı; dokununca Bildirimler ekranı açılır. */
export default function NotificationSettingsLink() {
  return (
    <Pressable
      testID="profile-notifications"
      onPress={() => router.push('/notification-settings')}
      accessibilityRole="button"
      accessibilityLabel="Bildirimler"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.iconBox}>
        <Icon name="bell" color={RENK.pasifIkon} size={20} />
      </View>
      <Text style={styles.title}>Bildirimler</Text>
      <Icon name="chevron-right" color={RENK.metin} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.7 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.bgMuted },
  title: { flex: 1, fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
});
