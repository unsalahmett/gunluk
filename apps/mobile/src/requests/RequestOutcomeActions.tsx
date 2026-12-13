// 28 · GNL-2.9-T2 · Talep detayında "Sorunum çözüldü, kapat" ve "Yeniden aç".
// Hangi düğmenin görüneceğine çağıran karar verir (request-outcome.ts → outcomeActions).
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import GlassSheet from '../ui/glass/GlassSheet';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { isValidReason } from './request-outcome';

type Props = {
  canClose: boolean;
  canReopen: boolean;
  // İstek sürerken düğmeler pasif olur; iki kez basılamaz.
  busy: boolean;
  onClose: () => void;
  onReopen: (reason: string) => void;
};

export default function RequestOutcomeActions({
  canClose,
  canReopen,
  busy,
  onClose,
  onReopen,
}: Props) {
  const [closeOpen, setCloseOpen] = useState(false);
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState('');

  if (!canClose && !canReopen) {
    return null;
  }

  function openReason() {
    setReason('');
    setReasonOpen(true);
  }

  function closeReason() {
    setReasonOpen(false);
  }

  function submitReason() {
    // Gerekçe boşken düğme zaten pasif; yine de gönderilmez (AC3).
    if (!isValidReason(reason)) return;
    setReasonOpen(false);
    onReopen(reason);
  }

  const reasonValid = isValidReason(reason);

  return (
    <View style={styles.container}>
      {canClose && (
        <GlassButton
          testID="outcome-close"
          variant="clear"
          label={busy ? 'Kaydediliyor…' : 'Sorunum çözüldü, kapat'}
          height={52}
          disabled={busy}
          onPress={() => setCloseOpen(true)}
          icon={busy ? undefined : <Icon name="check" color={RENK.metin} size={20} bold />}
        />
      )}
      {canReopen && (
        <GlassButton
          testID="outcome-reopen"
          variant="clear"
          label={busy ? 'Kaydediliyor…' : 'Yeniden aç'}
          height={52}
          disabled={busy}
          onPress={openReason}
        />
      )}

      <GlassSheet
        visible={closeOpen}
        title="Talebi kapat"
        description='Sorunun çözüldü mü? Talep "Çözüldü" olur.'
        confirmLabel="Çözüldü, kapat"
        onCancel={() => setCloseOpen(false)}
        onConfirm={() => {
          setCloseOpen(false);
          onClose();
        }}
      />

      <Modal visible={reasonOpen} transparent animationType="slide" onRequestClose={closeReason} statusBarTranslucent>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.backdrop} onPress={closeReason} accessibilityLabel="Kapat">
            {/* İçerideki dokunuşlar perdeye geçip pencereyi kapatmasın. */}
            <Pressable style={styles.sheetWrap} onPress={() => undefined} accessibilityViewIsModal>
              <GlassView variant="clear" radius={28} style={styles.sheet}>
                <View style={styles.handle} />
                <Text style={styles.sheetTitle} accessibilityRole="header">
                  Talebi yeniden aç
                </Text>
                <Text style={styles.sheetText}>
                  Neden yeniden açıyorsun? Gerekçen talebin geçmişine kaydedilir.
                </Text>
                <GlassField
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Gerekçe (zorunlu)"
                  multiline
                  minHeight={96}
                  autoFocus
                  accessibilityLabel="Yeniden açma gerekçesi"
                />
                <GlassButton
                  label="Yeniden aç"
                  height={52}
                  disabled={!reasonValid}
                  onPress={submitReason}
                />
                <Pressable
                  onPress={closeReason}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
                >
                  <Text style={styles.cancelText}>Vazgeç</Text>
                </Pressable>
              </GlassView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { gap: 10 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  sheetWrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 20, paddingTop: 12, gap: 12, backgroundColor: 'rgba(255,255,255,0.7)' },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: RENK.kenar, marginBottom: 4 },
  sheetTitle: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin },
  sheetText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil },
  cancel: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: RENK.yuzey },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.8 },
});
