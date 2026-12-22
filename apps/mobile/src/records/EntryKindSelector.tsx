import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import GlassMenu, { type GlassMenuOption } from '../ui/glass/GlassMenu';
import Icon from '../ui/Icon';
import Text from '../ui/AppText';
import { KIND_STYLES } from './EntryKindBadge';
import { kindLabel } from './record-labels';
import { PICKABLE_KINDS, type RecordKind } from './record-types';

type EntryKindSelectorProps = {
  /** Seçili tür; form her açılışta türsüz (null) başlar, önceden seçili tür yoktur. */
  value: RecordKind | null;
  onChange: (kind: RecordKind) => void;
  /** Kaydetmeye çalışıldı ama tür seçilmedi: alanın altında "Tür seçin" uyarısı çıkar. */
  showWarning?: boolean;
};

const OPTIONS: readonly GlassMenuOption<RecordKind>[] = PICKABLE_KINDS.map((kind) => ({
  value: kind,
  label: kindLabel(kind),
  iconBackground: KIND_STYLES[kind].background,
  icon: <Icon name={KIND_STYLES[kind].icon} color={KIND_STYLES[kind].color} size={15} bold />,
}));

/**
 * Kayıt türü seçimi (GNL-1.3-T2): 52 px cam tür seçici; basınca menü düğmenin yerinde açılır (tasarım kuralları §7).
 * Tür seçilmemişse "Tür seç" yazar; kaydetmeye çalışınca alanın altında "Tür seçin" uyarısı görünür.
 * Türü değiştirmek yazılan metne dokunmaz (AC4).
 */
export default function EntryKindSelector({ value, onChange, showWarning = false }: EntryKindSelectorProps) {
  return (
    <View style={styles.root}>
      <Text style={styles.label}>Kayıt türü</Text>
      <GlassMenu
        variant="field"
        testID="entry-kind-trigger"
        menuTestID="entry-kind"
        accessibilityLabel="Kayıt türü"
        placeholder="Tür seç"
        options={OPTIONS}
        value={value}
        dotColor={value ? KIND_STYLES[value].color : undefined}
        onChange={onChange}
      />
      {value === null && showWarning ? (
        <Text testID="entry-kind-warning" accessibilityLiveRegion="polite" style={styles.warning}>
          Tür seçin
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
  label: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
  warning: { fontFamily: FONT.semibold, fontSize: 13, lineHeight: 18, color: RENK.hata },
});
