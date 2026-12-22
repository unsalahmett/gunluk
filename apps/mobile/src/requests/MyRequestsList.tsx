import type { ReactElement } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import { useBottomBarSpace } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import { formatDate } from '../utils/format-date';
import type { RequestListItem } from './my-requests';
import { RequestStatusBadge, RequestTypeIcon } from './RequestBadges';

type Props = {
  requests: RequestListItem[];
  // "Talep oluştur" düğmesi: formu açma işini ekranı kullanan yer yapar.
  onCreateRequest: () => void;
  // Satıra dokununca: talep detayı (GNL-2.6-T3) bu fonksiyonla açılır.
  onSelectRequest?: (request: RequestListItem) => void;
  // Aşağı çekip yenileme ve listenin sonuna gelince sonraki sayfa (09 · sayfalama).
  refreshing?: boolean;
  onRefresh?: () => void;
  onEndReached?: () => void;
  // Listenin altında: sonraki sayfa yükleniyor / yüklenemedi.
  footer?: ReactElement | null;
  // 34 · GNL-2.R2: boş liste, arama varsa "Aramana uyan talep yok", filtre varsa "Bu filtreye uyan talep yok" der.
  // Arama veritabanında yapılır (my-requests-query.ts); liste gelen talepleri olduğu gibi gösterir.
  filtered?: boolean;
  searching?: boolean;
};

/** Kartta açılma zamanı: "14.12.2026 09:47" (cihazın saat dilimine göre). */
export function formatOpenedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(iso)} ${hours}:${minutes}`;
}

/** Karttaki üstlenen: ilk üstlenen, birden çoksa "+N"; kimse üstlenmediyse "Sorumlu bekleniyor". */
export function claimedByText(claimedBy: string[]): string {
  const [first, ...rest] = claimedBy;
  if (first === undefined) return 'Sorumlu bekleniyor';
  return rest.length > 0 ? `${first} +${rest.length}` : first;
}

export default function MyRequestsList({
  requests,
  onCreateRequest,
  onSelectRequest,
  refreshing = false,
  onRefresh,
  onEndReached,
  footer = null,
  filtered = false,
  searching = false,
}: Props) {
  // Sıra (en yeniden en eskiye) sorgudan gelir; sayfalar eklendikçe bozulmasın diye burada yeniden sıralanmaz.
  const isEmpty = requests.length === 0;
  const bottomSpace = useBottomBarSpace();

  return (
    <FlatList
      data={requests}
      keyExtractor={(request) => request.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={[styles.list, isEmpty && styles.emptyContainer, { paddingBottom: bottomSpace }]}
      // Boş liste de FlatList içinde: aşağı çekip yenileme orada da çalışsın.
      ListEmptyComponent={
        searching || filtered ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {searching ? 'Aramana uyan talep yok' : 'Bu filtreye uyan talep yok'}
            </Text>
            <Text style={styles.emptyDescription}>
              {searching ? 'Başka bir sözcükle aramayı dene.' : 'Filtreyi kaldırıp bütün taleplere dönebilirsin.'}
            </Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Henüz talep yok</Text>
            <Text style={styles.emptyDescription}>
              Bir önerin ya da destek ihtiyacın olduğunda buradan talep oluşturabilirsin.
            </Text>
            <GlassButton
              label="Talep oluştur"
              height={48}
              onPress={onCreateRequest}
              icon={<Icon name="plus" color={RENK.turuncuUstu} size={20} />}
              style={styles.createButton}
            />
          </View>
        )
      }
      ListFooterComponent={footer ?? undefined}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={RENK.metin} colors={[RENK.metin]} />
        ) : undefined
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => (
        <RequestRow request={item} onPress={onSelectRequest ? () => onSelectRequest(item) : undefined} />
      )}
    />
  );
}

// Kart (34): tür ikonu, tür ve talep numarası, durum, başlık, talep sahibi ("Senin talebin" işareti), açılma zamanı,
// üstlenen (yoksa "Sorumlu bekleniyor"). Mesaj sayısı yok.
function RequestRow({ request, onPress }: { request: RequestListItem; onPress?: () => void }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <View style={styles.head}>
        <RequestTypeIcon typeName={request.typeName} />
        <Text style={styles.typeText} numberOfLines={1}>
          {request.typeName} · {request.trackingNo.startsWith('#') ? request.trackingNo : `#${request.trackingNo}`}
        </Text>
        <RequestStatusBadge status={request.status} label={request.statusLabel} />
      </View>
      <Text style={styles.rowTitle} numberOfLines={2}>
        {request.title}
      </Text>
      <View style={styles.ownerRow}>
        <Text style={styles.ownerText} numberOfLines={1}>
          {request.ownerName}
        </Text>
        {request.isMine ? (
          <View style={styles.mineTag} testID="request-mine-tag">
            <Text style={styles.mineText}>Senin talebin</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.metaText} numberOfLines={1}>
        {formatOpenedAt(request.createdAt)} · {claimedByText(request.claimedBy)}
      </Text>
    </Pressable>
  );
}

// Ölçüler tasarımdan: yan boşluk 16, kart köşesi 22, kartlar arası 12.
const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  row: {
    minHeight: 44,
    gap: 10,
    padding: 16,
    borderRadius: 22,
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  pressed: { opacity: 0.85 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typeText: { flex: 1, minWidth: 0, fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  rowTitle: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 23, color: RENK.metin },
  metaText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ownerText: { flexShrink: 1, fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.metin },
  mineTag: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: RENK.yumusak,
    borderWidth: 1,
    borderColor: RENK.turuncuKoyu,
  },
  mineText: { fontFamily: FONT.semibold, fontSize: 12, lineHeight: 16, color: RENK.metin },
  emptyContainer: { flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  emptyDescription: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  createButton: { marginTop: 8 },
});
