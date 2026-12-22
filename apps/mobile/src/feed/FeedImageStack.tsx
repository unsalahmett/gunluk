import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Icon from '../ui/Icon';
import Text from '../ui/AppText';

type Props = {
  /** İmzalı küçük resim adresleri, kayıttaki sırayla (en çok 3). İlki en öndedir. */
  uris: readonly string[];
  /** Kayıttaki toplam görsel sayısı; desteye sığmayanlar "+N" olur. */
  count: number;
  /** `compact`: Günlük kartı için daha küçük deste, çevresinde daha az boşluk. */
  size?: 'regular' | 'compact';
};

/** Kartların çevresindeki beyaz çerçeve. */
const BORDER = 3;
/**
 * Destedeki tek kartın ölçüsü (4:5 dikey), köşesi ve destenin kapladığı alan. Alan eğik kartların çoğunu içerir;
 * küçük taşma bilerek bırakılır ki görselle metin arasında boşluk kalmasın.
 */
const SIZES = {
  regular: { cardW: 100, cardH: 124, radius: 30, stageW: 132, stageH: 146 },
  compact: { cardW: 84, cardH: 104, radius: 24, stageW: 104, stageH: 116 },
} as const;

/**
 * Arkadaki kartların duruşu (öndekinden geriye doğru). Kart sayısına göre ilk N tanesi kullanılır;
 * tek görsel düz durur, iki ve üç görselde arkadakiler iki yana açılır.
 */
const POSES: Record<number, { rotate: string; x: number; y: number }[]> = {
  1: [{ rotate: '0deg', x: 0, y: 0 }],
  2: [
    { rotate: '-5deg', x: -6, y: 4 },
    { rotate: '8deg', x: 10, y: -6 },
  ],
  3: [
    { rotate: '-4deg', x: -4, y: 6 },
    { rotate: '9deg', x: 12, y: -6 },
    { rotate: '-12deg', x: -12, y: -4 },
  ],
};

/**
 * Akış kartında metnin sağındaki görsel destesi: görseller beyaz çerçeveli, köşeleri yumuşak kartlar
 * olarak üst üste ve hafif eğik durur. Öndeki ilk görseldir. Tamamı kayıt detayında görünür.
 */
export default function FeedImageStack({ uris, count, size = 'regular' }: Props) {
  const dims = SIZES[size];
  const shown = uris.slice(0, 3);
  // İmza alınamadıysa yine bir kart görünür; içinde görsel ikonu durur.
  const layers = shown.length > 0 ? shown : [null];
  const poses = POSES[layers.length];
  const extra = Math.max(0, count - shown.length);

  return (
    <View style={[styles.stage, { width: dims.stageW, height: dims.stageH }]} accessibilityLabel={`${count} görsel`}>
      {/* Arkadan öne çizilir: dizinin sonu en arkadadır. */}
      {[...layers.keys()].reverse().map((index) => {
        const pose = poses[index];
        return (
          <View
            key={layers[index] ?? 'empty'}
            style={[
              styles.card,
              { width: dims.cardW, height: dims.cardH, borderRadius: dims.radius },
              { transform: [{ translateX: pose.x }, { translateY: pose.y }, { rotate: pose.rotate }] },
            ]}
          >
            <View style={[styles.clip, { borderRadius: dims.radius - BORDER }]}>
              <StackImage uri={layers[index]} />
            </View>
          </View>
        );
      })}
      {extra > 0 ? (
        <View style={styles.more}>
          <Text style={styles.moreText}>{`+${extra}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

function StackImage({ uri }: { uri: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={styles.fallback}>
        <Icon name="image" color={RENK.ikincil} size={24} />
      </View>
    );
  }
  return <Image source={{ uri }} style={styles.image} resizeMode="cover" onError={() => setFailed(true)} />;
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', justifyContent: 'center' },
  card: {
    position: 'absolute',
    padding: BORDER,
    // Beyaz çerçeve beyaz kartta kaybolmasın diye yumuşak gölge; düz zemin gölgeyi verimli çizdirir.
    backgroundColor: '#FFFFFF',
    shadowColor: '#212121',
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  clip: { flex: 1, overflow: 'hidden', backgroundColor: RENK.bgMuted },
  image: { width: '100%', height: '100%' },
  fallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  more: {
    position: 'absolute',
    right: 10,
    bottom: 6,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(33,33,33,0.72)',
  },
  moreText: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
});
