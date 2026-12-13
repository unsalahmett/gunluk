import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RENK } from '../giris/tema';
import { useMembership } from '../oturum/membership';
import Icon, { type IconName } from '../ui/Icon';

type NavItemData = {
  label: string;
  icon: IconName;
  /** Tabs içindeki route adı; null ise sekme henüz yok (menüde pasif görünür). */
  routeName: string | null;
};

// Menü: Akış, Takvim, +, Kayıtlarım, Profil (PO kararı: Kayıtlarım menüde, Talepler Profil'in içinde).
// Kayıtlar sekmesi (tabs)/records.tsx'te; Talepler (GNL-2.6-T2) Profil ekranında.
const LEFT_ITEMS: NavItemData[] = [
  { label: 'Akış', icon: 'feed', routeName: 'index' },
  { label: 'Takvim', icon: 'calendar', routeName: 'calendar' },
];
const RIGHT_ITEMS: NavItemData[] = [
  { label: 'Kayıtlarım', icon: 'book', routeName: 'records' },
  { label: 'Profil', icon: 'profile', routeName: 'profile' },
];

type NavItemProps = NavItemData & {
  active: boolean;
  onPress: () => void;
};

function NavItem({ label, icon, routeName, active, onPress }: NavItemProps) {
  const enabled = routeName !== null;
  const color = active ? RENK.metin : RENK.ikincil;
  return (
    <Pressable
      disabled={!enabled}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled: !enabled }}
      style={[styles.item, active && styles.itemActive, !enabled && styles.itemInactive]}
    >
      <Icon name={icon} color={color} />
      <Text style={[styles.itemLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Alttan yüzen ana menü (tasarım: "Ana menü"). Seçili sekme Tabs durumundan gelir; `+` sarı tek odak ve
 * kayıt oluşturma ekranını açar (tasarım sistemi §2: ana eylem, her ekranda sabit yer).
 * Dokunma alanları ≥44 px; `+` görsel olarak 52 px.
 */
export default function BottomNav({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const activeName = state.routes[state.index]?.name;
  // 04 · GNL-4.2-T1 AC2: pasif katılımcıda `+` yok. Durum okunurken de çizilmez, sonradan kaybolmasın.
  const canCreate = useMembership() === 'active';

  const openTab = (routeName: string | null) => {
    if (routeName === null) return;
    const route = state.routes.find((candidate) => candidate.name === routeName);
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (routeName !== activeName && !event.defaultPrevented) navigateToTab(route.key);
  };

  const renderItem = (item: NavItemData) => (
    <NavItem
      key={item.label}
      {...item}
      active={item.routeName !== null && item.routeName === activeName}
      onPress={() => openTab(item.routeName)}
    />
  );

  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
      <View accessibilityRole="tablist" accessibilityLabel="Ana menü" style={styles.bar}>
        {LEFT_ITEMS.map(renderItem)}
        {canCreate ? (
          <Pressable
            testID="create-record-button"
            onPress={() => router.push('/create-record')}
            accessibilityRole="button"
            accessibilityLabel="Kayıt oluştur"
            style={({ pressed }) => [styles.plus, pressed && styles.plusPressed]}
          >
            <Icon name="plus" color={RENK.metin} size={24} />
          </Pressable>
        ) : (
          <View style={styles.plusSpace} />
        )}
        {RIGHT_ITEMS.map(renderItem)}
      </View>
    </View>
  );
}

// Ölçüler tasarımdan: kap yarıçapı 16 (§4.7 alt menü kabı), iç boşluk 6, `+` 52 daire, öğe en az 56 geniş.
const styles = StyleSheet.create({
  // Menü ekranın altında yüzer; arkasındaki boşluk ekran zeminiyle aynı renktir.
  wrapper: {
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: RENK.zemin,
  },
  bar: {
    padding: 6,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  item: {
    minWidth: 56,
    minHeight: 48,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemActive: { backgroundColor: RENK.yumusak },
  itemInactive: { opacity: 0.4 },
  itemLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  plus: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: RENK.vurgu,
  },
  plusPressed: { opacity: 0.85 },
  // `+` yokken sekmeler yerinden kaymasın diye aynı genişlikte boşluk.
  plusSpace: { width: 52, height: 52 },
});
