import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Avatar from '../ui/Avatar';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import {
  canDeleteComment,
  canEditComment,
  commentAgeLabel,
  commentTone,
  type EntryComment,
} from './comment-rules';

type Props = {
  comments: EntryComment[];
  status: 'loading' | 'ready' | 'error';
  viewerId: string;
  /** Kaydın sahibi: onun yorumu da renkli. */
  entryOwnerId: string;
  now: number;
  /** Son işlemin hatası (gönderme, düzenleme, silme); yoksa null. */
  actionError: string | null;
  onRetry: () => void;
  onEdit: (comment: EntryComment) => void;
  onDelete: (id: string) => void;
};

/**
 * R · T-13 · Kayıt detayındaki yorumlar (Sueda'nın tasarımı, yerel tasarım çalışması #189): başlık ve sayı, altında
 * eskiden yeniye yorumlar; boşken ilk yorumu davet eden kısa bir not. Veri gunluk.entry_comments'ten
 * (use-entry-comments.ts). "Sil" yalnız kendi yorumunda; "Düzenle" yalnız kendi yorumunda ve ilk 15 dk içinde
 * (PO kararı, 21 Aralık). Asıl kural veritabanında; buradaki yalnız düğmeyi gösterip gizler.
 */
export default function CommentList({
  comments,
  status,
  viewerId,
  entryOwnerId,
  now,
  actionError,
  onRetry,
  onEdit,
  onDelete,
}: Props) {
  const confirmDelete = (id: string) =>
    Alert.alert('Yorum silinsin mi?', 'Bu işlem geri alınamaz.', [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: () => onDelete(id) },
    ]);

  return (
    <View style={styles.root} testID="comment-list">
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Yorumlar
        </Text>
        {status === 'ready' && comments.length > 0 ? (
          <View style={styles.countPill}>
            <Text style={styles.countText}>{comments.length}</Text>
          </View>
        ) : null}
      </View>

      {actionError ? (
        <Text style={styles.errorText} accessibilityRole="alert">
          {actionError}
        </Text>
      ) : null}

      {status === 'loading' ? (
        <ActivityIndicator style={styles.loading} />
      ) : status === 'error' ? (
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.retry} testID="comment-retry">
          <Text style={styles.errorText}>Yorumlar yüklenemedi. Tekrar dene.</Text>
        </Pressable>
      ) : comments.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="chat" color={RENK.baglanti} size={18} />
          </View>
          <Text style={styles.emptyText}>Henüz yorum yok. İlk yorumu sen yaz.</Text>
        </View>
      ) : (
        comments.map((comment) => {
          const tone = commentTone(comment.userId, viewerId, entryOwnerId);
          const own = tone === 'mine';
          const byOwner = comment.userId === entryOwnerId;
          const editable = canEditComment(comment, viewerId, now);
          const deletable = canDeleteComment(comment, viewerId);
          const name = own ? 'Sen' : (comment.author.name ?? 'Katılımcı');
          const age = commentAgeLabel(comment.createdAt, now);
          const actions = [
            ...(editable ? [{ name: 'edit', label: 'Yorumu düzenle' }] : []),
            ...(deletable ? [{ name: 'delete', label: 'Yorumu sil' }] : []),
          ];
          return (
            <View
              key={comment.id}
              style={styles.row}
              accessible
              accessibilityLabel={`${name}${byOwner ? ', kayıt sahibi' : ''}, ${age}${comment.editedAt ? ', düzenlendi' : ''}: ${comment.body}`}
              accessibilityActions={actions.length > 0 ? actions : undefined}
              onAccessibilityAction={(event) => {
                if (event.nativeEvent.actionName === 'delete') confirmDelete(comment.id);
                if (event.nativeEvent.actionName === 'edit') onEdit(comment);
              }}
            >
              <Avatar initials={comment.author.initials} size={34} own={own} uri={comment.author.avatarUrl} />
              <View style={[styles.bubble, tone !== 'other' && styles.bubbleMine]}>
                <View style={styles.meta}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={styles.age}>{age}</Text>
                  {comment.editedAt ? <Text style={styles.age}>· Düzenlendi</Text> : null}
                </View>
                <Text style={styles.body} selectable>
                  {comment.body}
                </Text>
                {editable || deletable ? (
                  <View style={styles.actions} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                    {editable ? (
                      <Pressable
                        testID={`comment-edit-${comment.id}`}
                        onPress={() => onEdit(comment)}
                        hitSlop={10}
                        style={styles.deleteButton}
                      >
                        <Text style={styles.deleteText}>Düzenle</Text>
                      </Pressable>
                    ) : null}
                    {deletable ? (
                      <Pressable
                        testID={`comment-delete-${comment.id}`}
                        onPress={() => confirmDelete(comment.id)}
                        hitSlop={10}
                        style={styles.deleteButton}
                      >
                        <Text style={styles.deleteText}>Sil</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, marginTop: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  countPill: { minWidth: 24, height: 22, paddingHorizontal: 7, borderRadius: 11, backgroundColor: RENK.yumusak, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: FONT.bold, fontSize: 12, color: RENK.baglanti },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  emptyIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: RENK.yumusak, alignItems: 'center', justifyContent: 'center' },
  emptyText: { flex: 1, fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  bubble: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.78)',
    borderRadius: 18,
    // Sivri köşe avatara bakar: balon, yorumu yazan kişiden çıkıyormuş gibi görünür.
    borderTopLeftRadius: 2,
    borderWidth: 1,
    borderColor: 'rgba(33,33,33,0.05)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 3,
  },
  // Kendi yorumun ve kayıt sahibinin yorumu renkli: konuşmada kimin yazdığı tek bakışta ayrılır.
  bubbleMine: { backgroundColor: RENK.yumusak, borderColor: 'rgba(250,183,88,0.55)' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontFamily: FONT.bold, fontSize: 14, lineHeight: 19, color: RENK.metin },
  age: { fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 21, color: RENK.metin },
  actions: { flexDirection: 'row', gap: 16 },
  deleteButton: { alignSelf: 'flex-start', marginTop: 2 },
  loading: { alignSelf: 'flex-start', paddingVertical: 6 },
  retry: { minHeight: 44, justifyContent: 'center' },
  errorText: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.hata },
  deleteText: { fontFamily: FONT.semibold, fontSize: 12, color: RENK.ikincil },
});
