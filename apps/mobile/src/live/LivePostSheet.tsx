import { useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { istanbulTimeOf } from '../lib/istanbul-time';
import { initialsOf } from '../lib/person-name';
import type { ProfileInfo } from '../profile/profile-query';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Avatar from '../ui/Avatar';
import Icon from '../ui/Icon';
import ImageViewerModal from '../ui/ImageViewerModal';
import { showToast } from '../ui/toast';
import LiveReactionRow from './LiveReactionRow';
import { deleteLivePost, type LivePost } from './live-store';

type Props = {
  /** Açık paylaşım; null ise sayfa kapalı. */
  post: LivePost | null;
  me: ProfileInfo | null;
  onClose: () => void;
};

// Akış paylaşımının ayrıntısı: alttan açılan sayfa (iOS'ta aşağı çekince kapanır). Fotoğraf tam genişlikte kendi oranında,
// metnin tamamı, tepki çubuğu; kendi paylaşımında "Sil". Silme onayı aynı sayfada sorulur (üst üste pencere açılmaz).
export default function LivePostSheet({ post, me, onClose }: Props) {
  // Kapanış animasyonu sürerken içerik boşalmasın diye son paylaşım tutulur.
  const [shown, setShown] = useState<LivePost | null>(post);
  if (post && post !== shown) setShown(post);

  return (
    <Modal visible={post !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} statusBarTranslucent>
      {shown ? <SheetBody key={shown.id} post={shown} me={me} onClose={onClose} /> : null}
    </Modal>
  );
}

function SheetBody({ post, me, onClose }: { post: LivePost; me: ProfileInfo | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [viewing, setViewing] = useState(false);
  const own = post.isMine;
  const photoWidth = width - 32;
  const ratio = post.width > 0 && post.height > 0 ? post.height / post.width : 1;
  const photoHeight = Math.min(photoWidth * ratio, height * 0.6);

  async function remove() {
    setRemoving(true);
    try {
      await deleteLivePost(post.id);
      showToast('Paylaşımın silindi.');
      onClose();
    } catch (error: unknown) {
      // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
      console.error('Anlık paylaşım silinemedi', error);
      showToast('Silinemedi; tekrar dener misin?');
      setRemoving(false);
      setConfirming(false);
    }
  }

  return (
    // Android'de sayfa tam ekran açılıyor ve durum çubuğunun altına giriyordu; kapat düğmesine dokunulamıyordu (test, 23 Aralık).
    <View style={[styles.sheet, Platform.OS === 'android' && { paddingTop: insets.top }]}>
      <View style={styles.grabber} />
      <View style={styles.top}>
        {post.author ? (
          <Avatar initials={initialsOf(post.author.name, post.author.surname)} size={36} />
        ) : (
          <Avatar initials={initialsOf(me?.name ?? '', me?.surname ?? '')} uri={me?.avatarUri ?? null} size={36} own />
        )}
        <View style={styles.who}>
          <Text style={styles.name} numberOfLines={1}>
            {post.author ? `${post.author.name} ${post.author.surname}` : (me?.fullName ?? 'Sen')}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {post.author ? `${post.author.squad} · ` : ''}
            {istanbulTimeOf(post.createdAt)}
          </Text>
        </View>
        <Pressable
          testID="live-sheet-close"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Kapat"
          hitSlop={8}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
        >
          <Icon name="close" color={RENK.metin} size={18} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        {/* Revize (Eda/Şule, 23 Aralık): fotoğrafa dokununca tam ekran açılır, kayıt detayındaki gibi büyütülür. */}
        <Pressable
          testID="live-sheet-photo"
          onPress={() => setViewing(true)}
          accessibilityRole="imagebutton"
          accessibilityLabel="Paylaşılan fotoğraf"
          accessibilityHint="Tam ekran açar"
          style={[styles.photo, { height: photoHeight }]}
        >
          <Image source={{ uri: post.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        </Pressable>
        <ImageViewerModal uri={viewing ? post.uri : null} accessibilityLabel="Paylaşılan fotoğraf" onClose={() => setViewing(false)} />
        <Text style={styles.text}>{post.text}</Text>
        <LiveReactionRow post={post} />

        {own ? (
          confirming ? (
            <View style={styles.confirm} accessibilityRole="alert">
              <Text style={styles.confirmText}>{"Paylaşım Akış'tan ve Topluluk'tan kalkar. Geri alınamaz."}</Text>
              <View style={styles.confirmRow}>
                <Pressable
                  onPress={() => setConfirming(false)}
                  disabled={removing}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.button, styles.buttonGhost, pressed && styles.pressed]}
                >
                  <Text style={styles.buttonGhostText}>Vazgeç</Text>
                </Pressable>
                <Pressable
                  testID="live-sheet-delete-confirm"
                  onPress={() => void remove()}
                  disabled={removing}
                  accessibilityRole="button"
                  accessibilityLabel="Paylaşımı sil"
                  style={({ pressed }) => [styles.button, styles.buttonDanger, pressed && styles.pressed]}
                >
                  {removing ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonDangerText}>Sil</Text>}
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              testID="live-sheet-delete"
              onPress={() => setConfirming(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.deleteLink, pressed && styles.pressed]}
            >
              <Icon name="trash" color={RENK.hata} size={16} />
              <Text style={styles.deleteText}>Paylaşımı sil</Text>
            </Pressable>
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: RENK.zemin },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: RENK.kenar, marginTop: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 },
  who: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 20, color: RENK.metin },
  sub: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 17, color: RENK.ikincil },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(118,118,128,0.14)' },
  pressed: { opacity: 0.7 },
  content: { paddingHorizontal: 16, gap: 14 },
  photo: { width: '100%', borderRadius: 20, overflow: 'hidden', backgroundColor: 'rgba(118,118,128,0.12)' },
  text: { fontFamily: FONT.medium, fontSize: 17, lineHeight: 24, color: RENK.metin },
  deleteLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 10 },
  deleteText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.hata },
  confirm: { gap: 12, padding: 14, borderRadius: 16, backgroundColor: RENK.hataZemin },
  confirmText: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 20, color: RENK.metin },
  confirmRow: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  buttonGhost: { backgroundColor: RENK.yuzey, borderWidth: 1, borderColor: RENK.kenar },
  buttonGhostText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.metin },
  buttonDanger: { backgroundColor: RENK.hata },
  buttonDangerText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
});
