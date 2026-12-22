import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import { showToast } from '../ui/toast';
import { ADDITION_MAX_LENGTH, canSubmitAddition } from './messages/owner-additions';
import { sendRequestMessageRpc, type SendFailure } from './messages/send-message';

type Props = {
  requestId: string;
  // gunluk.request_statuses kodu
  status: string;
  isOwner: boolean;
  // Bilgi yazıldı: mesajlar sessizce yeniden okunur ("Eklenen bilgi" güncellenir).
  onAdded: () => void;
  // Sunucu talebin kapandığını ya da iptal edildiğini söyledi (42501): talep yeniden okunur.
  onRequestChanged?: () => void;
};

const FAILURE_MESSAGES: Record<SendFailure, string> = {
  offline: 'Bilgi eklenemedi. Yazdıkların silinmedi; bağlantını kontrol edip tekrar dene.',
  rejected: 'Bilgi eklenemedi. Yazdıkların silinmedi; tekrar dene.',
  closed: 'Bilgi eklenemedi; talebin durumu değişmiş olabilir.',
};

/**
 * Talep kartındaki "Bilgi ekle" (CU-z8r3fee5bw): yalnız talep sahibine ve talep Üstlenildi (claimed) iken.
 * Kısa metin, en fazla 500 karakter, ek yok. Asıl korumayı veritabanı yapar (send_request_message).
 * - Gönderim sürerken düğmeler pasif; aynı anda gelen ikinci dokunuşu ref durdurur.
 * - Hatada metin silinmez. Talep kapanmışsa (closed) talep yeniden okunur.
 * - Durum claimed dışına çıkınca alan gizlenir ama metin kalır; metin yalnız başarıda ve Vazgeç'te temizlenir.
 */
export default function AddInfoForm({ requestId, status, isOwner, onAdded, onRequestChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<SendFailure | null>(null);
  // State bir sonraki çizimde güncellenir; aynı anda gelen ikinci dokunuşu bu bayrak durdurur.
  const sendingRef = useRef(false);

  // Durum değişince alan kapanır, metin korunur. Çizim sırasında karşılaştırılır (RequestStatusBox ile aynı yol).
  const [prevStatus, setPrevStatus] = useState(status);
  if (status !== prevStatus) {
    setPrevStatus(status);
    setOpen(false);
    setFailure(null);
  }

  if (!isOwner || status !== 'claimed') {
    return null;
  }

  const canSend = !sending && canSubmitAddition(body);

  async function send() {
    if (sendingRef.current || !canSubmitAddition(body)) return;
    sendingRef.current = true;
    setSending(true);
    setFailure(null);
    const result = await sendRequestMessageRpc(requestId, body, []);
    sendingRef.current = false;
    setSending(false);
    if (result.ok) {
      setBody('');
      setOpen(false);
      showToast('Bilgin eklendi.');
      onAdded();
      return;
    }
    // Metin korunur; kullanıcı tekrar deneyebilir.
    setFailure(result.failure);
    if (result.failure === 'closed') onRequestChanged?.();
  }

  function cancel() {
    setBody('');
    setFailure(null);
    setOpen(false);
  }

  if (!open) {
    return (
      <GlassButton
        testID="add-info"
        label="Bilgi ekle"
        variant="clear"
        height={44}
        onPress={() => setOpen(true)}
        style={styles.openButton}
      />
    );
  }

  return (
    <View style={styles.form}>
      <GlassField
        label="Bilgi ekle"
        hint={`${body.length} / ${ADDITION_MAX_LENGTH}`}
        value={body}
        onChangeText={(text) => {
          setBody(text);
          setFailure(null);
        }}
        placeholder="Talebine eklemek istediğin bilgiyi yaz"
        multiline
        minHeight={72}
        maxLength={ADDITION_MAX_LENGTH}
        editable={!sending}
        autoFocus
      />
      {failure !== null ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {FAILURE_MESSAGES[failure]}
        </Text>
      ) : null}
      <View style={styles.row}>
        <GlassButton
          testID="add-info-submit"
          label={sending ? 'Gönderiliyor…' : 'Gönder'}
          height={48}
          disabled={!canSend}
          onPress={() => void send()}
          style={styles.flex}
        />
        <GlassButton
          testID="add-info-cancel"
          label="Vazgeç"
          variant="clear"
          height={48}
          disabled={sending}
          onPress={cancel}
          style={styles.flex}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  openButton: { alignSelf: 'flex-start' },
  form: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  error: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
});
