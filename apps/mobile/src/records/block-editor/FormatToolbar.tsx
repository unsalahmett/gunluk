import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../../giris/tema';
import { FONT } from '../../theme/fonts';
import Text from '../../ui/AppText';
import GlassView from '../../ui/glass/GlassView';
import Icon from '../../ui/Icon';
import type { Marks, ToggleMark } from './rich-text';

/** Alt çizgi renkleri (yalnız alt çizgiye uygulanır; yazı rengi değişmez). */
export const UNDERLINE_COLORS = [
  { color: '#E8368F', label: 'Pembe' },
  { color: RENK.turuncuKoyu, label: 'Turuncu' },
  { color: '#8A4A2B', label: 'Kahverengi' },
  { color: '#212121', label: 'Siyah' },
  { color: '#F4A6C1', label: 'Açık pembe' },
  { color: '#7E4FC0', label: 'Mor' },
  { color: '#2FA35B', label: 'Yeşil' },
  { color: '#2F8FE0', label: 'Mavi' },
] as const;

type Props = {
  /** Seçimde (ya da imleçte) geçerli biçim: düğmeler buna göre açık görünür. */
  marks: Marks;
  onToggle: (mark: ToggleMark) => void;
  onUnderline: (color: string) => void;
  imageDisabled: boolean;
  imageCount: number;
  imageLimit: number;
  onAddImage: () => void;
  onDone: () => void;
};

/**
 * Klavyenin üstünde yüzen biçim çubuğu: görsel ekle | kalın, italik, alt çizgi (renkli), üstü çizili | klavyeyi kapat.
 * Alt çizgi düğmesi renk seçicisini açar; seçilen renk seçili yazının altını o renkle çizer.
 */
export default function FormatToolbar({
  marks,
  onToggle,
  onUnderline,
  imageDisabled,
  imageCount,
  imageLimit,
  onAddImage,
  onDone,
}: Props) {
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <View style={styles.root} pointerEvents="box-none">
      {paletteOpen ? (
        <GlassView variant="clear" radius={22} style={styles.palette}>
          <View style={styles.paletteGrid} accessibilityRole="radiogroup" accessibilityLabel="Alt çizgi rengi">
            {UNDERLINE_COLORS.map(({ color, label }) => {
              const active = marks.underline === color;
              return (
                <Pressable
                  key={color}
                  onPress={() => {
                    onUnderline(color);
                    setPaletteOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={`${label} alt çizgi`}
                  accessibilityState={{ checked: active }}
                  hitSlop={4}
                  style={[styles.swatchRing, active && { borderColor: color }]}
                >
                  <View style={[styles.swatch, { backgroundColor: color }]} />
                </Pressable>
              );
            })}
          </View>
        </GlassView>
      ) : null}

      <GlassView variant="clear" radius={26} style={styles.bar}>
        <ToolButton
          label={`Fotoğraf çek, ${imageCount} / ${imageLimit}`}
          disabled={imageDisabled}
          onPress={onAddImage}
        >
          <Icon name="camera" color={imageDisabled ? RENK.pasifIkon : RENK.metin} size={20} />
        </ToolButton>
        <View style={styles.divider} />
        <ToolButton label="Kalın" active={marks.bold} onPress={() => onToggle('bold')}>
          <Text style={[styles.glyph, styles.glyphBold, marks.bold && styles.glyphActive]}>B</Text>
        </ToolButton>
        <ToolButton label="İtalik" active={marks.italic} onPress={() => onToggle('italic')}>
          <Text style={[styles.glyph, styles.glyphItalic, marks.italic && styles.glyphActive]}>I</Text>
        </ToolButton>
        <ToolButton
          label="Alt çizgi rengi"
          active={marks.underline !== null || paletteOpen}
          onPress={() => setPaletteOpen((open) => !open)}
        >
          <View style={styles.underlineGlyph}>
            <Text style={[styles.glyph, (marks.underline !== null || paletteOpen) && styles.glyphActive]}>U</Text>
            <View style={[styles.underlineBar, { backgroundColor: marks.underline ?? RENK.turuncuKoyu }]} />
          </View>
        </ToolButton>
        <ToolButton label="Üstü çizili" active={marks.strike} onPress={() => onToggle('strike')}>
          <Text style={[styles.glyph, styles.glyphStrike, marks.strike && styles.glyphActive]}>S</Text>
        </ToolButton>
        <View style={styles.divider} />
        <ToolButton label="Klavyeyi kapat" onPress={onDone}>
          <Icon name="chevron-down" color={RENK.metin} size={20} />
        </ToolButton>
      </GlassView>
    </View>
  );
}

function ToolButton({
  label,
  active = false,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      style={({ pressed }) => [styles.tool, active && styles.toolActive, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 6, gap: 2 },
  tool: { width: 42, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  toolActive: { backgroundColor: RENK.metin },
  divider: { width: 1, height: 22, marginHorizontal: 4, backgroundColor: 'rgba(30, 34, 40, 0.12)' },
  glyph: { fontFamily: FONT.semibold, fontSize: 18, lineHeight: 22, color: RENK.metin },
  glyphBold: { fontFamily: FONT.bold },
  glyphItalic: { fontFamily: 'Nunito_400Regular_Italic' },
  glyphStrike: { textDecorationLine: 'line-through' },
  glyphActive: { color: '#FFFFFF' },
  underlineGlyph: { alignItems: 'center' },
  underlineBar: { width: 14, height: 3, borderRadius: 1.5, marginTop: -1 },
  palette: { paddingHorizontal: 14, paddingVertical: 12 },
  paletteGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 4 * 42, rowGap: 8, justifyContent: 'space-between' },
  swatchRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 28, height: 28, borderRadius: 14 },
  pressed: { opacity: 0.6 },
});
