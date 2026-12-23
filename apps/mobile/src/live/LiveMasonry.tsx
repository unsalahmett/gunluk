import { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { RENK } from '../giris/tema';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { initialsOf } from '../lib/person-name';
import type { ProfileInfo } from '../profile/profile-query';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Avatar from '../ui/Avatar';
import { liveReactionsOf } from './live-reactions';
import type { LivePost } from './live-store';
import LivePostSheet from './LivePostSheet';

/** Sütunlar arası ve kutucuklar arası boşluk. */
const GAP = 10;
/** Fotoğraf oranı (yükseklik / genişlik) bu aralıkta tutulur: çok uzun ya da çok basık kare ızgarayı bozmasın. */
const MIN_RATIO = 0.75;
const MAX_RATIO = 1.6;
/** Fotoğrafın altındaki metin ve kişi satırının yaklaşık yüksekliği (sütun dengelemek için). */
const CAPTION_ESTIMATE = 64;

type Props = {
  posts: LivePost[];
  me: ProfileInfo | null;
  /** Yatay iç boşluk (ekranın iki yanı); sütun genişliği buna göre hesaplanır. */
  horizontalPadding: number;
};

// Akış ızgarası (Sueda'nın 20 Aralık kararı: kart destesi yerine Pinterest benzeri iki sütun).
// Her paylaşımda fotoğraf ve metin var. Fotoğraf kendi oranında görünür; paylaşım hep kısa kalan sütuna eklenir, böylece
// okuma sırası yukarıdan aşağı yeniden eskiye kalır. Kutucukta metnin ilk iki satırı, kişi, saat ve tepki özeti;
// dokununca alttan ayrıntı sayfası açılır (büyük fotoğraf, metnin tamamı, tepki verme, kendi paylaşımını silme).
export default function LiveMasonry({ posts, me, horizontalPadding }: Props) {
  const { width } = useWindowDimensions();
  const columnWidth = (width - horizontalPadding * 2 - GAP) / 2;
  const [open, setOpen] = useState<LivePost | null>(null);
  // Ayrıntıda tepki değişince kutucuklardaki özet tazelensin.
  const [version, setVersion] = useState(0);

  const columns = useMemo(() => {
    const result: [LivePost[], LivePost[]] = [[], []];
    const heights = [0, 0];
    for (const post of posts) {
      const target = heights[0] <= heights[1] ? 0 : 1;
      result[target].push(post);
      heights[target] += columnWidth * ratioOf(post) + CAPTION_ESTIMATE + GAP;
    }
    return result;
  }, [posts, columnWidth]);

  return (
    <View testID="live-grid" style={styles.grid}>
      {columns.map((column, columnIndex) => (
        <View key={columnIndex} style={[styles.column, { width: columnWidth }]}>
          {column.map((post) => (
            <Tile key={post.id} post={post} me={me} width={columnWidth} version={version} onPress={() => setOpen(post)} />
          ))}
        </View>
      ))}
      <LivePostSheet
        post={open}
        me={me}
        onClose={() => {
          setOpen(null);
          setVersion((current) => current + 1);
        }}
      />
    </View>
  );
}

export function ratioOf(post: LivePost): number {
  const ratio = post.width > 0 && post.height > 0 ? post.height / post.width : 1;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio));
}

function Tile({ post, me, width, version, onPress }: { post: LivePost; me: ProfileInfo | null; width: number; version: number; onPress: () => void }) {
  const author = post.author ? `${post.author.name} ${post.author.surname}` : (me?.fullName ?? 'Sen');
  const reactions = useReactionSummary(post, version);
  return (
    <Pressable
      testID={`live-tile-${post.id}`}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${author}, ${istanbulTimeOf(post.createdAt)}. ${post.text}`}
      accessibilityHint="Paylaşımı açar"
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.photo, { width, height: width * ratioOf(post) }]}>
        <Image source={{ uri: post.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      </View>
      <Text style={styles.text} numberOfLines={2}>
        {post.text}
      </Text>
      <View style={styles.meta}>
        {post.author ? (
          <Avatar initials={initialsOf(post.author.name, post.author.surname)} size={20} />
        ) : (
          <Avatar initials={initialsOf(me?.name ?? '', me?.surname ?? '')} uri={me?.avatarUri ?? null} size={20} own />
        )}
        <Text style={styles.metaText} numberOfLines={1}>
          {post.author ? post.author.name : 'Sen'} · {istanbulTimeOf(post.createdAt)}
        </Text>
        {reactions ? (
          <Text style={styles.reactions} numberOfLines={1}>
            {reactions}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** "❤️ 6": en çok bırakılan tepki ve toplam sayı; tepki yoksa null. `version` ayrıntıdan dönünce özeti tazeler. */
function useReactionSummary(post: LivePost, version: number): string | null {
  return useMemo(() => {
    const state = liveReactionsOf(post);
    // Revize (Eda, 23 Aralık): tek emoji ve toplam sayı ("❤️ 3") yanıltıyordu; her emoji kendi sayısıyla yazılır.
    const shown = state.counts.filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
    if (shown.length === 0) return null;
    return shown.map((item) => `${item.emoji} ${item.count}`).join('  ');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version, ayrıntıda verilen tepkiden sonra yeniden hesaplatır.
  }, [post, version]);
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', alignItems: 'flex-start', gap: GAP },
  column: { gap: 14 },
  tile: { gap: 6 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  photo: { borderRadius: 16, overflow: 'hidden', backgroundColor: 'rgba(118,118,128,0.12)' },
  text: { paddingHorizontal: 2, fontFamily: FONT.semibold, fontSize: 14, lineHeight: 19, color: RENK.metin },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  metaText: { flex: 1, fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  reactions: { fontFamily: FONT.bold, fontSize: 12, color: RENK.ikincil },
});
