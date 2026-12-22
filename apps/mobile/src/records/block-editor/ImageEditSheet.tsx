import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import GlassButton from '../../ui/glass/GlassButton';
import Icon from '../../ui/Icon';
import { showToast } from '../../ui/toast';
import { FilteredImage, IMAGE_FILTERS, type ImageFilter } from './image-filters';

export type EditedImage = { uri: string; width: number; height: number; filter: ImageFilter };

type Ratio = 'original' | 'square' | 'portrait' | 'wide';

const RATIOS: { value: Ratio; label: string }[] = [
  { value: 'original', label: 'Orijinal' },
  { value: 'square', label: 'Kare' },
  { value: 'portrait', label: '4:5' },
  { value: 'wide', label: '16:9' },
];

function ratioOf(value: Ratio, width: number, height: number): number {
  if (value === 'square') return 1;
  if (value === 'portrait') return 4 / 5;
  if (value === 'wide') return 16 / 9;
  return width > 0 && height > 0 ? width / height : 1;
}

type Props = {
  image: EditedImage | null;
  /** Düzenlemede filtreler kapalı: filtre dosyaya işlenmediği için kayda gitmez. */
  allowFilters: boolean;
  onCancel: () => void;
  onDone: (image: EditedImage) => void;
};

/**
 * Görsel düzenleyici (yerel tasarım prototipi): kırpma (oran seçip görseli kaydırarak), 90° döndürme ve filtre.
 * Kırpma ve döndürme dosyaya işlenir (expo-image-manipulator); filtre yalnız ekranda çizilir (bkz. image-filters).
 */
export default function ImageEditSheet({ image, allowFilters, onCancel, onDone }: Props) {
  return (
    <Modal visible={image !== null} animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      {image ? <Editor key={image.uri} initial={image} allowFilters={allowFilters} onCancel={onCancel} onDone={onDone} /> : null}
    </Modal>
  );
}

function Editor({ initial, allowFilters, onCancel, onDone }: { initial: EditedImage } & Omit<Props, 'image'>) {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [source, setSource] = useState({ uri: initial.uri, width: initial.width, height: initial.height });
  const [ratio, setRatio] = useState<Ratio>('original');
  const [filter, setFilter] = useState<ImageFilter>(initial.filter);
  const [tab, setTab] = useState<'crop' | 'filter'>('crop');
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);

  // Çerçeve: ekran genişliğine ve kalan yüksekliğe sığan en büyük, seçilen oranlı dikdörtgen.
  const r = ratioOf(ratio, source.width, source.height);
  const maxWidth = screenWidth - 40;
  const maxHeight = Math.max(200, screenHeight - insets.top - insets.bottom - 330);
  const frameWidth = Math.min(maxWidth, maxHeight * r);
  const frameHeight = frameWidth / r;
  // Görsel çerçeveyi doldurur (cover); taşan kısım kaydırılarak seçilir.
  const scale = source.width > 0 && source.height > 0 ? Math.max(frameWidth / source.width, frameHeight / source.height) : 1;
  const shownWidth = source.width * scale;
  const shownHeight = source.height * scale;
  const limitX = Math.max(0, (shownWidth - frameWidth) / 2);
  const limitY = Math.max(0, (shownHeight - frameHeight) / 2);
  const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

  // Sürükleme: görsel çerçevenin içinde kaydırılır, kenarda boşluk bırakmayacak kadar sınırlanır.
  const [drag, setDrag] = useState<{ pageX: number; pageY: number; base: { x: number; y: number } } | null>(null);
  const responder = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderGrant: (event: GestureResponderEvent) =>
      setDrag({ pageX: event.nativeEvent.pageX, pageY: event.nativeEvent.pageY, base: shownOffsetOf(offset) }),
    onResponderMove: (event: GestureResponderEvent) => {
      if (!drag) return;
      setOffset({
        x: clamp(drag.base.x + event.nativeEvent.pageX - drag.pageX, limitX),
        y: clamp(drag.base.y + event.nativeEvent.pageY - drag.pageY, limitY),
      });
    },
    onResponderRelease: () => setDrag(null),
    onResponderTerminate: () => setDrag(null),
  };
  function shownOffsetOf(value: { x: number; y: number }) {
    return { x: clamp(value.x, limitX), y: clamp(value.y, limitY) };
  }
  const shownOffset = { x: clamp(offset.x, limitX), y: clamp(offset.y, limitY) };

  const chooseRatio = (value: Ratio) => {
    setRatio(value);
    setOffset({ x: 0, y: 0 });
  };

  // Sola 90° döndürür: yeni dosya yazılır, kırpma sıfırlanır.
  const rotate = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const rendered = await ImageManipulator.manipulate(source.uri).rotate(-90).renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
      rendered.release();
      setSource({ uri: saved.uri, width: saved.width, height: saved.height });
      setOffset({ x: 0, y: 0 });
    } catch (error) {
      console.error('Görsel döndürülemedi', error);
      showToast('Görsel döndürülemedi. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  };

  const done = async () => {
    if (busy) return;
    const needsCrop = limitX > 0.5 || limitY > 0.5;
    if (!needsCrop) {
      onDone({ ...source, filter });
      return;
    }
    setBusy(true);
    try {
      const left = (frameWidth - shownWidth) / 2 + shownOffset.x;
      const top = (frameHeight - shownHeight) / 2 + shownOffset.y;
      const cropWidth = Math.min(source.width, Math.round(frameWidth / scale));
      const cropHeight = Math.min(source.height, Math.round(frameHeight / scale));
      const originX = Math.min(source.width - cropWidth, Math.max(0, Math.round(-left / scale)));
      const originY = Math.min(source.height - cropHeight, Math.max(0, Math.round(-top / scale)));
      const rendered = await ImageManipulator.manipulate(source.uri)
        .crop({ originX, originY, width: cropWidth, height: cropHeight })
        .renderAsync();
      const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
      rendered.release();
      onDone({ uri: saved.uri, width: saved.width, height: saved.height, filter });
    } catch (error) {
      console.error('Görsel kırpılamadı', error);
      showToast('Görsel kırpılamadı. Tekrar dene.');
      setBusy(false);
    }
  };

  const showFilters = allowFilters && tab === 'filter';

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.topBar}>
        <GlassButton
          testID="image-edit-cancel"
          variant="clear"
          height={44}
          accessibilityLabel="Vazgeç"
          onPress={onCancel}
          icon={<Icon name="close" color={RENK.metin} size={20} />}
          style={styles.round}
        />
        <Text style={styles.title} accessibilityRole="header">
          Görseli düzenle
        </Text>
        <GlassButton
          testID="image-edit-done"
          height={44}
          accessibilityLabel="Bitti"
          busy={busy}
          onPress={() => void done()}
          icon={<Icon name="check" color={RENK.turuncuUstu} size={20} bold />}
          style={styles.round}
        />
      </View>

      <View style={styles.stage}>
        <View style={[styles.frame, { width: frameWidth, height: frameHeight }]} {...responder}>
          <FilteredImage
            uri={source.uri}
            filter={filter}
            accessibilityLabel="Düzenlenen görsel"
            style={{
              position: 'absolute',
              width: shownWidth,
              height: shownHeight,
              left: (frameWidth - shownWidth) / 2 + shownOffset.x,
              top: (frameHeight - shownHeight) / 2 + shownOffset.y,
            }}
          />
          {/* Üçler kuralı çizgileri: yalnız kırparken. */}
          {tab === 'crop' ? (
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View style={[styles.gridV, { left: '33.33%' }]} />
              <View style={[styles.gridV, { left: '66.66%' }]} />
              <View style={[styles.gridH, { top: '33.33%' }]} />
              <View style={[styles.gridH, { top: '66.66%' }]} />
            </View>
          ) : null}
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
        </View>
        {tab === 'crop' && (limitX > 0.5 || limitY > 0.5) ? <Text style={styles.hint}>Görseli kaydırarak kadrajı seç</Text> : null}
      </View>

      <View style={styles.controls}>
        {showFilters ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {IMAGE_FILTERS.map((item) => {
              const active = filter === item.value;
              return (
                <Pressable
                  key={item.value}
                  testID={`image-filter-${item.value}`}
                  onPress={() => setFilter(item.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={item.label}
                  style={styles.filterItem}
                >
                  <FilteredImage uri={source.uri} filter={item.value} style={[styles.filterThumb, active && styles.filterThumbActive]} />
                  <Text style={[styles.filterLabel, active && styles.filterLabelActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : (
          <View style={styles.cropRow}>
            <Pressable
              testID="image-rotate"
              onPress={() => void rotate()}
              accessibilityRole="button"
              accessibilityLabel="Sola döndür"
              style={({ pressed }) => [styles.rotate, pressed && styles.pressed]}
            >
              <Icon name="rotate-left" color={RENK.metin} size={18} />
            </Pressable>
            <View style={styles.divider} />
            {RATIOS.map((item) => {
              const active = ratio === item.value;
              return (
                <Pressable
                  key={item.value}
                  testID={`image-ratio-${item.value}`}
                  onPress={() => chooseRatio(item.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={[styles.ratio, active && styles.ratioActive]}
                >
                  <Text style={[styles.ratioText, active && styles.ratioTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {allowFilters ? (
          <View style={styles.tabs} accessibilityRole="tablist">
            {(
              [
                { value: 'crop', label: 'Kırp ve döndür' },
                { value: 'filter', label: 'Filtre' },
              ] as const
            ).map((item) => {
              const active = tab === item.value;
              return (
                <Pressable
                  key={item.value}
                  testID={`image-tab-${item.value}`}
                  onPress={() => setTab(item.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  style={[styles.tab, active && styles.tabActive]}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const GRID = 'rgba(255,255,255,0.55)';

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F6F4F1' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16 },
  round: { width: 44 },
  title: { flex: 1, textAlign: 'center', fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  frame: { overflow: 'hidden', borderRadius: 6, backgroundColor: '#1E2228' },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: GRID },
  gridH: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: GRID },
  busy: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(30,34,40,0.3)' },
  hint: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  controls: { gap: 16, paddingHorizontal: 16 },
  cropRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  rotate: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  divider: { width: 1, height: 22, backgroundColor: 'rgba(33,33,33,0.12)', marginHorizontal: 2 },
  ratio: { height: 36, paddingHorizontal: 13, borderRadius: 18, justifyContent: 'center' },
  ratioActive: { backgroundColor: RENK.yumusak },
  ratioText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18, color: RENK.ikincil },
  ratioTextActive: { color: RENK.baglanti, fontFamily: FONT.bold },
  filterRow: { gap: 12, paddingHorizontal: 4 },
  filterItem: { alignItems: 'center', gap: 6 },
  filterThumb: { width: 68, height: 68, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  filterThumbActive: { borderColor: RENK.turuncuKoyu },
  filterLabel: { fontFamily: FONT.medium, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  filterLabelActive: { fontFamily: FONT.bold, color: RENK.metin },
  tabs: {
    flexDirection: 'row',
    alignSelf: 'center',
    padding: 4,
    borderRadius: 22,
    backgroundColor: 'rgba(33,33,33,0.06)',
  },
  tab: { height: 36, paddingHorizontal: 18, borderRadius: 18, justifyContent: 'center' },
  tabActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 18, color: RENK.ikincil },
  tabTextActive: { color: RENK.metin },
  pressed: { opacity: 0.6 },
});
