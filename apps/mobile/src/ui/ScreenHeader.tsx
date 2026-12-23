import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import Text from './AppText';
import HeaderActions, { HEADER_BUTTON_SIZE } from './HeaderActions';

type ScreenHeaderProps = {
  title: string;
  /** Başlığın altındaki yardımcı satır (tarih, ay özeti). */
  subtitle?: string;
  /** Sağ üstteki eylemler (örn. önceki/sonraki ay). */
  right?: ReactNode;
  subtitleTestID?: string;
  /** Başlık sığmazsa kaç satıra insin (Bugün'deki selamlama için 2). Düğmeler hep ilk satırla hizalı kalır. */
  titleLines?: number;
  /** Başlığın hemen sağında duran küçük öğe (Bugün'de saate göre güneş/ay). */
  titleAccessory?: ReactNode;
};

/**
 * Ana sekmelerin tek başlık satırı: 32/36, -0.03em (tasarım sistemi display), altında 13/16 yardımcı metin.
 * Alt bardaki dört sekme (Bugün, Akış, Topluluk, Stüdyo) bunu kullanır; başlık boyu, satır yüksekliği ve sağdaki düğmeler her sekmede aynı kalsın
 * diye ekranlar kendi başlık stilini yazmaz.
 */
export default function ScreenHeader({ title, subtitle, right, subtitleTestID, titleLines = 1, titleAccessory }: ScreenHeaderProps) {
  return (
    <View>
      <View style={styles.row}>
        {titleAccessory ? (
          // Revize (Şükran, 23 Aralık): başlık iki satıra kayınca ikon sağa, QR'ın yanına itiliyordu. İkon yazının
          // içinde, son kelimenin hemen yanında durur.
          <Text style={styles.title} accessibilityRole="header" numberOfLines={titleLines}>
            {title}
            {'\u00A0'}
            <View style={styles.inlineAccessory}>{titleAccessory}</View>
          </Text>
        ) : (
          <Text style={styles.title} accessibilityRole="header" numberOfLines={titleLines}>
            {title}
          </Text>
        )}
        {right}
        <HeaderActions />
      </View>
      {subtitle ? (
        <Text testID={subtitleTestID} style={styles.subtitle}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Düğmeler başlığın ilk satırıyla aynı hizada: başlık satırı (36) 44'lük düğme yüksekliğinde ortalanır.
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: HEADER_BUTTON_SIZE,
  },
  title: {
    flex: 1,
    minWidth: 0,
    paddingTop: (HEADER_BUTTON_SIZE - 36) / 2,
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.96,
    color: RENK.metin,
  },
  inlineAccessory: { transform: [{ translateY: 6 }] },
  subtitle: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '600',
    color: RENK.ikincil,
  },
});
