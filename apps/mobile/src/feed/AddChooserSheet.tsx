import { useRef } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { useSheetRise } from '../ui/glass/use-sheet-rise';
import GlassView from '../ui/glass/GlassView';
import Icon, { type IconName } from '../ui/Icon';

export type AddChoice = 'record' | 'live';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Pencere tamamen kapandıktan sonra çağrılır (kapanan pencerenin üstüne yeni ekran açılınca iOS'ta görünmeyebilir). */
  onChoose: (choice: AddChoice) => void;
};

const OPTIONS: { value: AddChoice; title: string; body: string; where: string; icon: IconName; tint: string }[] = [
  {
    value: 'record',
    title: 'Günlüğe yaz',
    body: 'Bugün ne yaptın, ne öğrendin, kiminle ne konuştun?',
    where: "Günlüğüne kaydedilir, Topluluk'ta görünür",
    icon: 'journal',
    tint: RENK.yumusak,
  },
  {
    value: 'live',
    title: 'Anlık paylaş',
    body: 'O anın fotoğrafı ve birkaç kelime.',
    where: "Akış'ta paylaşılır",
    icon: 'camera',
    tint: '#E8E4FA',
  },
];

// Alt bardaki + (Sueda'nın 20 Aralık kararı): "Anlık paylaş" kartı Akış'ın üstünden kalktı, + iki seçenek sunar.
// Her seçenekte kaydın nereye gideceği açıkça yazar; kişi girmeden önce Günlük kaydı mı Akış paylaşımı mı yaptığını bilir.
// Formların içinde ikisi arasında geçiş yok: iki form çok farklı (tür + metin / kamera), seçim tek dokunuş, yanlış
// seçen geri dönüp öbürünü seçer. Son seçim hatırlanmaz; her seferinde bilinçli seçilir.
export default function AddChooserSheet({ visible, onClose, onChoose }: Props) {
  const pending = useRef<AddChoice | null>(null);

  const choose = (choice: AddChoice) => {
    if (Platform.OS === 'ios') {
      pending.current = choice;
      onClose();
    } else {
      onClose();
      onChoose(choice);
    }
  };

  const riseStyle = useSheetRise(visible);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      onDismiss={() => {
        const choice = pending.current;
        pending.current = null;
        if (choice) onChoose(choice);
      }}
    >
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Kapat">
        <Animated.View style={riseStyle}>
        <Pressable onPress={() => undefined} accessibilityViewIsModal style={styles.wrap}>
          <GlassView variant="clear" radius={28} style={styles.sheet}>
            <Text style={styles.title} accessibilityRole="header">
              Ne eklemek istersin?
            </Text>
            {OPTIONS.map((option) => (
              <Pressable
                key={option.value}
                testID={`add-choice-${option.value}`}
                onPress={() => choose(option.value)}
                accessibilityRole="button"
                accessibilityLabel={`${option.title}. ${option.body} ${option.where}.`}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <View style={[styles.icon, { backgroundColor: option.tint }]}>
                  <Icon name={option.icon} color={RENK.metin} size={22} />
                </View>
                <View style={styles.texts}>
                  <Text style={styles.optionTitle}>{option.title}</Text>
                  <Text style={styles.optionBody}>{option.body}</Text>
                  <Text style={styles.where}>{option.where}</Text>
                </View>
                <Icon name="chevron-right" color={RENK.ikincil} size={18} />
              </Pressable>
            ))}
            <Pressable testID="add-choice-cancel" onPress={onClose} accessibilityRole="button" style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
              <Text style={styles.cancelText}>Vazgeç</Text>
            </Pressable>
          </GlassView>
        </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,34,40,0.32)' },
  wrap: { padding: 12, paddingBottom: 22 },
  sheet: { padding: 16, gap: 10, backgroundColor: 'rgba(255,255,255,0.78)' },
  title: { fontFamily: FONT.bold, fontSize: 20, lineHeight: 26, color: RENK.metin, paddingHorizontal: 4, paddingBottom: 2 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: RENK.yuzey,
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.06)',
  },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  optionTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  optionBody: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19, color: RENK.ikincil },
  where: { marginTop: 4, fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, color: RENK.baglanti },
  cancel: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: RENK.borderStrong, marginTop: 4 },
  cancelText: { fontFamily: FONT.bold, fontSize: 16, color: RENK.metin },
  pressed: { opacity: 0.8 },
});
