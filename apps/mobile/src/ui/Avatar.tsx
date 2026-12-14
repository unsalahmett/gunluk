import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from './AppText';

type AvatarProps = {
  initials: string;
  size: number;
  /** Oturumdaki kişinin kendisi sarı, diğerleri yumuşak sarı (tasarım: "Akış", "Profil"). */
  own?: boolean;
  /** Profil resminin imzalı adresi. Yoksa ya da yüklenemezse baş harfler görünür. */
  uri?: string | null;
};

/** Yuvarlak avatar: profil resmi varsa resim, yoksa baş harfler. Adın yanında göründüğü için ekran okuyucudan gizlenir. */
export default function Avatar({ initials, size, own = false, uri }: AvatarProps) {
  // Adres değişince (yeni resim) hata durumu sıfırlansın diye hata, hangi adreste olduğuyla birlikte tutulur.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const showImage = typeof uri === 'string' && uri !== '' && failedUri !== uri;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: own ? RENK.vurgu : RENK.yumusak },
      ]}
    >
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => {
            console.error('Profil resmi gösterilemedi');
            setFailedUri(uri);
          }}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: size >= 56 ? 22 : 13 }]}>{initials}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', flex: 0, overflow: 'hidden' },
  initials: { fontFamily: FONT.bold, color: RENK.pasifIkon },
});
