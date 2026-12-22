import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { formatDayHeading } from '../calendar/calendar-grid';
import { RENK } from '../giris/tema';
import { useAsyncData } from '../lib/use-async-data';
import { FONT } from '../theme/fonts';
import Text, { TextInput } from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';
import StatusMessage from '../ui/StatusMessage';
import { showToast } from '../ui/toast';
import { PURPOSE_MAX_LENGTH, StudioError, loadStudioRoom, requestBooking } from './studio-plan';

const TIME = /^\d{2}:\d{2}$/;

function durationLabel(minutes: number): string {
  if (minutes % 60 === 0) return `${minutes / 60} saat`;
  return `${minutes} dakika`;
}
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Rezervasyon isteği (revizyon task 24): Stüdyo planında boş dilime dokununca açılır. Seçilen gün ve saat üstte net
 * görünür (bu ekranda değiştirilmez; başka saat için plana dönülür). Kısa bir amaç yazılır, "Onaya gönder" isteği
 * program ekibine gönderir; istek planda "Onay bekliyor" olarak görünür ve oradan iptal edilebilir.
 * İstek veritabanına gider (studio-plan.ts): dolu, geçmiş ya da seçilemeyen dilimi veritabanı reddeder, sade bir cümle çıkar.
 */
export default function BookingRequestScreen() {
  const params = useLocalSearchParams<{ day?: string; start?: string; end?: string }>();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const day = typeof params.day === 'string' && DAY.test(params.day) ? params.day : null;
  const start = typeof params.start === 'string' && TIME.test(params.start) ? params.start : null;
  const end = typeof params.end === 'string' && TIME.test(params.end) ? params.end : null;

  const loadRoom = useCallback(() => loadStudioRoom(), []);
  const roomData = useAsyncData(loadRoom);
  const room = roomData.data;

  const [purpose, setPurpose] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'failed'>('idle');
  const [errorText, setErrorText] = useState('');
  // Dilim artık seçilemiyorsa (doldu, geçti) aynı istek yinelenmez; düğme plana döndürür.
  const [staleSlot, setStaleSlot] = useState(false);
  const remaining = PURPOSE_MAX_LENGTH - purpose.length;
  const canSend = purpose.trim().length > 0 && state !== 'sending';

  const send = async () => {
    if (!room || !day || !start || !end || !canSend) return;
    setState('sending');
    try {
      await requestBooking({ room, day, start, purpose: purpose.trim() });
      showToast('İsteğin gitti; onaylanınca haber vereceğiz.');
      router.back();
    } catch (error) {
      if (!(error instanceof StudioError)) console.error('Rezervasyon isteği gönderilemedi', error);
      setErrorText(error instanceof StudioError ? error.message : 'İstek gönderilemedi. Yazdığın duruyor; tekrar dene.');
      setStaleSlot(error instanceof StudioError && error.staleSlot);
      setState('failed');
    }
  };

  return (
    <StackScene>
      <View style={styles.topBar}>
        <GlassButton
          testID="top-bar-back"
          variant="clear"
          height={44}
          accessibilityLabel="Kapat"
          onPress={() => router.back()}
          icon={<Icon name="close" color={RENK.metin} size={20} />}
          style={styles.round}
        />
        <View style={styles.titleBox} accessible accessibilityRole="header">
          <Text style={styles.title}>Rezervasyon isteği</Text>
          {room ? <Text style={styles.subtitle}>{room.name}</Text> : null}
        </View>
        <View style={styles.round} />
      </View>

      {!day || !start || !end ? (
        <StatusMessage title="Önce bir saat seç" body="Plandan boş bir saate dokunman yeter." actionLabel="Plana dön" onAction={() => router.back()} />
      ) : !room ? (
        roomData.loading ? (
          <ActivityIndicator color={RENK.metin} style={styles.loading} accessibilityLabel="Oda yükleniyor" />
        ) : roomData.failed ? (
          <StatusMessage title="Oda bilgisi gelmedi" body="Bağlantını kontrol edip tekrar dene." actionLabel="Tekrar dene" onAction={roomData.reload} />
        ) : (
          <StatusMessage title="Stüdyo şu an kapalı" body="Açık bir oda yok." actionLabel="Plana dön" onAction={() => router.back()} />
        )
      ) : (
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {/* Seçilen dilim: formun en üstünde, büyük ve net. */}
          <GlassView variant="flat" radius={24} style={styles.slotCard}>
            <View style={styles.slotIcon}>
              <Icon name="studio" color={RENK.turuncuUstu} size={22} />
            </View>
            <View style={styles.slotTexts}>
              <Text style={styles.slotDay}>{formatDayHeading(day)}</Text>
              <Text style={styles.slotTime}>{`${start}–${end}`}</Text>
              <Text style={styles.slotRoom}>{`${room.name} · ${durationLabel(room.slotMinutes)}`}</Text>
            </View>
          </GlassView>

          <View style={styles.section}>
            <Text style={styles.label}>{'Ne için?'.toLocaleUpperCase('tr-TR')}</Text>
            <GlassView variant="flat" radius={20} style={styles.field}>
              <TextInput
                testID="booking-purpose"
                // Klavye açılınca "Onaya gönder" de görünsün diye form sona kayar.
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
                value={purpose}
                onChangeText={setPurpose}
                maxLength={PURPOSE_MAX_LENGTH}
                placeholder="Örneğin: squad retrosu, demo provası"
                placeholderTextColor="#A9AFBA"
                multiline
                style={styles.input}
                accessibilityLabel="Rezervasyonun amacı"
              />
              <Text style={[styles.counter, remaining <= 20 && styles.counterWarn]}>{remaining}</Text>
            </GlassView>
          </View>

          <View style={styles.info}>
            <Icon name="clock" color={RENK.ikincil} size={16} />
            <Text style={styles.infoText}>
              İsteğin program ekibinin onayına gider. Onaylanınca planda “Senin” olarak görünür; o zamana kadar iptal edebilirsin.
            </Text>
          </View>

          {state === 'failed' ? (
            <Text style={styles.error} accessibilityRole="alert">
              {errorText}
            </Text>
          ) : null}

          <GlassButton
            testID="booking-send"
            label={staleSlot ? 'Plana dön' : state === 'failed' ? 'Tekrar dene' : 'Onaya gönder'}
            height={52}
            disabled={!staleSlot && !canSend}
            busy={state === 'sending'}
            onPress={() => (staleSlot ? router.back() : void send())}
            icon={<Icon name={staleSlot ? 'studio' : 'send'} color={RENK.turuncuUstu} size={18} bold />}
          />
        </ScrollView>
      )}
    </StackScene>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  round: { width: 44 },
  titleBox: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  content: { padding: 16, gap: 18, paddingBottom: 40 },
  loading: { paddingVertical: 32 },
  slotCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderWidth: 1.5, borderColor: RENK.turuncuAcik },
  slotIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: RENK.turuncuAcik, alignItems: 'center', justifyContent: 'center' },
  slotTexts: { flex: 1, gap: 2 },
  slotDay: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.ikincil },
  slotTime: { fontFamily: FONT.bold, fontSize: 26, lineHeight: 32, color: RENK.metin, fontVariant: ['tabular-nums'] },
  slotRoom: { fontFamily: FONT.medium, fontSize: 13, color: RENK.ikincil },
  section: { gap: 8 },
  label: { fontFamily: FONT.semibold, fontSize: 12, letterSpacing: 0.4, color: RENK.ikincil, marginLeft: 4 },
  field: { padding: 14, minHeight: 110 },
  input: { flex: 1, fontFamily: FONT.regular, fontSize: 16, lineHeight: 22, color: RENK.metin, minHeight: 66, textAlignVertical: 'top' },
  counter: { alignSelf: 'flex-end', fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  counterWarn: { color: RENK.turuncuKoyu },
  info: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  infoText: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, color: RENK.ikincil },
  error: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
});
