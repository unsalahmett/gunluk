import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';

type Props = {
  testID: string;
  /** Bölüm başlığı; yoksa yalnız içerik çizilir (örn. selamlama). */
  title?: string;
  /** Başlığın sağındaki bağlantı (örn. "Tümü"). */
  action?: { label: string; onPress: () => void };
  /** İlk yükleme sürüyor ve elde veri yok. */
  loading?: boolean;
  /** Yükleme başarısız ve elde veri yok: bölüm yerinde kısa bir hata ve "Tekrar dene". */
  failed?: boolean;
  onRetry?: () => void;
  /** Gösterecek bir şey yoksa bölüm hiç yer kaplamaz (örn. taslak yok, bugün kayıt var). */
  hidden?: boolean;
  children?: ReactNode;
};

/**
 * Bugün ekranının bir bölümü (revizyon task 04). Her bölüm kendi yükleniyor ve hata durumunu taşır;
 * sırası ekranda: selamlama, takvim, son kaldığın nokta, bugünü kaydet, durum, kazanımlar.
 */
export default function TodaySection({ testID, title, action, loading, failed, onRetry, hidden, children }: Props) {
  if (hidden) return null;
  return (
    <View testID={testID} style={styles.section}>
      {title ? (
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          {action ? (
            <Pressable onPress={action.onPress} accessibilityRole="link" hitSlop={10}>
              <Text style={styles.action}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {loading ? (
        <ActivityIndicator color={RENK.metin} style={styles.loading} accessibilityLabel={`${title ?? 'Bölüm'} yükleniyor`} />
      ) : failed ? (
        <View style={styles.error} accessibilityRole="alert">
          <Icon name="wifi-off" color={RENK.pasifIkon} size={18} />
          <Text style={styles.errorText}>Bu kısım şu an gelmedi.</Text>
          {onRetry ? (
            <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={10}>
              <Text style={styles.action}>Tekrar dene</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        children
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  action: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.turuncuKoyu },
  loading: { paddingVertical: 16 },
  error: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  errorText: { flex: 1, fontFamily: FONT.medium, fontSize: 14, color: RENK.ikincil },
});
