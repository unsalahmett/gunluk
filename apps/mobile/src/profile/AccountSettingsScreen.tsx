import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { useOturum } from '../oturum/OturumSaglayici';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { CARD_SHADOW } from '../ui/card-shadow';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import { requestAccountDeletion } from './account-deletion';

/**
 * Hesap ayarları: Profil → Ayarlar → "Hesap" satırından açılır (Bildirimler gibi ayrı sayfa).
 * "Hesabımı sil" sayfanın en altındadır; onaydan sonra program ekibine silme talebi açılır ve oturum kapanır.
 */
export default function AccountSettingsScreen() {
  const { kullanici, cikisYap } = useOturum();
  const email = kullanici?.email ?? '';
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    const result = await requestAccountDeletion(email);
    setSending(false);
    if (!result.ok) {
      Alert.alert('Talep gönderilemedi', 'İnternet bağlantını kontrol edip tekrar dene.');
      return;
    }
    Alert.alert('Talebin alındı', 'Program ekibi hesabını ve kayıtlarını silecek. Şimdi oturumun kapanacak.', [
      { text: 'Tamam', onPress: () => void cikisYap() },
    ]);
  };

  const confirm = () => {
    Alert.alert(
      'Hesabın silinsin mi?',
      'Hesabını ve günlük kayıtlarını silme talebin program ekibine iletilir. Ekip silme işlemini tamamlayınca bu hesapla giriş yapamazsın.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Hesabımı sil', style: 'destructive', onPress: () => void send() },
      ],
    );
  };

  return (
    <StackScene>
      <ScreenTopBar title="Hesap" />
      <View style={styles.content}>
        <View style={styles.card}>
          <View style={styles.row} accessible accessibilityLabel={`E-posta ${email}`}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>E-posta</Text>
              <Text style={styles.rowHint} numberOfLines={1}>
                {email}
              </Text>
            </View>
          </View>
          <View style={[styles.row, styles.rowDivider]}>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>Giriş</Text>
              <Text style={styles.rowHint}>Şifre yok; her girişte e-postana 8 haneli bir kod gelir.</Text>
            </View>
          </View>
        </View>

        <View style={styles.spacer} />

        <View style={styles.card}>
          <Pressable
            testID="delete-account-button"
            disabled={sending}
            onPress={confirm}
            accessibilityRole="button"
            accessibilityLabel="Hesabımı sil"
            accessibilityHint="Hesabını ve kayıtlarını silme talebi gönderir"
            accessibilityState={{ busy: sending, disabled: sending }}
            style={({ pressed }) => [styles.row, (pressed || sending) && styles.pressed]}
          >
            <Icon name="trash" color={RENK.hata} size={20} />
            <View style={styles.rowText}>
              <Text style={styles.deleteTitle}>{sending ? 'Gönderiliyor…' : 'Hesabımı sil'}</Text>
              <Text style={styles.rowHint}>Hesabın ve kayıtların program ekibince silinir.</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </StackScene>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 16 },
  spacer: { flex: 1 },
  card: { borderRadius: 18, backgroundColor: RENK.yuzey, ...CARD_SHADOW },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 14 },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: RENK.cizgi },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  rowHint: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
  deleteTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.hata },
  pressed: { opacity: 0.7 },
});
