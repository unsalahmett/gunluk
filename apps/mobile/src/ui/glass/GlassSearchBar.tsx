// Arama çubuğu (docs/tasarim/design-rules.md §7): 48 px berrak cam hap, solda büyüteç, yazınca beliren temizle düğmesi.
// Yazdıkça liste süzülür; Enter gerekmez. Odakta alan 1.025 büyür, büyüteç 1.15 büyüyüp -8° döner (§6; hareketi azalt açıksa yok).
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { useReducedMotion } from '../../lib/use-reduced-motion';
import { FONT } from '../../theme/fonts';
import { TextInput } from '../AppText';
import Icon from '../Icon';
import GlassView from './GlassView';

type GlassSearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  testID?: string;
  /** Çubuk ekrana gelir gelmez yazma alanına odaklanır (ör. arama düğmesine basınca açılan çubuk). */
  autoFocus?: boolean;
};

export default function GlassSearchBar({ value, onChangeText, placeholder, testID, autoFocus }: GlassSearchBarProps) {
  const reduced = useReducedMotion();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const [focus] = useState(() => new Animated.Value(0));
  const [clearScale] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    if (reduced) return;
    Animated.spring(focus, { toValue: focused ? 1 : 0, speed: 14, bounciness: 8, useNativeDriver: true }).start();
  }, [focused, reduced, focus]);

  const hasText = value.length > 0;
  useEffect(() => {
    if (reduced) {
      clearScale.setValue(hasText ? 1 : 0);
      return;
    }
    Animated.spring(clearScale, { toValue: hasText ? 1 : 0, speed: 16, bounciness: 14, useNativeDriver: true }).start();
  }, [hasText, reduced, clearScale]);

  return (
    <Animated.View
      style={[styles.wrap, { transform: [{ scale: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.025] }) }] }]}
    >
      <GlassView variant="clear" radius={24} style={styles.bar}>
        {/* Çubuğun her yerine (büyüteç, kenar boşluğu) dokunmak yazma alanına odaklanır; yalnız yazı alanı değil. */}
        <Pressable
          onPress={() => inputRef.current?.focus()}
          accessible={false}
          importantForAccessibility="no"
          style={StyleSheet.absoluteFill}
        />
        <Animated.View
          pointerEvents="none"
          style={{
            transform: [
              { scale: focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] }) },
              { rotate: focus.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-8deg'] }) },
            ],
          }}
        >
          <Icon name="search" color={RENK.ikincil} size={20} />
        </Animated.View>
        <TextInput
          ref={inputRef}
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={RENK.ikincil}
          onFocus={() => setFocused(true)}
          autoFocus={autoFocus}
          onBlur={() => setFocused(false)}
          returnKeyType="search"
          submitBehavior="blurAndSubmit"
          autoCorrect={false}
          accessibilityLabel={placeholder}
          style={styles.input}
        />
        {/* Yazı yokken düğme yer kaplamaz: yazı alanı (örn. "Talep ara") tam genişliği kullanır. */}
        <Animated.View
          style={[{ transform: [{ scale: clearScale }] }, !hasText && styles.clearHidden]}
          pointerEvents={hasText ? 'auto' : 'none'}
        >
          <Pressable
            onPress={() => onChangeText('')}
            accessibilityRole="button"
            accessibilityLabel="Aramayı temizle"
            // Dokunma alanı 44 × 44; görünen daire 24 px kalır (tasarım §4).
            style={styles.clearHit}
          >
            <View style={styles.clear}>
              <Icon name="close" color={RENK.metin} size={16} />
            </View>
          </Pressable>
        </Animated.View>
      </GlassView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // `flex: 1` alt alta dizilen bir kapta yüksekliği sıfırlıyordu (Topluluk'ta altındaki içerik üstüne biniyordu);
  // flexGrow satırda genişler, sütunda kendi yüksekliğini korur.
  wrap: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  // Girdi 16 px: iOS yakınlaştırmasın (tasarım §3: girdi en az 16).
  input: { flex: 1, minWidth: 0, height: 48, padding: 0, fontFamily: FONT.regular, fontSize: 16, color: RENK.metin },
  clearHidden: { width: 0, overflow: 'hidden' },
  clearHit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  clear: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(33,33,33,0.08)' },
});
