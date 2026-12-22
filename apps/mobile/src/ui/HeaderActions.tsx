import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { initialsOf } from '../lib/person-name';
import { useUnreadCount } from '../notifications/inbox';
import { fetchProfile, type ProfileInfo } from '../profile/profile-query';
import Text from './AppText';
import Avatar from './Avatar';
import GlassView from './glass/GlassView';
import Icon from './Icon';
import { usePressScale } from './glass/use-press-scale';

/** Başlık satırındaki yuvarlak düğmelerin (arama, zil, profil) ortak ölçüsü. */
export const HEADER_BUTTON_SIZE = 44;
const SIZE = HEADER_BUTTON_SIZE;

// Profil bilgisi ana sekmelerin üçünde de aynı; bir kez okunur, sekmeler arasında paylaşılır.
let profilePromise: Promise<ProfileInfo> | null = null;
function loadProfileOnce(): Promise<ProfileInfo> {
  if (!profilePromise) {
    profilePromise = fetchProfile().catch((error: unknown) => {
      profilePromise = null;
      throw error;
    });
  }
  return profilePromise;
}

/**
 * Ana sekmelerin sağ üst köşesi (revizyon 03): QR okutma, bildirim zili ve profil resmi. Okunmamış bildirim varsa zilde
 * turuncu bir sayı rozeti durur; profil resmi yoksa baş harfler görünür.
 */
export default function HeaderActions() {
  const [profile, setProfile] = useState<ProfileInfo | null>(null);

  useEffect(() => {
    let alive = true;
    loadProfileOnce()
      .then((info) => {
        if (alive) setProfile(info);
      })
      .catch((error: unknown) => console.error('Profil resmi okunamadı', error));
    return () => {
      alive = false;
    };
  }, []);

  const count = useUnreadCount();
  const bellLabel = count > 0 ? `Bildirimler, ${count} okunmamış` : 'Bildirimler';

  return (
    <View style={styles.row}>
      {/* Revize (Şükran, 22 Aralık): etkinlik katılımı için QR, zilin yanında yuvarlak düğme. */}
      <Pressed onPress={() => router.push('/scan')} label="QR okut" testID="header-qr">
        <GlassView variant="clear" radius={SIZE / 2} style={styles.round}>
          <Icon name="qr" color={RENK.metin} size={21} />
        </GlassView>
      </Pressed>
      <Pressed onPress={() => router.push('/notifications')} label={bellLabel} testID="header-bell">
        <GlassView variant="clear" radius={SIZE / 2} style={styles.round}>
          <Icon name="bell" color={RENK.metin} size={21} />
        </GlassView>
        {count > 0 ? (
          <View style={styles.badge} pointerEvents="none">
            <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
          </View>
        ) : null}
      </Pressed>
      <Pressed onPress={() => router.navigate('/profile')} label="Profil" testID="header-profile">
        <View style={styles.avatarRing}>
          <Avatar
            initials={profile ? initialsOf(profile.name, profile.surname) : '?'}
            uri={profile?.avatarUri}
            size={SIZE - 4}
            own
          />
        </View>
      </Pressed>
    </View>
  );
}

function Pressed({
  onPress,
  label,
  testID,
  children,
}: {
  onPress: () => void;
  label: string;
  testID: string;
  children: ReactNode;
}) {
  const { scale, pressIn, pressOut } = usePressScale();
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        testID={testID}
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={4}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: RENK.turuncuKoyu,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 12, fontWeight: '700' },
  avatarRing: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    padding: 2,
    backgroundColor: 'rgba(255,255,255,0.85)',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
});
