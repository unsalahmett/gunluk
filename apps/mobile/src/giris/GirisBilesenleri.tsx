// Giriş ekranlarında tekrar eden parçalar: ana buton, ikincil buton, uyarı kutusu, alan hatası.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import GlassButton from '../ui/glass/GlassButton';
import GlassView from '../ui/glass/GlassView';
import Icon from '../ui/Icon';
import { FONT } from '../theme/fonts';
import { RENK } from './tema';
import Text from '../ui/AppText';

type ButonProps = {
  baslik: string;
  onPress: () => void;
  pasif?: boolean;
  /** İşlem sürerken: buton pasif olur, yanında dönen gösterge çıkar. */
  mesgul?: boolean;
};

/** Ana eylem düğmesi: tam genişlik turuncu cam (docs/tasarim/design-rules.md §5, §7). */
export function AnaButon({ baslik, onPress, pasif = false, mesgul = false }: ButonProps) {
  return (
    <GlassButton
      label={baslik}
      onPress={onPress}
      disabled={pasif}
      busy={mesgul}
      height={52}
      style={styles.anaButon}
    />
  );
}

/** İkincil eylem: beyaz hap düğme (tehlikeli olursa yazı kırmızı). */
export function IkincilButon({
  baslik,
  onPress,
  tehlikeli = false,
}: {
  baslik: string;
  onPress: () => void;
  tehlikeli?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.ikincilButon, pressed && styles.basili]}
    >
      <Text style={[styles.ikincilMetin, tehlikeli && { color: RENK.hata }]}>{baslik}</Text>
    </Pressable>
  );
}

/** Ekranın üstündeki uyarı kutusu (bağlantı yok, çok fazla deneme): düz cam, tek cümle; bağlantı yoksa wifi-yok ikonu. */
export function UyariKutusu({ children, baglantiYok = false }: { children: ReactNode; baglantiYok?: boolean }) {
  return (
    <GlassView variant="flat" radius={18} style={styles.uyariKutusu}>
      <View accessibilityRole="alert" style={styles.uyariIc}>
        {baglantiYok ? <Icon name="wifi-off" color={RENK.hata} size={20} /> : null}
        <Text style={styles.uyariMetni}>{children}</Text>
      </View>
    </GlassView>
  );
}

/** Alanın altındaki kırmızı hata satırı (kayıtsız e-posta, geçersiz kod). */
export function AlanHatasi({ children }: { children: ReactNode }) {
  return (
    <Text accessibilityRole="alert" style={styles.alanHatasi}>
      {children}
    </Text>
  );
}

/** Giriş ekranlarının üstündeki marka satırı: turuncu altıgen + "Divizyon Günlüğü" (tasarım: Giris-Eposta). */
export function GirisLogo() {
  return (
    <View style={styles.logoSatir}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={24} height={28} viewBox="0 0 24 28">
          <Polygon points="12,0 24,7 24,21 12,28 0,21 0,7" fill={RENK.vurgu} />
          <Polygon points="12,9 17,12 17,16 12,19 7,16 7,12" fill={RENK.zemin} />
        </Svg>
      </View>
      <Text style={styles.logoYazi}>Divizyon Günlüğü</Text>
    </View>
  );
}

export const girisStilleri = StyleSheet.create({
  icerik: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 48,
    paddingBottom: 32,
  },
  baslik: {
    marginTop: 32,
    marginBottom: 6,
    fontFamily: FONT.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.68,
    color: RENK.metin,
  },
  aciklama: {
    marginBottom: 28,
    fontFamily: FONT.regular,
    fontSize: 15,
    lineHeight: 22,
    color: RENK.ikincil,
  },
  altNot: {
    marginTop: 20,
    fontFamily: FONT.regular,
    fontSize: 13,
    lineHeight: 19,
    color: RENK.ikincil,
  },
  // Metin linkleri: 12 + 20 + 12 = 44 px dokunma alanı (en az 44 px).
  baglantiMetni: {
    fontFamily: FONT.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: RENK.baglanti,
    paddingVertical: 12,
  },
});

const styles = StyleSheet.create({
  logoSatir: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logoYazi: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin },
  anaButon: {
    marginTop: 20,
  },
  ikincilButon: {
    height: 52,
    borderRadius: 26,
    backgroundColor: RENK.yuzey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ikincilMetin: {
    fontFamily: FONT.bold,
    fontSize: 16,
    color: RENK.metin,
  },
  basili: {
    opacity: 0.75,
  },
  uyariKutusu: {
    marginBottom: 20,
  },
  uyariIc: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  uyariMetni: {
    flex: 1,
    fontFamily: FONT.semibold,
    fontSize: 14,
    lineHeight: 20,
    color: RENK.hata,
  },
  alanHatasi: {
    marginTop: 8,
    fontFamily: FONT.semibold,
    fontSize: 13,
    lineHeight: 19,
    color: RENK.hata,
  },
});
