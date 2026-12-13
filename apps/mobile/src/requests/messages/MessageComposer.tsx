import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text, { TextInput } from '../../ui/AppText';
import GlassButton from '../../ui/glass/GlassButton';
import Icon from '../../ui/Icon';
import type { PickedAttachment } from '../attachments/attachment-types';
import AttachmentPicker from '../attachments/AttachmentPicker';
import { createDeviceMessageSender, isSendable, type SendFailure } from './send-message';

type Props = {
  requestId: string;
  // gunluk.request_statuses kodu (open, claimed, answered, closed, cancelled)
  status: string;
  // Mesaj yazıldı: liste yenilenir.
  onSent: () => void;
  // Sunucu talebin kapandığını ya da iptal edildiğini söyledi (42501): talep yeniden okunur, alan pasifleşir.
  onClosed?: () => void;
};

const FAILURE_MESSAGES: Record<SendFailure, string> = {
  offline: 'Mesaj gönderilemedi. Yazdıkların ve eklerin silinmedi; bağlantını kontrol edip tekrar dene.',
  rejected: 'Mesaj gönderilemedi. Yazdıkların ve eklerin silinmedi; tekrar dene.',
  closed: 'Mesaj gönderilemedi; talebin durumu değişmiş olabilir.',
};

/** Kapalı ya da iptal edilmiş talepte alanın neden pasif olduğu (AC5). Yazılabilir talepte null. */
function lockedReason(status: string): string | null {
  if (status === 'closed') return 'Bu talep kapandığı için mesaj yazılamıyor.';
  if (status === 'cancelled') return 'Bu talep iptal edildiği için mesaj yazılamıyor.';
  return null;
}

/**
 * Sohbet sekmesinin altındaki mesaj yazma satırı (CU-z8r3fe9h4v): solda dosya ekle, ortada mesaj alanı, sağda
 * turuncu gönder. Boş ya da yalnız boşluktan oluşan metinde "Gönder" pasif (AC1); gönderim sürerken de pasif,
 * böylece aynı mesaj iki kez yazılmaz. Kapalı ve iptal edilmiş talepte alan pasif ve nedeni yazar (AC5).
 * Asıl korumayı veritabanı yapar. Ekler (AC4) talep formundaki seçiciyle eklenir; sınırlar seçicinin içinde
 * okunur. Başarılı gönderimde metin ve ekler temizlenir, hatada korunur.
 */
export default function MessageComposer({ requestId, status, onSent, onClosed }: Props) {
  // Alan açık kaldığı sürece tek gönderici: sürerken gelen ikinci çağrı yeni iş başlatmaz.
  const [sender] = useState(() => createDeviceMessageSender());
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState<PickedAttachment[]>([]);
  // Ek seçici (kamera, galeri, dosyalar) dosya ekle düğmesiyle açılır; ek varken açık kalır.
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<SendFailure | null>(null);
  // State bir sonraki çizimde güncellenir; aynı anda gelen ikinci dokunuşu bu bayrak durdurur.
  const sendingRef = useRef(false);

  const reason = lockedReason(status);
  const locked = reason !== null;
  const canSend = !locked && !sending && isSendable(body);

  async function send() {
    if (sendingRef.current || !canSend) return;
    sendingRef.current = true;
    setSending(true);
    setFailure(null);
    const result = await sender({ requestId, body, attachments });
    sendingRef.current = false;
    setSending(false);
    if (result.ok) {
      setBody('');
      setAttachments([]);
      setPickerOpen(false);
      onSent();
      return;
    }
    // Metin ve ekler korunur; kullanıcı tekrar deneyebilir.
    setFailure(result.failure);
    if (result.failure === 'closed') onClosed?.();
  }

  return (
    <View style={styles.container}>
      {!locked && (pickerOpen || attachments.length > 0) ? (
        // Gönderim sürerken seçici dokunuş almaz: o sırada eklenen ek başarıda yanlışlıkla silinmesin.
        <View style={sending ? [styles.dim, styles.noTouch] : undefined}>
          <AttachmentPicker inline value={attachments} onChange={setAttachments} />
        </View>
      ) : null}
      {reason !== null ? <Text style={styles.reason}>{reason}</Text> : null}
      {failure !== null ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {FAILURE_MESSAGES[failure]}
        </Text>
      ) : null}
      <View style={styles.row}>
        <GlassButton
          testID="message-attach"
          variant="clear"
          height={48}
          accessibilityLabel="Dosya ekle"
          disabled={locked || sending}
          onPress={() => setPickerOpen((open) => !open)}
          icon={<Icon name="paperclip" color={RENK.metin} size={20} />}
          style={styles.iconButton}
        />
        {/* Tasarım: beyaz hap, 1,5 px açık gri çerçeve (çok satırlı kalın siyah çerçeve burada yok). */}
        <View style={styles.input}>
          <TextInput
            value={body}
            onChangeText={(text) => {
              setBody(text);
              setFailure(null);
            }}
            placeholder="Mesaj yaz..."
            placeholderTextColor={RENK.ikincil}
            multiline
            editable={!locked && !sending}
            accessibilityLabel="Mesaj"
            accessibilityState={{ disabled: locked || sending }}
            style={[styles.inputText, (locked || sending) && styles.dim]}
          />
        </View>
        <GlassButton
          testID="message-send"
          height={48}
          accessibilityLabel="Gönder"
          disabled={!canSend}
          busy={sending}
          onPress={() => void send()}
          icon={<Icon name="send" color={RENK.turuncuUstu} size={20} />}
          style={styles.iconButton}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  iconButton: { width: 48 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: RENK.kenar,
    backgroundColor: RENK.yuzey,
  },
  // Çok satırlı alan en çok bu kadar uzar, sonra kayar.
  inputText: {
    maxHeight: 140,
    paddingHorizontal: 18,
    paddingVertical: 12,
    fontFamily: FONT.regular,
    fontSize: 16,
    lineHeight: 22,
    color: RENK.metin,
  },
  reason: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  error: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    overflow: 'hidden',
    fontFamily: FONT.semibold,
    fontSize: 14,
    color: RENK.hata,
    backgroundColor: RENK.hataZemin,
  },
  dim: { opacity: 0.5 },
  noTouch: { pointerEvents: 'none' },
});
