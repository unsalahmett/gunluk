import { useState } from 'react';
import { Animated, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Avatar from '../ui/Avatar';
import Text from '../ui/AppText';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { usePressScale } from '../ui/glass/use-press-scale';
import { useKeyboardHeight } from '../ui/use-keyboard-height';
import { canSendComment, COMMENT_MAX_LENGTH } from './comment-rules';

type Props = {
  initials: string;
  /** Kişinin profil resmi (imzalı adres); yoksa baş harfler. */
  avatarUrl: string | null;
  /** Gönderim sürerken düğme kapalı. */
  sending: boolean;
  /**
   * Düzenlenen yorumun metni; doluysa alan bu metinle açılır, gönder metni değiştirir. Çağıran düzenlenen yorum
   * değişince bileşeni `key` ile yeniden kurar.
   */
  editingBody: string | null;
  onCancelEdit: () => void;
  /** true dönerse alan temizlenir; false (hata) dönerse metin alanda kalır, kişi tekrar dener. */
  onSend: (body: string) => Promise<boolean>;
};

/**
 * Detayın altında sabit yorum alanı: solda kişinin avatarı, ortada büyüyen yazı alanı (en çok 4 satır), sağda gönder.
 * Gönder yalnız yazı varken etkin; sınıra yaklaşınca kalan karakter görünür.
 */
export default function CommentComposer({ initials, avatarUrl, sending, editingBody, onCancelEdit, onSend }: Props) {
  const insets = useSafeAreaInsets();
  const editing = editingBody !== null;
  const [text, setText] = useState(editingBody ?? '');
  // Klavye açıkken alan klavyeye yapışır: alttaki güvenli alan boşluğu (ev çubuğu payı) o sırada gereksizdir.
  const keyboardOpen = useKeyboardHeight() > 0;
  const { scale, pressIn, pressOut } = usePressScale();
  const ready = canSendComment(text) && !sending;
  const remaining = COMMENT_MAX_LENGTH - text.length;

  const send = async () => {
    if (!ready) return;
    const ok = await onSend(text);
    if (ok) setText('');
  };

  return (
    <GlassView variant="clear" radius={0} style={[styles.wrap, { paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 10) }]}>
      {editing ? (
        <View style={styles.editBanner}>
          <Text style={styles.editText}>Yorumu düzenliyorsun</Text>
          <Pressable onPress={onCancelEdit} hitSlop={10} accessibilityRole="button" testID="comment-edit-cancel">
            <Text style={styles.editCancel}>Vazgeç</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.bar}>
      <Avatar initials={initials} size={32} own uri={avatarUrl} />
      <View style={styles.field}>
        <TextInput
          testID="comment-input"
          value={text}
          onChangeText={setText}
          placeholder="Yorum yaz…"
          placeholderTextColor={RENK.pasifIkon}
          multiline
          autoFocus={editing}
          maxLength={COMMENT_MAX_LENGTH}
          style={styles.input}
          accessibilityLabel="Yorum yaz"
        />
        {remaining <= 100 ? <Text style={styles.remaining}>{remaining}</Text> : null}
      </View>
      <Pressable
        testID="comment-send"
        onPress={() => void send()}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={editing ? 'Düzenlemeyi kaydet' : 'Yorumu gönder'}
        accessibilityState={{ disabled: !ready }}
        hitSlop={6}
      >
        <Animated.View style={[styles.send, !ready && styles.sendIdle, { transform: [{ scale }] }]}>
          <Icon name="send" color={ready ? RENK.turuncuUstu : RENK.pasifIkon} size={18} bold />
        </Animated.View>
      </Pressable>
      </View>
    </GlassView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(33,33,33,0.08)',
  },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  editBanner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 },
  editText: { fontFamily: FONT.medium, fontSize: 12, color: RENK.ikincil },
  editCancel: { fontFamily: FONT.semibold, fontSize: 12, color: RENK.baglanti },
  field: {
    flex: 1,
    minHeight: 40,
    maxHeight: 112,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(33,33,33,0.08)',
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  input: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 20, color: RENK.metin, paddingTop: 9, paddingBottom: 9, maxHeight: 100 },
  remaining: { position: 'absolute', right: 12, bottom: 3, fontFamily: FONT.medium, fontSize: 10, color: RENK.ikincil },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: RENK.turuncuKoyu, alignItems: 'center', justifyContent: 'center' },
  sendIdle: { backgroundColor: RENK.bgMuted },
});
