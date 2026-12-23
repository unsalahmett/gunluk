import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Animated, PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text, { TextInput } from '../ui/AppText';
import Icon from '../ui/Icon';
import {
  ACTION_LABELS,
  canReopen,
  closedBadge,
  feedbackDecision,
  hintText,
  isValidReason,
  metaLine,
  progressOf,
  swipeAction,
  type OwnRequest,
  type RequestAction,
} from './own-requests-model';
import { requestTypeColors } from './request-badge-colors';
import { autoCloseText, formatClosedOn } from './request-status-text';
import { fetchResolutions, type Resolution } from './resolutions-query';

type Props = {
  request: OwnRequest;
  now: number;
  expanded: boolean;
  onToggle: () => void;
  /** İşlemi veritabanında yapar; başarılıysa true (liste yenilenir). Yeniden açmada gerekçe gelir. */
  onAction: (action: RequestAction, reason?: string) => Promise<boolean>;
  /**
   * Revize (Eda, 23 Aralık): kart sola çekilirken sayfa Açık/Kapanan arasında kayıyordu, işlem açılmıyordu. Parmak
   * işlemi olan bir kartın üstündeyken sayfa kaydırması durdurulur (true), parmak kalkınca geri açılır (false).
   */
  onSwipeLock?: (locked: boolean) => void;
};

const ACTION_WIDTH = 92;
const ACTION_COLORS: Record<RequestAction, string> = { withdraw: '#C2413B', resolve: '#2E8B57', reopen: RENK.turuncuKoyu };

/**
 * 34 · GNL-2.R2 · Talep kartı (Eda'nın demosu): dokununca yerinde açılır (ayrı ekran yok); sola kaydırınca duruma göre
 * tek işlem çıkar (Geri çek, Çözüldü, Yeniden aç), sonuna kadar kaydırınca işlem hemen başlar. Ekran okuyucuda aynı
 * işlem kartın "eylemler" menüsündedir. Açıkken: açıklama, ekibin yanıtı (çözüm mesajları) ve duruma göre metin
 * ve düğmeler. "Hayır" ve "Yeniden aç" gerekçe ister; talep Üstlenildi'ye döner (veritabanı kuralı).
 */
export default function OwnRequestCard({ request, now, expanded, onToggle, onAction, onSwipeLock }: Props) {
  const action = swipeAction(request, now);
  const colors = requestTypeColors(request.typeName);
  const progress = progressOf(request.status);
  const feedback = request.typeCode === 'feedback';
  const notNow = feedbackDecision(request)?.code === 'not_now'; // rozet yeşil değil, nötr
  // 35 · GNL-2.R3: Yanıtlandı talepte "X gün içinde kendiliğinden kapanacak.", son gün turuncu.
  const autoClose = request.status === 'answered' ? autoCloseText(request.statusChangedAt, now) : null;

  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false); // gerekçe kutusu açık mı
  // Revize (Eda, 23 Aralık): autoFocus, kart daha açılırken klavyeyi çağırıyordu; iOS alanı klavyenin üstüne
  // kaydıramıyor, alan yarım kalıyordu. Kutu yerleştikten sonra odaklanılır.
  const reasonRef = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!asking) return;
    const timer = setTimeout(() => reasonRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, [asking]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Ekibin yanıtı: kart açılınca okunur (Yanıtlandı ve Kapandı talepte).
  const [resolutions, setResolutions] = useState<Resolution[] | null>(null);
  const wantsResolutions = expanded && (request.status === 'answered' || request.status === 'closed');
  useEffect(() => {
    if (!wantsResolutions) return;
    let stale = false;
    fetchResolutions(request.id).then(
      (list) => {
        if (!stale) setResolutions(list);
      },
      (cause: unknown) => {
        console.error('Talebin yanıtı okunamadı', cause);
        if (!stale) setResolutions([]);
      },
    );
    return () => {
      stale = true;
    };
  }, [wantsResolutions, request.id, request.status]);

  // Sola kaydırma: yakalayıcı bir kez kurulur (ZoomableImage'daki gibi kapanışlı nesne); güncel işlem ve "işlemi
  // başlat" fonksiyonu efektte verilir.
  const [swipe] = useState(createSwipe);
  const snap = swipe.snap;

  async function run(next: RequestAction, withReason?: string) {
    setBusy(true);
    setError(null);
    const ok = await onAction(next, withReason);
    setBusy(false);
    if (ok) {
      setAsking(false);
      setReason('');
    } else {
      setError('İşlem yapılamadı. Talep değişmiş olabilir; liste yenilendi, tekrar dene.');
    }
  }

  /** Kaydırmayla ya da düğmeyle başlatılan işlem. Geri çekme onay ister; yeniden açma gerekçe ister. */
  function start(next: RequestAction) {
    if (next === 'reopen') {
      if (!expanded) onToggle();
      setAsking(true);
      return;
    }
    if (next === 'withdraw') {
      // Onay metni 35 · GNL-2.R3'ten (eski "İptal et" penceresi).
      Alert.alert('Talep iptal edilsin mi?', 'Sorumlular bu talebe artık bakmaz. Bu işlem geri alınamaz.', [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Geri çek', style: 'destructive', onPress: () => void run('withdraw') },
      ]);
      return;
    }
    void run(next);
  }
  useEffect(() => {
    swipe.setAction(action, () => {
      if (action) start(action);
    });
  });

  const a11yActions = action ? [{ name: action, label: ACTION_LABELS[action] }] : undefined;

  return (
    <View style={styles.card}>
      {action ? (
        <Animated.View
          style={[styles.behind, { opacity: swipe.translate.interpolate({ inputRange: [-12, 0], outputRange: [1, 0], extrapolate: 'clamp' }) }]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Pressable
            onPress={() => {
              snap(0);
              start(action);
            }}
            style={[styles.actionButton, { backgroundColor: ACTION_COLORS[action] }]}
          >
            <Icon name={action === 'withdraw' ? 'close' : action === 'resolve' ? 'check' : 'chevron-left'} color="#FFFFFF" size={20} bold />
            <Text style={styles.actionText}>{ACTION_LABELS[action]}</Text>
          </Pressable>
        </Animated.View>
      ) : null}
      <Animated.View
        style={[styles.face, { transform: [{ translateX: swipe.translate }] }]}
        {...swipe.panHandlers}
        onTouchStart={action ? () => onSwipeLock?.(true) : undefined}
        onTouchEnd={
          action
            ? () => {
                onSwipeLock?.(false);
                swipe.touchEnded();
              }
            : undefined
        }
        onTouchCancel={
          action
            ? () => {
                onSwipeLock?.(false);
                swipe.touchEnded();
              }
            : undefined
        }
      >
        <Pressable
          testID={`own-request-${request.id}`}
          onPress={() => {
            if (swipe.isOpen()) {
              snap(0);
              return;
            }
            // Başka bir kart açıksa önce o kapanır.
            closeOpenRequestCard();
            onToggle();
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${request.typeName}, ${request.title}. ${metaLine(request, now)}`}
          accessibilityActions={a11yActions}
          onAccessibilityAction={(event) => {
            const name = event.nativeEvent.actionName as RequestAction;
            if (name === action) start(name);
          }}
          style={styles.head}
        >
          <View style={[styles.icon, { backgroundColor: colors.background }]}>
            <Icon name={feedback ? 'star' : 'requests'} color={colors.color} size={17} bold />
          </View>
          <View style={styles.headText}>
            <Text style={styles.title} numberOfLines={expanded ? undefined : 2}>
              {request.title}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {metaLine(request, now)}
            </Text>
          </View>
          {request.status === 'closed' ? (
            <View style={[styles.solved, notNow && styles.notNow]}>
              <Text style={[styles.solvedText, notNow && styles.notNowText]}>{closedBadge(request)}</Text>
            </View>
          ) : null}
        </Pressable>
        {progress !== null ? (
          <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.barFill, { width: `${progress}%` }]} />
          </View>
        ) : null}

        {expanded ? (
          <View style={styles.body}>
            <Text style={styles.small}>
              Sen · {request.trackingNo}
            </Text>
            <Text style={styles.description} selectable>
              {request.description}
            </Text>

            {wantsResolutions && resolutions === null ? <ActivityIndicator color={RENK.ikincil} /> : null}
            {(resolutions ?? []).map((r) => (
              <View key={r.id} style={styles.reply}>
                <Text style={styles.replyWho}>
                  {r.senderName}
                  <Text style={styles.small}> · {r.senderRole}</Text>
                </Text>
                <Text style={styles.replyText} selectable>
                  {r.body}
                </Text>
              </View>
            ))}

            {request.status === 'answered' ? null : (
              <Text style={styles.hint}>{hintText(request, now, formatClosedOn(request.closedAt, now))}</Text>
            )}

            {asking ? (
              <View style={styles.ask}>
                <Text style={styles.askTitle}>{request.status === 'answered' ? 'Ne eksik kaldı?' : 'Ne tekrar etti?'}</Text>
                <TextInput
                  testID={`own-request-reason-${request.id}`}
                  value={reason}
                  onChangeText={setReason}
                  placeholder="Kısaca yaz, ekip yeniden baksın"
                  placeholderTextColor="#A9AFBA"
                  ref={reasonRef}
                  multiline
                  style={styles.reason}
                  accessibilityLabel="Gerekçe"
                />
                <View style={styles.row}>
                  <SmallButton label="Vazgeç" onPress={() => setAsking(false)} disabled={busy} />
                  <SmallButton
                    label="Gönder"
                    primary
                    disabled={busy || !isValidReason(reason)}
                    onPress={() => void run('reopen', reason)}
                  />
                </View>
              </View>
            ) : request.status === 'answered' ? (
              <View style={styles.ask}>
                <Text style={styles.askTitle}>Sorunun çözüldü mü?</Text>
                <View style={styles.row}>
                  <SmallButton label="Evet, çözüldü" primary disabled={busy} onPress={() => void run('resolve')} />
                  <SmallButton label="Hayır" disabled={busy} onPress={() => setAsking(true)} />
                </View>
                {autoClose ? (
                  <Text style={[styles.small, autoClose.lastDay && styles.lastDay]}>{autoClose.text}</Text>
                ) : null}
              </View>
            ) : request.status === 'open' ? (
              <View style={styles.row}>
                <SmallButton label="Geri çek" disabled={busy} onPress={() => start('withdraw')} />
              </View>
            ) : request.status === 'closed' && canReopen(request, now) ? (
              <View style={styles.row}>
                <SmallButton label="Yeniden aç" disabled={busy} onPress={() => setAsking(true)} />
              </View>
            ) : null}

            {busy ? <ActivityIndicator color={RENK.ikincil} /> : null}
            {error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Açık duran kart (aynı anda yalnız biri açık kalır). Liste kayınca ya da başka karta dokununca kapanır. */
let openCard: { close: () => void } | null = null;

/** Açık duran talep kartını kapatır (liste kaydırılınca, sekme değişince). */
export function closeOpenRequestCard() {
  openCard?.close();
}

/**
 * Kartın sola kaydırma hareketi: animasyon değeri, yakalayıcı ve güncel işlem (efektte verilir).
 * Revize (Eda, 23 Aralık): iOS'ta parmak kalkınca bırakma olayı bazen gelmiyor, kart yarıda takılı kalıyordu;
 * parmak kalkınca (onTouchEnd) kart hâlâ sürükleniyorsa en yakın yere (açık/kapalı) oturtulur.
 */
function createSwipe() {
  const translate = new Animated.Value(0);
  let x = 0;
  translate.addListener(({ value }) => {
    x = value;
  });
  let open = false;
  let dragging = false;
  let hasAction = false;
  let trigger: () => void = () => undefined;

  const self = { close: () => snap(0) };

  const snap = (to: number) => {
    open = to !== 0;
    if (open) {
      if (openCard && openCard !== self) openCard.close();
      openCard = self;
    } else if (openCard === self) {
      openCard = null;
    }
    Animated.spring(translate, { toValue: to, useNativeDriver: true, bounciness: 0, speed: 20 }).start();
  };

  const settle = (position: number) => {
    dragging = false;
    if (position < -(ACTION_WIDTH + 90)) {
      // Sonuna kadar kaydırınca işlem hemen başlar.
      snap(0);
      trigger();
    } else if (position < -ACTION_WIDTH / 2) {
      snap(-ACTION_WIDTH);
    } else {
      snap(0);
    }
  };

  const responder = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => hasAction && Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => {
      dragging = true;
      if (openCard && openCard !== self) openCard.close();
    },
    onPanResponderMove: (_e, g) => {
      const base = open ? -ACTION_WIDTH : 0;
      translate.setValue(Math.min(0, Math.max(-(ACTION_WIDTH + 140), base + g.dx)));
    },
    onPanResponderRelease: (_e, g) => settle((open ? -ACTION_WIDTH : 0) + g.dx),
    // Kart hareketi yakaladıktan sonra sayfa kaydırması onu elinden almasın.
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: () => settle(x),
  });

  return {
    translate,
    panHandlers: responder.panHandlers,
    snap,
    isOpen: () => open,
    /** Parmak kalktı: bırakma olayı gelmediyse kart yarıda kalmasın. */
    touchEnded: () => {
      if (dragging) settle(x);
    },
    setAction: (action: RequestAction | null, onTrigger: () => void) => {
      hasAction = action !== null;
      trigger = onTrigger;
      if (!hasAction && open) snap(0);
    },
  };
}

function SmallButton({
  label,
  onPress,
  primary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.small_button,
        primary ? styles.primary : styles.secondary,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, overflow: 'hidden', marginBottom: 10 },
  behind: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end' },
  actionButton: { width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', gap: 4 },
  actionText: { fontFamily: FONT.bold, fontSize: 12, color: '#FFFFFF' },
  // Revize (Eda, 23 Aralık): kart ve işlem tek parça görünsün; köşeleri dış kutu (card) keser, yüzün kendi köşesi yok.
  face: { backgroundColor: RENK.yuzey },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, padding: 14 },
  icon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  headText: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  meta: { fontFamily: FONT.regular, fontSize: 12.5, lineHeight: 17, color: RENK.ikincil },
  solved: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: '#E2F3E8', marginTop: 2 },
  solvedText: { fontFamily: FONT.bold, fontSize: 11, color: '#1E7A43' },
  notNow: { backgroundColor: '#F1ECE5' },
  notNowText: { color: RENK.ikincil },
  bar: { height: 4, borderRadius: 2, backgroundColor: '#EDE6DD', marginHorizontal: 14, marginTop: -4, marginBottom: 12, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2, backgroundColor: RENK.turuncuKoyu },
  body: { paddingHorizontal: 14, paddingBottom: 14, gap: 8 },
  small: { fontFamily: FONT.regular, fontSize: 12.5, color: RENK.ikincil },
  lastDay: { color: RENK.turuncuKoyu, fontFamily: FONT.semibold },
  description: { fontFamily: FONT.regular, fontSize: 14.5, lineHeight: 21, color: RENK.metin },
  reply: { borderRadius: 14, padding: 10, backgroundColor: '#F6F1EA', gap: 2 },
  replyWho: { fontFamily: FONT.bold, fontSize: 13, color: RENK.metin },
  replyText: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.metin },
  hint: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  ask: { borderRadius: 16, padding: 11, backgroundColor: '#FFF6EC', gap: 8 },
  askTitle: { fontFamily: FONT.bold, fontSize: 14, color: RENK.metin },
  reason: {
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E8DFD4',
    backgroundColor: RENK.yuzey,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: FONT.regular,
    fontSize: 15,
    color: RENK.metin,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', gap: 8 },
  small_button: { flex: 1, minHeight: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primary: { backgroundColor: RENK.turuncuKoyu },
  secondary: { backgroundColor: RENK.yuzey, borderWidth: 1, borderColor: '#E5DACD' },
  dimmed: { opacity: 0.55 },
  buttonText: { fontFamily: FONT.bold, fontSize: 14, color: RENK.metin },
  primaryText: { color: RENK.turuncuUstu },
  error: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
});
