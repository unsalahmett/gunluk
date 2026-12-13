import { useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import { isSingleEmoji } from './emoji';

type EmojiPickerProps = {
  visible: boolean;
  /** Seçilen emoji; yalnız tek bir emoji olduğunda çağrılır. */
  onPick: (emoji: string) => void;
  onClose: () => void;
};

export const NOT_AN_EMOJI_MESSAGE = 'Yalnız tek bir emoji seçebilirsin.';

/**
 * 08 · GNL-5.3-T3 · "+" ile tepki: telefonun klavyesi açılır, kişi emoji klavyesinden herhangi bir emoji seçer.
 * Emoji dışında bir şey (harf, rakam, iki emoji) yazılırsa kaydedilmez, alan temizlenir ve uyarı çıkar (AC1).
 * Asıl kontrol veritabanında (gunluk.is_single_emoji); bu kontrol kişiyi istek atmadan uyarır.
 * Pencere ekranın üstünde açılır: klavye alanı örtmez.
 */
export default function EmojiPicker({ visible, onPick, onClose }: EmojiPickerProps) {
  const insets = useSafeAreaInsets();
  const inputRef = useRef<TextInputInstance>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setValue('');
    setError(null);
    onClose();
  };

  const handleChange = (text: string) => {
    const candidate = text.trim();
    if (candidate === '') {
      setValue('');
      return;
    }
    if (isSingleEmoji(candidate)) {
      onPick(candidate);
      close();
      return;
    }
    // Harf ya da birden çok emoji: kaydedilmez, alan boşaltılır.
    setValue('');
    setError(NOT_AN_EMOJI_MESSAGE);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
      // Android'de autoFocus pencere açılırken kaçabiliyor; açıldıktan sonra odaklanılır.
      onShow={() => inputRef.current?.focus()}
    >
      <Pressable style={[styles.backdrop, { paddingTop: insets.top + 72 }]} onPress={close} accessibilityLabel="Kapat">
        {/* İçerideki dokunuşlar arka plana geçip pencereyi kapatmasın. */}
        <Pressable style={styles.sheet} onPress={() => undefined} accessibilityViewIsModal>
          <Text style={styles.title} accessibilityRole="header">
            Bir emoji seç
          </Text>
          <Text style={styles.hint}>Klavyendeki emoji tuşuna basıp istediğin emojiye dokun.</Text>
          <TextInput
            ref={inputRef}
            testID="emoji-input"
            value={value}
            onChangeText={handleChange}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            // Kişisel öneri ve otomatik doldurma emojiyi bozmasın.
            autoComplete="off"
            textAlign="center"
            style={[styles.input, error && styles.inputError]}
            accessibilityLabel="Emoji"
            accessibilityHint="Klavyeden bir emoji seç"
          />
          {error ? (
            <Text testID="emoji-error" style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}
          <Pressable
            onPress={close}
            accessibilityRole="button"
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          >
            <Text style={styles.cancelText}>Vazgeç</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, paddingHorizontal: 24, backgroundColor: 'rgba(33,33,33,0.45)' },
  sheet: { backgroundColor: RENK.zemin, borderRadius: 16, padding: 20, gap: 12 },
  title: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  hint: { fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  input: {
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    fontSize: 32,
    color: RENK.metin,
  },
  inputError: { borderColor: RENK.hata },
  error: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
  cancel: { height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  pressed: { opacity: 0.7 },
  cancelText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.metin },
});
