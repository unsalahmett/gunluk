import type { ReactElement } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import { BOTTOM_BAR_SPACE } from '../ui/glass/layout';
import Icon from '../ui/Icon';
import { formatDate } from '../utils/format-date';
import type { RequestSummary } from './my-requests';
import { RequestStatusBadge, RequestTypeIcon } from './RequestBadges';

type Props = {
  requests: RequestSummary[];
  // "Talep oluştur" düğmesi: formu açma işini ekranı kullanan yer yapar.
  onCreateRequest: () => void;
  // Satıra dokununca: talep detayı (GNL-2.6-T3) bu fonksiyonla açılır.
  onSelectRequest?: (request: RequestSummary) => void;
  // Aşağı çekip yenileme ve listenin sonuna gelince sonraki sayfa (09 · sayfalama).
  refreshing?: boolean;
  onRefresh?: () => void;
  onEndReached?: () => void;
  // Listenin altında: sonraki sayfa yükleniyor / yüklenemedi.
  footer?: ReactElement | null;
  // 31 · GNL-2.7-T1: bir filtre seçiliyse boş liste "Bu filtreye uyan talep yok" der (AC3), "Henüz talebin yok" demez.
  filtered?: boolean;
  // Arama kutusundaki metin: talep başlığı ya da takip numarasında geçenler kalır (istemci tarafında, yazdıkça).
  query?: string;
};

/** Aramaya uyan talepler; boş arama hepsini döner. Büyük/küçük harf ve Türkçe i/ı farkı gözetilmez. */
export function filterRequestsByQuery(requests: RequestSummary[], query: string): RequestSummary[] {
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  if (needle === '') return requests;
  return requests.filter(
    (request) =>
      request.title.toLocaleLowerCase('tr-TR').includes(needle) ||
      request.trackingNo.toLocaleLowerCase('tr-TR').includes(needle),
  );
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
  query = '',
}: Props) {
  // Sıra (en yeniden en eskiye, AC2) sorgudan gelir; sayfalar eklendikçe bozulmasın diye burada
  // yeniden sıralanmaz.
  const visible = filterRequestsByQuery(requests, query);
  const isEmpty = visible.length === 0;
  const searching = query.trim() !== '';

  return (
    <FlatList
      data={visible}
      keyExtractor={(request) => request.id}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={isEmpty ? [styles.list, styles.emptyContainer] : styles.list}
      // Boş liste de FlatList içinde: aşağı çekip yenileme orada da çalışsın.
      ListEmptyComponent={
        searching || filtered ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {searching ? 'Aramana uyan talep yok' : 'Bu filtreye uyan talep yok'}
            </Text>
            <Text style={styles.emptyDescription}>
              {searching ? 'Başka bir sözcükle aramayı dene.' : 'Filtreyi kaldırıp tüm taleplerine dönebilirsin.'}
            </Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Henüz talebin yok</Text>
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

function RequestRow({ request, onPress }: { request: RequestSummary; onPress?: () => void }) {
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
      <Text style={styles.metaText} numberOfLines={1}>
        {formatDate(request.updatedAt)} · {request.statusDescription}
      </Text>
    </Pressable>
  );
}

// Ölçüler tasarımdan: yan boşluk 16, kart köşesi 22, kartlar arası 12.
const styles = StyleSheet.create({
  list: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: BOTTOM_BAR_SPACE, gap: 12 },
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
  emptyContainer: { flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  emptyDescription: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  createButton: { marginTop: 8 },
});
