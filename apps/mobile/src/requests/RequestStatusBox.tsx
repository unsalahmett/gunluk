// 35 · GNL-2.R3 · Talep detayının altındaki kesik çizgili durum kutusu ("Henüz çözülmedi" yerine).
// Metinler request-status-text.ts'te (durum + talep sahibi mi). Hangi düğmenin görüneceğine çağıran
// karar verir (outcomeActions → canClose, canReopen); kural burada kopyalanmaz.
//
// Yanıtlandı: çözüm, "Sorunun çözüldü mü?", "Evet, çözüldü" (onaysız kapatır) ve "Hayır" (gerekçe alanı).
// Kapandı (30 gün içinde): çözüm, kapanış tarihi ve "↻ Yeniden aç" (aynı gerekçe alanı).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassField from '../ui/glass/GlassField';
import { fetchServerOffsetMs, getCachedServerOffsetMs } from './messages/server-clock';
import type { RequestDetails } from './my-requests';
import { isValidReason } from './request-outcome';
import { autoCloseText, statusBoxText } from './request-status-text';
import RequestResolutions from './RequestResolutions';

type Props = {
  request: Pick<RequestDetails, 'id' | 'status' | 'isOwner' | 'closedAt' | 'statusChangedAt'>;
  // Üstlenenlerin adları (RequestAssignment'ın okuduğu veriden); yüklenmediyse boş liste.
  claimerNames: readonly string[];
  // outcomeActions'tan; ikisi de yalnız sahipte doğru olabilir.
  canClose: boolean;
  canReopen: boolean;
  // Kapatma ya da yeniden açma isteği sürerken düğmeler pasif ve "Kaydediliyor…" yazar.
  busy: boolean;
  onClose?: () => void;
  onReopen?: (reason: string) => void;
};

// Çözüm içeriği yalnız çözümü olabilecek durumlarda okunur.
const STATUSES_WITH_RESOLUTION = ['answered', 'closed', 'cancelled'];

/** Şimdiki zaman: mümkünse sunucu saatine göre (server-clock.ts); fark okunamazsa telefon saati. Yalnız görüntü için. */
function nowWithOffset(offsetMs: number | null): number {
  return Date.now() + (offsetMs ?? 0);
}

export default function RequestStatusBox({ request, claimerNames, canClose, canReopen, busy, onClose, onReopen }: Props) {
  const [nowMs, setNowMs] = useState(() => nowWithOffset(getCachedServerOffsetMs()));
  const [reasonOpen, setReasonOpen] = useState(false);
  const [reason, setReason] = useState('');

  // Talebin durumu değişince (yeniden açma başarılı oldu, talep kapandı ya da başkası değiştirdi) gerekçe alanı
  // kapanır ve metin temizlenir. İstek hata verirse durum değişmez: alan açık, metin yerinde kalır.
  // Durum çizim sırasında karşılaştırılır (efektte setState yerine React'in önerdiği yol).
  const [prevStatus, setPrevStatus] = useState(request.status);
  if (request.status !== prevStatus) {
    setPrevStatus(request.status);
    setReasonOpen(false);
    setReason('');
  }

  // Sunucu saati daha önce okunmadıysa bir kez okunur; okunamazsa telefon saati kalır.
  useEffect(() => {
    if (getCachedServerOffsetMs() !== null) return;
    let stale = false;
    void fetchServerOffsetMs().then((offset) => {
      if (!stale && offset !== null) setNowMs(nowWithOffset(offset));
    });
    return () => {
      stale = true;
    };
  }, []);

  const { status, isOwner } = request;
  const answered = status === 'answered';
  const text = statusBoxText({
    status,
    isOwner,
    claimerNames,
    closedAt: request.closedAt,
    canReopen,
    nowMs,
  });
  const showQuestion = answered && canClose && onClose !== undefined && !reasonOpen;
  const showReopenLink = status === 'closed' && canReopen && onReopen !== undefined && !reasonOpen;
  const showReasonForm = reasonOpen && canReopen && onReopen !== undefined;
  // Kalan süre yalnız sahibe (canClose yalnız sahipte doğru).
  const autoClose = answered && canClose && !reasonOpen ? autoCloseText(request.statusChangedAt, nowMs) : null;

  function openReason() {
    setReason('');
    setReasonOpen(true);
  }

  function submitReason() {
    // Gerekçe boşken düğme zaten pasif; yine de gönderilmez. İstek sürerken alan açık kalır ve "Gönder"
    // "Kaydediliyor…" yazar; alanı durum değişikliği kapatır (yukarıda).
    if (!isValidReason(reason) || !onReopen) return;
    onReopen(reason);
  }

  return (
    <View style={[styles.box, answered && styles.boxAnswered]}>
      {STATUSES_WITH_RESOLUTION.includes(status) ? <RequestResolutions requestId={request.id} /> : null}

      {text ? (
        <View style={styles.textBlock}>
          <Text style={styles.title}>{text.title}</Text>
          {text.detail ? <Text style={styles.detail}>{text.detail}</Text> : null}
        </View>
      ) : null}

      {showReopenLink ? (
        <Pressable
          testID="status-reopen"
          onPress={openReason}
          disabled={busy}
          accessibilityRole="button"
          // "↻" ekran okuyucuda okunmasın diye etiket ayrı.
          accessibilityLabel="Talebi yeniden aç"
          accessibilityState={{ disabled: busy, busy }}
          style={({ pressed }) => [styles.link, (pressed || busy) && styles.dim]}
        >
          <Text style={styles.linkText}>↻ Yeniden aç</Text>
        </Pressable>
      ) : null}

      {showQuestion ? (
        <View style={styles.block}>
          <Text style={styles.title}>Sorunun çözüldü mü?</Text>
          <View style={styles.row}>
            <GlassButton
              testID="status-close"
              label={busy ? 'Kaydediliyor…' : 'Evet, çözüldü'}
              height={48}
              disabled={busy}
              // Onay penceresi yok (tasarım): doğrudan kapatır.
              onPress={() => onClose?.()}
              style={styles.flex}
            />
            <WhiteButton testID="status-not-solved" label="Hayır" disabled={busy} onPress={openReason} />
          </View>
        </View>
      ) : null}

      {showReasonForm ? (
        <View style={styles.block}>
          <Text style={styles.title} accessibilityRole="header">
            Ne eksik kaldı?
          </Text>
          <GlassField
            value={reason}
            onChangeText={setReason}
            placeholder="Kısaca yaz, sorumluya iletilsin"
            multiline
            minHeight={72}
            accessibilityLabel="Ne eksik kaldı?"
          />
          <View style={styles.row}>
            <GlassButton
              testID="status-reason-submit"
              label={busy ? 'Kaydediliyor…' : 'Gönder'}
              height={48}
              disabled={busy || !isValidReason(reason)}
              onPress={submitReason}
              style={styles.flex}
            />
            <WhiteButton label="Vazgeç" disabled={busy} onPress={() => setReasonOpen(false)} />
          </View>
        </View>
      ) : null}

      {autoClose ? (
        <Text style={[styles.detail, autoClose.lastDay && styles.lastDay]}>{autoClose.text}</Text>
      ) : null}
    </View>
  );
}

// Beyaz, çerçeveli ikincil düğme (onay penceresindeki "Vazgeç" ile aynı görünüm, tasarım §7).
function WhiteButton({
  label,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.white, (pressed || disabled) && styles.dim]}
    >
      <Text style={styles.whiteText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Kesik çizgili, hafif zeminli kutu; Yanıtlandı'da amber tonlu (tasarım: Talep detayı · duruma göre).
  box: {
    padding: 16,
    gap: 12,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: RENK.kenar,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  boxAnswered: { borderColor: RENK.vurgu, backgroundColor: '#FFF8EC' },
  textBlock: { gap: 4 },
  block: { gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 22, color: RENK.metin },
  detail: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  // Son gün: turuncu yazı. #F07C1A beyazda 4.5:1'i tutmuyor; Günlük vurgusu (#C25E0A) kullanılır (§11).
  lastDay: { fontFamily: FONT.semibold, color: RENK.gunlukVurgu },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  white: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: RENK.borderStrong,
  },
  whiteText: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  // Dokunma alanı en az 44 px.
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: FONT.semibold, fontSize: 15, lineHeight: 20, color: RENK.metin, textDecorationLine: 'underline' },
  dim: { opacity: 0.6 },
});
