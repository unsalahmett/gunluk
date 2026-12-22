import { Image, StyleSheet, View, type ImageResizeMode, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Görsel filtreleri (yerel tasarım prototipi). Filtre görselin üstüne karışım modlu (mix-blend-mode) katmanlarla çizilir:
 * dosyaya işlenmez, yalnız ekranda görünür. Filtreyi yüklenen dosyaya işlemek için yerel (native) bir görsel işleme
 * kütüphanesi ve yeni bir geliştirme derlemesi gerekir.
 */
export type ImageFilter = 'none' | 'vivid' | 'nostalgia' | 'mono';

export const IMAGE_FILTERS: { value: ImageFilter; label: string }[] = [
  { value: 'none', label: 'Orijinal' },
  { value: 'vivid', label: 'Canlı' },
  { value: 'nostalgia', label: 'Nostalji' },
  { value: 'mono', label: 'Siyah beyaz' },
];

type Layer = { color: string; blend: ViewStyle['mixBlendMode'] };

const LAYERS: Record<ImageFilter, Layer[]> = {
  none: [],
  // Canlı: sıcak yumuşak ışık renkleri doyurur ve karşıtlığı artırır.
  vivid: [
    { color: 'rgba(255, 120, 40, 0.42)', blend: 'soft-light' },
    { color: 'rgba(0, 60, 120, 0.22)', blend: 'overlay' },
    { color: 'rgba(0, 0, 0, 0.22)', blend: 'soft-light' },
  ],
  // Nostalji: sararmış kâğıt tonu ve solmuş koyular.
  nostalgia: [
    { color: 'rgba(240, 200, 140, 0.55)', blend: 'multiply' },
    { color: 'rgba(70, 45, 20, 0.28)', blend: 'screen' },
  ],
  // Siyah beyaz: gri katman doygunluğu sıfırlar; hafif yumuşak ışık karşıtlık katar.
  mono: [
    { color: '#808080', blend: 'saturation' },
    { color: 'rgba(0, 0, 0, 0.12)', blend: 'overlay' },
  ],
};

type Props = {
  uri: string;
  filter?: ImageFilter;
  style?: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  accessibilityLabel?: string;
};

/** Filtreli görsel: kapsayıcısını doldurur. */
export function FilteredImage({ uri, filter = 'none', style, resizeMode = 'cover', accessibilityLabel }: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode={resizeMode} accessibilityLabel={accessibilityLabel} />
      {LAYERS[filter].map((layer, index) => (
        <View
          key={index}
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: layer.color, mixBlendMode: layer.blend }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', isolation: 'isolate' },
});
