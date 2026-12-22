import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon, { type IconName } from '../ui/Icon';
import StackScene from '../ui/StackScene';
import { checkIn, tokenFromQr, type CheckInResult } from './check-in';

type Phase = { kind: 'scanning' } | { kind: 'checking' } | { kind: 'result'; result: CheckInResult; token: string | null };

type Tone = 'success' | 'warn' | 'error';

const TONE: Record<Tone, { color: string; soft: string }> = {
  success: { color: '#23955A', soft: '#E2F4EA' },
  warn: { color: RENK.turuncuKoyu, soft: RENK.yumusak },
  error: { color: RENK.hata, soft: '#F8E4E6' },
};

/** Ne yapılacağı: kapat, aynı QR'ı yeniden dene ya da yeniden okut, ayarları aç. */
type Next = 'done' | 'retry' | 'rescan' | 'settings';

const RESULT_COPY: Record<CheckInResult, { tone: Tone; icon: IconName; title: string; body: string; primary: Next; secondary?: Next }> = {
  ok: { tone: 'success', icon: 'check', title: 'Katılımın kaydedildi', body: 'Hoş geldin! Katılımın kaydedildi, iyi dinlemeler.', primary: 'done' },
  already: {
    tone: 'success',
    icon: 'check',
    title: 'Bu etkinliğe zaten katıldın',
    body: 'Seni zaten kaydetmiştik; bir daha okutmana gerek yok.',
    primary: 'done',
  },
  'too-far': {
    tone: 'warn',
    icon: 'pin',
    title: 'Etkinlik yerinden uzaktasın',
    body: 'Katılım etkinlik alanında kaydediliyor. Alana gelince bir daha okut.',
    primary: 'rescan',
    secondary: 'done',
  },
  closed: {
    tone: 'warn',
    icon: 'clock',
    title: 'QR okutma şu an kapalı',
    body: 'Bu etkinlikte okutma süresi dışındayız. Bir terslik var gibiyse program ekibine yazabilirsin.',
    primary: 'done',
  },
  invalid: {
    tone: 'error',
    icon: 'qr',
    title: 'Bu QR tanıdık gelmedi',
    body: 'Etkinlik QR’ı değil ya da yenilenmiş olabilir. Ekrandaki güncel QR’ı okutmayı dene.',
    primary: 'rescan',
    secondary: 'done',
  },
  'not-member': {
    tone: 'error',
    icon: 'people',
    title: 'Katılım kaydedilemedi',
    body: 'O gün için squad üyeliğini göremedik. Program ekibine yazman yeterli.',
    primary: 'done',
  },
  'location-denied': {
    tone: 'warn',
    icon: 'pin',
    title: 'Konum izni gerekiyor',
    body: 'Orada olduğunu anlamak için konumuna yalnız okuttuğun anda bir kez bakıyoruz. İzni Ayarlar’dan açabilirsin.',
    primary: 'settings',
    secondary: 'retry',
  },
  'location-unavailable': {
    tone: 'warn',
    icon: 'pin',
    title: 'Konumunu bulamadık',
    body: 'Konum servisleri açık mı? Bir bakıp tekrar dener misin?',
    primary: 'retry',
    secondary: 'done',
  },
  failed: {
    tone: 'error',
    icon: 'wifi-off',
    title: 'Katılım kaydedilemedi',
    body: 'İnternetine bir bakıp tekrar dener misin?',
    primary: 'retry',
    secondary: 'done',
  },
};

const NEXT_LABEL: Record<Next, string> = { done: 'Tamam', retry: 'Tekrar dene', rescan: 'Yeniden okut', settings: 'Ayarları aç' };

/**
 * QR ile etkinlik katılımı (revizyon task 28). Bugün ekranındaki "QR okut" düğmesinden açılır. Kamera izni istenmeden
 * önce nedeni anlatılır; izin kalıcı olarak reddedildiyse ayarlara giden yol gösterilir. Okutulan kod
 * gunluk.check_in'e konumla birlikte gönderilir; sonuç (başarılı, zaten katıldın, uzaktasın, süre dışında,
 * geçersiz QR) iç ayrıntı olmadan gösterilir.
 */
export default function ScanScreen() {
  const params = useLocalSearchParams<{ event?: string }>();
  const eventTitle = typeof params.event === 'string' && params.event.trim() !== '' ? params.event : null;
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning' });
  // Kamera aynı kodu art arda birkaç kez bildirir; ilk okumadan sonra yenisi işlenmez.
  const busy = useRef(false);

  const run = async (token: string | null) => {
    setPhase({ kind: 'checking' });
    const result = token === null ? 'invalid' : await checkIn(token);
    setPhase({ kind: 'result', result, token });
  };

  const onScanned = (scan: BarcodeScanningResult) => {
    if (busy.current) return;
    busy.current = true;
    void run(tokenFromQr(scan.data));
  };

  const rescan = () => {
    busy.current = false;
    setPhase({ kind: 'scanning' });
  };

  const act = (next: Next, token: string | null) => {
    if (next === 'done') router.back();
    else if (next === 'settings') void Linking.openSettings();
    else if (next === 'retry' && token !== null) void run(token);
    else rescan();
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
          <Text style={styles.title}>QR okut</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {eventTitle ?? 'Etkinlik katılımı'}
          </Text>
        </View>
        <View style={styles.round} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {permission === null ? (
          <ActivityIndicator color={RENK.metin} style={styles.loading} accessibilityLabel="Kamera hazırlanıyor" />
        ) : !permission.granted ? (
          <PermissionCard
            canAsk={permission.canAskAgain}
            onAsk={() => void requestPermission()}
            onSettings={() => void Linking.openSettings()}
          />
        ) : phase.kind === 'result' ? (
          <ResultCard result={phase.result} onAct={(next) => act(next, phase.token)} />
        ) : (
          <>
            <View style={styles.viewfinder}>
              <CameraView
                style={StyleSheet.absoluteFill}
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={phase.kind === 'scanning' ? onScanned : undefined}
                accessibilityLabel="QR okutma kamerası"
              />
              <View pointerEvents="none" style={styles.frame}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
              </View>
              {phase.kind === 'checking' ? (
                <View style={styles.checking} accessibilityLiveRegion="polite">
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.checkingText}>Kontrol ediliyor…</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.hint}>Etkinlik ekranındaki QR’ı çerçevenin içine getir.</Text>
            <View style={styles.info}>
              <Icon name="pin" color={RENK.ikincil} size={16} />
              <Text style={styles.infoText}>
                Etkinlik yerinde olduğunu doğrulamak için konumuna okuttuğun anda bir kez bakılır; konumun saklanmaz.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </StackScene>
  );
}

function PermissionCard({ canAsk, onAsk, onSettings }: { canAsk: boolean; onAsk: () => void; onSettings: () => void }) {
  return (
    <GlassView radius={24} style={styles.card}>
      <View style={[styles.badge, { backgroundColor: RENK.yumusak }]}>
        <Icon name="camera" color={RENK.turuncuKoyu} size={26} />
      </View>
      <Text style={styles.cardTitle} accessibilityRole="header">
        Kamera izni gerekiyor
      </Text>
      <Text style={styles.cardBody}>
        Katılımını kaydetmek için etkinlikteki QR’ı kamerayla okutman yeterli. Fotoğraf çekilmez, hiçbir görüntü kaydedilmez.
      </Text>
      {canAsk ? null : (
        <Text style={styles.cardNote}>Kamera izni daha önce kapatılmış; Ayarlar’dan açabilirsin.</Text>
      )}
      <GlassButton
        testID="scan-permission"
        label={canAsk ? 'Kameraya izin ver' : 'Ayarları aç'}
        height={52}
        onPress={canAsk ? onAsk : onSettings}
        icon={<Icon name={canAsk ? 'camera' : 'settings'} color={RENK.turuncuUstu} size={18} />}
        style={styles.cardButton}
      />
    </GlassView>
  );
}

function ResultCard({ result, onAct }: { result: CheckInResult; onAct: (next: Next) => void }) {
  const copy = RESULT_COPY[result];
  const tone = TONE[copy.tone];
  return (
    <GlassView radius={24} style={styles.card}>
      <View style={[styles.badge, styles.badgeLarge, { backgroundColor: tone.soft }]}>
        <Icon name={copy.icon} color={tone.color} size={34} bold />
      </View>
      <Text style={styles.cardTitle} accessibilityRole="header" accessibilityLiveRegion="polite">
        {copy.title}
      </Text>
      <Text style={styles.cardBody}>{copy.body}</Text>
      <GlassButton testID="scan-primary" label={NEXT_LABEL[copy.primary]} height={52} onPress={() => onAct(copy.primary)} style={styles.cardButton} />
      {copy.secondary ? (
        <GlassButton
          testID="scan-secondary"
          variant="clear"
          label={NEXT_LABEL[copy.secondary]}
          height={48}
          onPress={() => onAct(copy.secondary ?? 'done')}
          style={styles.cardButton}
        />
      ) : null}
    </GlassView>
  );
}

const CORNER = 34;

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  round: { width: 44 },
  titleBox: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  loading: { paddingVertical: 40 },
  viewfinder: { width: '100%', aspectRatio: 1, borderRadius: 28, overflow: 'hidden', backgroundColor: '#1F1300' },
  frame: { position: 'absolute', top: '16%', left: '16%', right: '16%', bottom: '16%' },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: RENK.turuncuAcik },
  cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 14 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 14 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 14 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 14 },
  checking: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(31,19,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  checkingText: { fontFamily: FONT.semibold, fontSize: 15, color: '#FFFFFF' },
  hint: { fontFamily: FONT.semibold, fontSize: 16, lineHeight: 22, color: RENK.metin, textAlign: 'center' },
  info: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  infoText: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, color: RENK.ikincil },
  card: { padding: 24, alignItems: 'center', gap: 10 },
  badge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  badgeLarge: { width: 72, height: 72, borderRadius: 36 },
  cardTitle: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin, textAlign: 'center' },
  cardBody: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  cardNote: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.turuncuKoyu, textAlign: 'center' },
  cardButton: { alignSelf: 'stretch', marginTop: 6 },
});
