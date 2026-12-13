import { useCallback, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import ZoomableImage from '../ui/ZoomableImage';
import type { RecordImage } from './record-types';

type Props = {
  images: RecordImage[];
  /** Açık görselin sırası; null iken görüntüleyici kapalıdır. */
  openIndex: number | null;
  onClose: () => void;
};

/**
 * 26 · GNL-1.7-T3 (AC2): kayıt detayında dokunulan görsel tam ekran açılır; yana kaydırarak diğer görsellere
 * geçilir. Görseller detaydaki sırayla (eklenme sırası) gelir.
 */
export default function RecordImageViewer({ images, openIndex, onClose }: Props) {
  return (
    <Modal
      visible={openIndex !== null}
      animationType="fade"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      {/* Modal kendi ağacında güvenli alan bilgisini almak için sağlayıcı ister. */}
      <SafeAreaProvider>
        {openIndex !== null ? <Gallery images={images} initialIndex={openIndex} onClose={onClose} /> : null}
      </SafeAreaProvider>
    </Modal>
  );
}

type Size = { width: number; height: number };

function Gallery({
  images,
  initialIndex,
  onClose,
}: {
  images: RecordImage[];
  initialIndex: number;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const start = Math.min(Math.max(initialIndex, 0), images.length - 1);
  const [index, setIndex] = useState(start);
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set());
  // Sayfa boyutu görsel alanının gerçekte kapladığı yerden ölçülür; pencere boyutu bu alanla aynı değildir
  // (sistem çubukları, üst şerit). Ölçü gelmeden liste çizilmez, ilk görsel doğru sayfada açılır.
  const [size, setSize] = useState<Size | null>(null);
  // Görünen görsel büyütülmüşse liste kaydırması kapanır: büyük görseli sürüklemek sayfayı çevirmesin.
  const [zoomed, setZoomed] = useState(false);
  const onZoomChange = useCallback((value: boolean) => setZoomed(value), []);

  function onLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setSize((previous) =>
      previous && previous.width === width && previous.height === height ? previous : { width, height },
    );
  }

  // Sayfa kaydırma bitince görünen görselin sırası sayaca yazılır.
  function onScrollEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!size) return;
    const next = Math.round(event.nativeEvent.contentOffset.x / size.width);
    setIndex(Math.min(Math.max(next, 0), images.length - 1));
    // Sayfa değişince yeni görsel 1x'te başlar.
    setZoomed(false);
  }

  return (
    // Arka plan tam ekran siyahtır; görsel güvenli alanın içine sığdırılır. Böylece Dynamic Island, çentik ve
    // ana ekran çubuğu görselin hiçbir kısmını örtmez.
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.area} onLayout={onLayout}>
        {size ? (
          <FlatList
            data={images}
            keyExtractor={(image) => image.id}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed}
            extraData={index}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={start}
            getItemLayout={(_, i) => ({ length: size.width, offset: size.width * i, index: i })}
            onMomentumScrollEnd={onScrollEnd}
            renderItem={({ item, index: i }) => (
              // Genişlik ve yükseklik sabit verilir; flex kullanılmaz, yoksa yatay listede sayfa ekran genişliğinden
              // sapar ve kaydırma sayfaya oturmaz.
              <View style={[styles.page, size]}>
                {failed.has(item.id) ? (
                  <Text style={styles.error}>Görsel gösterilemedi.</Text>
                ) : (
                  // Sayfa ortalayan bir kap olduğundan ZoomableImage'a sabit boyutlu bir sarmalayıcı verilir.
                  <View style={size}>
                    <ZoomableImage
                      uri={item.source.uri}
                      accessibilityLabel={`Görsel ${i + 1} / ${images.length}`}
                      onZoomChange={i === index ? onZoomChange : undefined}
                      onError={(message) => {
                        console.error('Kayıt görseli gösterilemedi', message);
                        setFailed((previous) => new Set(previous).add(item.id));
                      }}
                    />
                  </View>
                )}
              </View>
            )}
          />
        ) : null}
      </View>
      {/* Kapat ve sayaç görselin üstünde yüzer; güvenli alanın tepesine (Island'ın hemen altına) hizalanır. */}
      <View style={[styles.top, { top: insets.top }]} pointerEvents="box-none">
        {images.length > 1 ? (
          <Text style={styles.counter} accessibilityLiveRegion="polite">
            {index + 1} / {images.length}
          </Text>
        ) : (
          <View />
        )}
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Text style={styles.closeText}>Kapat</Text>
        </Pressable>
      </View>
      <Text style={[styles.hint, { bottom: insets.bottom + 16 }]} pointerEvents="none">
        İki parmakla büyüt, çift dokunarak yakınlaş
      </Text>
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik; giriş ekranında da aynı kural, #46).
const MIN_TOUCH_SIZE = 48;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  page: { justifyContent: 'center', alignItems: 'center' },
  error: { color: '#fff', fontFamily: FONT.regular, fontSize: 15 },
  area: { flex: 1 },
  top: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  counter: {
    color: '#fff',
    fontFamily: FONT.semibold,
    fontSize: 15,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  close: {
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: 16,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  closeText: { fontFamily: FONT.bold, fontSize: 15, color: '#fff' },
  hint: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: FONT.regular, fontSize: 13, color: 'rgba(255,255,255,0.7)' },
  pressed: { opacity: 0.7 },
});
