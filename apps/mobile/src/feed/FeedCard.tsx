import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RENK } from '../giris/tema';
import EntryKindBadge from '../records/EntryKindBadge';
import Avatar from '../ui/Avatar';
import { CARD_SHADOW } from '../ui/card-shadow';
import { initialsOf } from '../lib/person-name';
import ReactionBar from '../reactions/ReactionBar';
import { formatEntryWhen } from './entry-time';
import type { FeedEntry } from './feed-query';

type FeedCardProps = {
  entry: FeedEntry;
  /** İstanbul'daki bugün (YYYY-MM-DD); "Bugün" / "Dün" etiketi için. */
  today: string;
};

/**
 * Akıştaki kayıt kartı (tasarım: "Akış"): avatar, ad, "Squad · gün · saat", tür etiketi ve kayıt metni (en çok 4 satır).
 * Kendi kartına dokununca kayıt detayı açılır; detay ekranı yalnız kullanıcının kendi kaydı içindir (GNL-1.10-T3),
 * başkasının kartı dokunulmaz.
 * Altta tepki çubuğu (07 · GNL-5.3-T2). Yorum, etiket ve görsel alanları ilgili task'lar onaylanınca eklenecek.
 */
export default function FeedCard({ entry, today }: FeedCardProps) {
  const meta = [entry.squadName, formatEntryWhen(entry.createdAt, today)].filter(Boolean).join(' · ');
  const content = (
    <>
      <View style={styles.header}>
        <Avatar
          initials={initialsOf(entry.authorInitials.name, entry.authorInitials.surname)}
          size={40}
          own={entry.isMine}
        />
        <View style={styles.headerText}>
          <Text style={styles.name} numberOfLines={1}>
            {entry.authorName ?? 'Katılımcı'}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {meta}
          </Text>
        </View>
      </View>
      <EntryKindBadge kind={entry.kind} />
      <Text style={styles.body} numberOfLines={4}>
        {entry.body}
      </Text>
      <ReactionBar entryId={entry.id} viewerId={entry.viewerId} initial={entry.reactions} />
    </>
  );

  if (!entry.isMine) {
    return <View style={styles.card}>{content}</View>;
  }
  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push({ pathname: '/my-records/[id]', params: { id: entry.id } })}
      accessibilityRole="button"
      accessibilityHint="Kaydın detayını açar"
    >
      {content}
    </Pressable>
  );
}

// Ölçüler tasarımdan: kart yarıçapı 8, iç boşluk 16, öğeler arası 12; ad 15/20, meta 13/16, metin 15/22.
const styles = StyleSheet.create({
  card: {
    backgroundColor: RENK.yuzey,
    borderRadius: 8,
    padding: 16,
    gap: 12,
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.7 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: RENK.metin },
  meta: { fontSize: 13, lineHeight: 16, color: RENK.ikincil },
  body: { fontSize: 15, lineHeight: 22, color: RENK.metin },
});
