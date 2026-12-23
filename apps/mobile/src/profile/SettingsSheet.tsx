import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Modal, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';

type Props = {
  visible: boolean;
  email: string;
  onClose: () => void;
  onSignOut: () => void;
};

/**
 * 10 · GNL-4.7-T1 (revize 20 Aralık): Ayarlar alttan açılan panel. E-posta ve "Çıkış yap"; "Çıkış yap" aynı panelde onay
 * adımına geçer (40 · GNL-1.1-T3: başlık, tek cümle, kırmızı onay, beyaz Vazgeç). İki ayrı Modal üst üste açılmasın
 * diye onay da bu panelin içindedir. "Bildirimler" satırı bildirim tercihleri ekranını (/notification-settings, #166) açar.
 */
export default function SettingsSheet({ visible, email, onClose, onSignOut }: Props) {
  const [confirming, setConfirming] = useState(false);
  // Revize (Şükran, 22 Aralık): karartma panelle birlikte kayıyordu. Artık karartma yerinde solar (Modal fade),
  // yalnız panel alttan kayar.
  const reduced = useReducedMotion();
  const [rise] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!visible) {
      rise.setValue(1);
      return;
    }
    if (reduced) {
      rise.setValue(0);
      return;
    }
    Animated.timing(rise, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, reduced, rise]);
  const close = () => {
    setConfirming(false);
    onClose();
  };
  // Revize (Eda, 23 Aralık): alttaki "Kapat" düğmesi kalktı; panel aşağı çekilince kapanır (karartmaya dokunmak da kapatır).
  const [drag] = useState(() => new Animated.Value(0));
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 90 || g.vy > 0.6) {
            Animated.timing(drag, { toValue: 500, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
              setConfirming(false);
              onClose();
              drag.setValue(0);
            });
          } else {
            Animated.spring(drag, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start(),
      }),
    [drag, onClose],
  );
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Kapat">
        <Animated.View
          style={{ transform: [{ translateY: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }), drag) }] }}
          {...pan.panHandlers}
        >
          <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.wrap}>
            <GlassView variant="clear" radius={28} style={styles.sheet}>
              <View style={styles.grabber} />
              {confirming ? (
                <>
                  <Text style={styles.title} accessibilityRole="header">
                    Çıkış yapılsın mı?
                  </Text>
                  <Text style={styles.description}>Tekrar girmek için e-postana yeni bir kod gelecek. Kayıtların silinmez.</Text>
                  <Pressable
                    testID="sheet-confirm"
                    onPress={() => {
                      setConfirming(false);
                      onSignOut();
                    }}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.danger, pressed && styles.pressed]}
                  >
                    <Text style={styles.dangerText}>Çıkış yap</Text>
                  </Pressable>
                  <Pressable
                    testID="sheet-cancel"
                    onPress={() => setConfirming(false)}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
                  >
                    <Text style={styles.cancelText}>Vazgeç</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.title} accessibilityRole="header">
                    Ayarlar
                  </Text>
                  <View style={styles.row} accessible accessibilityLabel={`E-posta ${email}`}>
                    <Text style={styles.rowLabel}>E-posta</Text>
                    <Text style={styles.rowValue} numberOfLines={1}>
                      {email}
                    </Text>
                  </View>
                  <Pressable
                    testID="settings-notifications"
                    onPress={() => {
                      close();
                      router.push('/notification-settings');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Bildirimler"
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <Icon name="bell" color={RENK.metin} size={20} />
                    <Text style={styles.rowLabel}>Bildirimler</Text>
                    <View style={styles.rowSpacer} />
                    <Icon name="chevron-right" color={RENK.ikincil} size={18} />
                  </Pressable>
                  <Pressable
                    testID="settings-account"
                    onPress={() => {
                      close();
                      router.push('/account-settings');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Hesap"
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <Icon name="profile" color={RENK.metin} size={20} />
                    <Text style={styles.rowLabel}>Hesap</Text>
                    <View style={styles.rowSpacer} />
                    <Icon name="chevron-right" color={RENK.ikincil} size={18} />
                  </Pressable>
                  <Pressable
                    testID="sign-out-button"
                    onPress={() => setConfirming(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Çıkış yap"
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <Icon name="logout" color={RENK.hata} size={20} />
                    <Text style={styles.signOutText}>Çıkış yap</Text>
                  </Pressable>
                </>
              )}
            </GlassView>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  wrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 20, paddingTop: 10, gap: 12, backgroundColor: 'rgba(255,255,255,0.7)' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(60,60,67,0.3)' },
  title: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin },
  description: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
  },
  rowLabel: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  rowValue: { flex: 1, textAlign: 'right', fontFamily: FONT.regular, fontSize: 15, color: RENK.ikincil },
  rowSpacer: { flex: 1 },
  signOutText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.hata },
  danger: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.hata },
  dangerText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  cancel: {
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: RENK.borderStrong,
  },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.8 },
});
