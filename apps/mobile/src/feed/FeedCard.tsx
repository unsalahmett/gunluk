import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import EntryKindBadge from '../records/EntryKindBadge';
import TagList from '../records/TagList';
import Avatar from '../ui/Avatar';
import { CARD_SHADOW } from '../ui/card-shadow';
import { initialsOf } from '../lib/person-name';
import { useTapGuard } from '../lib/use-tap-guard';
import { formatEntryWhen } from './entry-time';
import { PREVIEW_LIMIT } from './feed-images';
import type { FeedEntry, FeedLivePost } from './feed-query';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';

type FeedCardProps = {
  entry: FeedEntry;
  /** İstanbul'daki bugün (YYYY-MM-DD); "Bugün" / "Dün" etiketi için. */
  today: string;
};

/**
 * Akıştaki kayıt kartı (tasarım: "Akış"): avatar, ad, "Squad · iterasyon · gün · saat", tür etiketi ve kayıt metni
 * (en çok 4 satır). Program dışı kayıtta iterasyon yazılmaz (04 · GNL-5.1-T4).
 * Karta dokununca kayıt detayı açılır; tepki yalnız detaydadır, kartta tepki görünmez (PO/kullanıcı isteği).
 * Okuma izni RLS'tedir: programdaki herkesin kaydının detayı açılır, "Düzenle" yalnız sahibine görünür.
 * Kartta tür etiketi, metin, etiketler (42 · GNL-1.14-T3) ve görseller var; yorum alanı ilgili task onaylanınca eklenecek.
 * Anlık Akış paylaşımında (R · T-12) tür yerine "Akış'tan" rozeti, metnin altında fotoğraf ve en altta zaman durur;
 * dokununca kayıt detayı değil Akış sekmesi açılır.
 */
export default function FeedCard({ entry, today }: FeedCardProps) {
  const tap = useTapGuard();
  const isLive = entry.source === 'live';
  const when = formatEntryWhen(entry.createdAt, today);
  // Paylaşımda ad altında yalnız ekip durur; zaman fotoğrafın altındadır.
  const meta =
    entry.source === 'live'
      ? (entry.squadName ?? '')
      : // Revize (Şükran/Eda, 23 Aralık): iterasyon/sprint adı kartlardan çıkarıldı.
        [entry.squadName, when].filter(Boolean).join(' · ');
  const content = (
    <>
      <View style={styles.header}>
        <Avatar
          initials={initialsOf(entry.authorInitials.name, entry.authorInitials.surname)}
          size={40}
          own={entry.isMine}
          uri={entry.authorAvatarUri}
        />
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {entry.authorName ?? 'Katılımcı'}
          </Text>
          {meta ? (
            // Uzun ekip ve iterasyon adında saat kesilmesin diye ikinci satıra geçebilir.
            <Text style={styles.meta} numberOfLines={2}>
              {meta}
            </Text>
          ) : null}
        </View>
        {isLive ? <LiveBadge /> : null}
      </View>
      {entry.source === 'live' ? (
        <LiveBody post={entry} when={when} />
      ) : (
        <>
          <EntryKindBadge kind={entry.kind} />
          <Text style={styles.body} numberOfLines={4}>
            {entry.body}
          </Text>
          <TagList tags={entry.tags} />
          {entry.images.previewUris.length > 0 ? (
            <View style={styles.images} accessibilityLabel={`${entry.images.count} görsel`}>
              {entry.images.previewUris.map((uri, index) => {
                const extra = index === PREVIEW_LIMIT - 1 ? entry.images.count - PREVIEW_LIMIT : 0;
                return (
                  <View key={uri} style={styles.imageBox}>
                    <Image source={{ uri }} style={styles.image} resizeMode="contain" />
                    {extra > 0 ? (
                      <View style={styles.more}>
                        <Text style={styles.moreText}>{`+${extra}`}</Text>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}
        </>
      )}
    </>
  );

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onTouchStart={tap.onTouchStart}
      onTouchMove={tap.onTouchMove}
      onPress={tap.guard(() =>
        entry.source === 'live'
          ? router.navigate('/live')
          : router.push({ pathname: '/my-records/[id]', params: { id: entry.id } }),
      )}
      accessibilityRole="button"
      accessibilityHint={isLive ? "Akış'ı açar" : 'Kaydın detayını açar'}
    >
      {content}
    </Pressable>
  );
}

/** Paylaşımın gövdesi: metin, fotoğraf, zaman. */
function LiveBody({ post, when }: { post: FeedLivePost; when: string }) {
  return (
    <View style={styles.liveBody}>
      {post.body ? <Text style={styles.body}>{post.body}</Text> : null}
      <View style={[styles.livePhoto, { aspectRatio: liveAspect(post.live) }]}>
        {/* Adres imzalanamadıysa görsel çizilmez, gri zemin kalır. */}
        {post.live.uri ? (
          <Image source={{ uri: post.live.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Paylaşılan fotoğraf" />
        ) : null}
      </View>
      <Text style={styles.meta} numberOfLines={1}>
        {when}
      </Text>
    </View>
  );
}

/** Anlık Akış paylaşımının fotoğrafı: liste akışı bozulmasın diye en fazla kare, en az 5:4 yatay. */
function liveAspect(live: FeedLivePost['live']): number {
  const ratio = live.width > 0 && live.height > 0 ? Math.min(1, Math.max(0.8, live.height / live.width)) : 1;
  return 1 / ratio;
}

/** Tür etiketinin yerinde: paylaşımın Anlık Akış'tan geldiğini söyler. */
function LiveBadge() {
  return (
    <View style={styles.liveBadge}>
      <Icon name="camera" color={RENK.turuncuUstu} size={12} bold />
      <Text style={styles.liveBadgeText}>{"Akış'tan"}</Text>
    </View>
  );
}

// Ölçüler tasarımdan: kart yarıçapı 18, iç boşluk 16, öğeler arası 12; ad 15/20, meta 13/16, metin 15/22.
const styles = StyleSheet.create({
  card: {
    backgroundColor: RENK.yuzey,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.7 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 20, color: RENK.pasifIkon },
  meta: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  images: { flexDirection: 'row', gap: 8 },
  imageBox: { flex: 1, height: 180, borderRadius: 14, overflow: 'hidden', backgroundColor: RENK.bgMuted },
  image: { width: '100%', height: '100%' },
  more: { position: 'absolute', right: 8, bottom: 8, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: 'rgba(33,33,33,0.72)' },
  moreText: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23, color: RENK.metin },
  liveBody: { gap: 10 },
  livePhoto: { width: '100%', borderRadius: 14, overflow: 'hidden', backgroundColor: 'rgba(118,118,128,0.12)' },
  liveBadge: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: RENK.yumusak,
  },
  liveBadgeText: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, color: RENK.turuncuUstu },
});
