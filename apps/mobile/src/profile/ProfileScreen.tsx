import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import CikisOnayi from '../giris/CikisOnayi';
import { RENK } from '../giris/tema';
import { initialsOf } from '../lib/person-name';
import { useAsyncData } from '../lib/use-async-data';
import { useReloadOnFocus } from '../lib/use-reload-on-focus';
import { useOturum } from '../oturum/OturumSaglayici';
import MyRequestsPanel from '../requests/MyRequestsPanel';
import Avatar from '../ui/Avatar';
import Icon from '../ui/Icon';
import { fetchProfile } from './profile-query';

/**
 * PROFİL: kişi bilgisi, çıkış ve Taleplerim (PO kararı: Talepler alt menüden Profil'in içine taşındı;
 * Kayıtlarım artık alt menüde ayrı sekmedir, bkz. app/(tabs)/records.tsx).
 */
export default function ProfileScreen() {
  const { kullanici, cikisYap } = useOturum();
  const [signOutOpen, setSignOutOpen] = useState(false);

  const { data: info, reload: reloadProfile } = useAsyncData(fetchProfile);
  useReloadOnFocus(reloadProfile);
  const displayName = info?.fullName ?? kullanici?.email ?? '';
  const details = [
    info?.roleName ?? null,
    info?.squadName ? `${info.squadName}${info.mentorName ? ` · Mentor: ${info.mentorName}` : ''}` : null,
  ].filter((line): line is string => line !== null);

  const header = (
    <View style={styles.identity}>
      <Avatar initials={info ? initialsOf(info.name, info.surname) : '?'} size={64} own />
      <View style={styles.identityText}>
        <Text testID="profile-name" style={styles.name} numberOfLines={2}>
          {displayName}
        </Text>
        {details.map((line) => (
          <Text key={line} style={styles.detail} numberOfLines={1}>
            {line}
          </Text>
        ))}
      </View>
      <Pressable
        testID="sign-out-button"
        onPress={() => setSignOutOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Çıkış yap"
        style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
      >
        <Icon name="logout" color={RENK.hata} size={20} />
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <MyRequestsPanel header={header} />

      <CikisOnayi
        gorunur={signOutOpen}
        onVazgec={() => setSignOutOpen(false)}
        onOnayla={() => {
          setSignOutOpen(false);
          void cikisYap();
        }}
      />
    </SafeAreaView>
  );
}

// Ölçüler tasarımdan: avatar 64, ad 20/26, çıkış butonu 44 daire (tehlike rengi).
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: RENK.zemin },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  identityText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 20, lineHeight: 26, fontWeight: '700', color: RENK.metin },
  detail: { fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  signOut: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: RENK.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
