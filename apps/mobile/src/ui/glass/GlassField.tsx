// Form alanı (docs/tasarim/design-rules.md §7): berrak cam yüzey, köşe 14, girdi 16 px. Etiket üstte, hata altta kırmızı.
// Çok satırlı alan için `multiline` ve `minHeight` verilir. Odakta kenar turuncuya döner.
import { useState, type ComponentProps, type ComponentRef, type ReactNode, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text, { TextInput } from '../AppText';

type GlassFieldProps = ComponentProps<typeof TextInput> & {
  label?: string;
  error?: string | null;
  /** Etiketin sağında küçük yardımcı yazı (örn. karakter sayacı "12 / 2.000"). */
  hint?: ReactNode;
  minHeight?: number;
  /** Alana odaklanmak gerekirse (örn. eksik başlık). */
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
};

export default function GlassField({ label, error, hint, minHeight = 52, onFocus, onBlur, style, multiline, inputRef, ...input }: GlassFieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label || hint ? (
        <View style={styles.labelRow}>
          {label ? <Text style={styles.label}>{label}</Text> : <View />}
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        </View>
      ) : null}
      {/* Tasarım: beyaz zemin, 1,5 px koyu gri çerçeve; çok satırlı alanda 2 px siyah çerçeve (§7). */}
      <View
        style={[
          styles.box,
          { minHeight },
          multiline ? styles.boxMultiline : null,
          focused && styles.focused,
          error ? styles.errored : null,
        ]}
      >
        <TextInput
          ref={inputRef}
          multiline={multiline}
          placeholderTextColor={RENK.ikincil}
          accessibilityLabel={label}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { minHeight }, style]}
          {...input}
        />
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  hint: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, color: RENK.ikincil },
  input: { paddingHorizontal: 16, paddingVertical: 14, fontFamily: FONT.regular, fontSize: 16, lineHeight: 22, color: RENK.metin, textAlignVertical: 'top' },
  box: { borderRadius: 14, borderWidth: 1.5, borderColor: RENK.borderStrong, backgroundColor: 'rgba(255,255,255,0.92)' },
  boxMultiline: { borderRadius: 16, borderWidth: 2, borderColor: RENK.metin },
  focused: { borderColor: RENK.turuncuKoyu },
  errored: { borderColor: RENK.hata },
  error: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
});
