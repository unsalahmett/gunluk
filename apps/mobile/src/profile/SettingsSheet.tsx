import { router } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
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
  const close = () => {
    setConfirming(false);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Kapat">
        <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.wrap}>
          <GlassView variant="clear" radius={28} style={styles.sheet}>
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
                  testID="sign-out-button"
                  onPress={() => setConfirming(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Çıkış yap"
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <Icon name="logout" color={RENK.hata} size={20} />
                  <Text style={styles.signOutText}>Çıkış yap</Text>
                </Pressable>
                <Pressable
                  testID="settings-close"
                  onPress={close}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
                >
                  <Text style={styles.cancelText}>Kapat</Text>
                </Pressable>
              </>
            )}
          </GlassView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  wrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 20, gap: 12, backgroundColor: 'rgba(255,255,255,0.7)' },
  title: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin },
  description: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#FFFFFF' },
  rowLabel: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  rowValue: { flex: 1, textAlign: 'right', fontFamily: FONT.regular, fontSize: 15, color: RENK.ikincil },
  rowSpacer: { flex: 1 },
  signOutText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.hata },
  danger: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.hata },
  dangerText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  cancel: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: RENK.borderStrong },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.8 },
});
