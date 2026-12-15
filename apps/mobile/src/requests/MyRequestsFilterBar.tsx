import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassMenu, { type GlassMenuOption } from '../ui/glass/GlassMenu';
import GlassSearchBar from '../ui/glass/GlassSearchBar';
import Icon, { type IconName } from '../ui/Icon';
import type { MyRequestsFilterOptions, MyRequestsFilters, OwnerFilter } from './my-requests-filters';
import { requestStatusColors, requestTypeColors } from './request-badge-colors';

// Durum menüsündeki ikonlar (tasarım: Açık saat, Üstlenildi kişi, Yanıtlandı konuşma, Kapandı onay).
const STATUS_ICONS: Record<string, IconName> = { open: 'clock', closed: 'check', answered: 'chat' };

type Props = {
  /** Tablodan okunan seçenekler; okunamadıysa null: yalnız arama çubuğu görünür. */
  options: MyRequestsFilterOptions | null;
  value: MyRequestsFilters;
  onChange: (filters: MyRequestsFilters) => void;
  query: string;
  onQueryChange: (query: string) => void;
};

// "Tümü" seçeneğinin değeri; tür kimlikleri (uuid) ve durum kodlarıyla çakışmaz.
const ALL = 'all';

// Talepler üst çubuğu (docs/tasarim/design-rules.md §7; 34 · GNL-2.R2): solda arama çubuğu, sağda üç 48 px yuvarlak
// cam filtre düğmesi (Tür: çizgi ikon, Kimin: kişiler, Durum: üç nokta); her biri düğmenin altında açılan menüdür.
// Seçili filtre düğmede nokta, altta kaldırılabilir etiket olarak görünür; etiketteki çarpı o filtreyi Tümü'ye döndürür.
// Tür ve durum seçenekleri tablodan gelir (my-requests-filters.ts); durum adları tablodaki gibidir (Kapandı).
export default function MyRequestsFilterBar({ options, value, onChange, query, onQueryChange }: Props) {
  const typeOptions: GlassMenuOption<string>[] = [
    { value: ALL, label: 'Tümü', icon: <Icon name="filter" color={RENK.pasifIkon} size={16} bold />, iconBackground: RENK.bgMuted },
    ...(options?.types ?? []).map((type) => {
      const colors = requestTypeColors(type.label);
      return {
        value: type.value,
        label: type.label,
        icon: <Icon name="requests" color={colors.color} size={16} bold />,
        iconBackground: colors.background,
      };
    }),
  ];
  const statusOptions: GlassMenuOption<string>[] = [
    { value: ALL, label: 'Tümü', icon: <Icon name="filter" color={RENK.pasifIkon} size={16} bold />, iconBackground: RENK.bgMuted },
    ...(options?.statuses ?? []).map((status) => {
      const colors = requestStatusColors(status.value);
      return {
        value: status.value,
        label: status.label,
        icon: <Icon name={STATUS_ICONS[status.value] ?? 'people'} color={colors.color} size={16} bold />,
        iconBackground: colors.background,
      };
    }),
  ];

  const ownerOptions: GlassMenuOption<OwnerFilter>[] = [
    { value: 'all', label: 'Tümü', icon: <Icon name="people" color={RENK.pasifIkon} size={16} bold />, iconBackground: RENK.bgMuted },
    { value: 'mine', label: 'Benim', icon: <Icon name="profile" color={RENK.turuncuKoyu} size={16} bold />, iconBackground: RENK.yumusak },
  ];

  const typeLabel = typeOptions.find((option) => option.value === value.typeId)?.label ?? null;
  const statusLabel = statusOptions.find((option) => option.value === value.status)?.label ?? null;

  return (
    <View style={styles.bar}>
      <View style={styles.row}>
        <GlassSearchBar
          testID="requests-search"
          value={query}
          onChangeText={onQueryChange}
          placeholder="Talepler arasında ara"
        />
        {options ? (
          <>
            <GlassMenu
              variant="round"
              testID="requests-filter-type"
              menuTestID="requests-filter-type-menu"
              accessibilityLabel="Tür filtresi"
              menuTitle="Tür"
              options={typeOptions}
              value={value.typeId ?? ALL}
              onChange={(next) => onChange({ ...value, typeId: next === ALL ? null : next })}
              active={value.typeId !== null}
              icon={<Icon name="filter" color={RENK.metin} size={22} />}
            />
            <GlassMenu
              variant="round"
              testID="requests-filter-owner"
              menuTestID="requests-filter-owner-menu"
              accessibilityLabel="Kimin filtresi"
              menuTitle="Kimin"
              options={ownerOptions}
              value={value.owner}
              onChange={(next) => onChange({ ...value, owner: next })}
              active={value.owner !== 'all'}
              icon={<Icon name="people" color={RENK.metin} size={22} />}
            />
            <GlassMenu
              variant="round"
              testID="requests-filter-status"
              menuTestID="requests-filter-status-menu"
              accessibilityLabel="Durum filtresi"
              menuTitle="Durum"
              options={statusOptions}
              value={value.status ?? ALL}
              onChange={(next) => onChange({ ...value, status: next === ALL ? null : next })}
              active={value.status !== null}
              icon={<Icon name="dots" color={RENK.metin} size={22} />}
            />
          </>
        ) : null}
      </View>
      {typeLabel !== null && value.typeId !== null ? (
        <FilterTag label={`Tür: ${typeLabel}`} onRemove={() => onChange({ ...value, typeId: null })} />
      ) : null}
      {value.owner === 'mine' ? (
        <FilterTag label="Kimin: Benim" onRemove={() => onChange({ ...value, owner: 'all' })} />
      ) : null}
      {statusLabel !== null && value.status !== null ? (
        <FilterTag label={`Durum: ${statusLabel}`} onRemove={() => onChange({ ...value, status: null })} />
      ) : null}
    </View>
  );
}

// Listenin üstündeki kaldırılabilir etiket (dokunma alanı 44 px yüksekliğinde).
function FilterTag({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <Pressable
      onPress={onRemove}
      accessibilityRole="button"
      accessibilityLabel={`${label} filtresini kaldır`}
      style={({ pressed }) => [styles.tag, pressed && styles.pressed]}
    >
      <Text style={styles.tagText} numberOfLines={1}>
        {label}
      </Text>
      <Icon name="close" color={RENK.metin} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 8, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch' },
  tag: {
    minHeight: 44,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 22,
    backgroundColor: RENK.yumusak,
    borderWidth: 1,
    borderColor: RENK.turuncuKoyu,
  },
  tagText: { flexShrink: 1, fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.metin },
  pressed: { opacity: 0.7 },
});
