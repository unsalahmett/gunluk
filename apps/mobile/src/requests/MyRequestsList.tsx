import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import type { RequestSummary } from './my-requests';
import { formatDate } from '../utils/format-date';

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
  // 31 · GNL-2.7-T1: listenin üstündeki durum ve tür filtresi; liste boşken de görünür kalır.
  filterBar?: ReactElement | null;
  // Bir filtre seçiliyse boş liste "Bu filtreye uyan talep yok" der (AC3), "Henüz talebin yok" demez.
  filtered?: boolean;
  // Listenin en üstüne konan blok (Profil'de kişi bilgisi); başlık ve filtrenin üstünde, liste boşken de görünür.
  listHeader?: ReactElement | null;
};

export default function MyRequestsList({
  requests,
  onCreateRequest,
  onSelectRequest,
  refreshing = false,
  onRefresh,
  onEndReached,
  footer = null,
  filterBar = null,
  filtered = false,
  listHeader = null,
}: Props) {
  // Sıra (en yeniden en eskiye, AC2) sorgudan gelir; sayfalar eklendikçe bozulmasın diye burada
  // yeniden sıralanmaz.
  const isEmpty = requests.length === 0;

  return (
    <FlatList
      data={requests}
      keyExtractor={(request) => request.id}
      contentContainerStyle={isEmpty ? [styles.list, styles.emptyContainer] : styles.list}
      ListHeaderComponent={
        <>
          {listHeader}
          {isEmpty && !filtered ? undefined : (
          <View style={styles.header}>
            {/* Liste doluyken de yeni talep açılabilsin: boş durumdaki düğme yalnız liste boşken görünür. */}
            <View style={styles.headingRow}>
              <Text style={styles.heading}>Taleplerim</Text>
              <Pressable
                testID="create-request-button"
                style={styles.createSmall}
                onPress={onCreateRequest}
                accessibilityRole="button"
                accessibilityLabel="Talep oluştur"
              >
                <Text style={styles.createText}>+ Talep oluştur</Text>
              </Pressable>
            </View>
            {filterBar}
          </View>
          )}
        </>
      }
      // Boş liste de FlatList içinde: aşağı çekip yenileme orada da çalışsın.
      ListEmptyComponent={
        filtered ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Bu filtreye uyan talep yok</Text>
          </View>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Henüz talebin yok</Text>
            <Text style={styles.emptyDescription}>
              Bir önerin ya da destek ihtiyacın olduğunda buradan talep oluşturabilirsin.
            </Text>
            <Pressable style={styles.create} onPress={onCreateRequest} accessibilityRole="button">
              <Text style={styles.createText}>Talep oluştur</Text>
            </Pressable>
          </View>
        )
      }
      ListFooterComponent={footer ?? undefined}
      refreshing={refreshing}
      onRefresh={onRefresh}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      renderItem={({ item }) => (
        <RequestRow
          request={item}
          onPress={onSelectRequest ? () => onSelectRequest(item) : undefined}
        />
      )}
    />
  );
}

function RequestRow({
  request,
  onPress,
}: {
  request: RequestSummary;
  onPress?: () => void;
}) {
  return (
    <Pressable
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
    >
      <View style={styles.topLine}>
        <Text style={styles.trackingNo}>{request.trackingNo}</Text>
        <Text style={styles.date}>{formatDate(request.updatedAt)}</Text>
      </View>
      <Text style={styles.rowTitle} numberOfLines={2}>
        {request.title}
      </Text>
      <Text style={styles.type}>{request.typeName}</Text>
      <Text style={styles.status}>
        <Text style={styles.statusLabel}>{request.statusLabel}</Text>
        {` · ${request.statusDescription}`}
      </Text>
    </Pressable>
  );
}

const BLUE = '#1565c0';

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10 },
  header: { gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heading: { fontSize: 22, fontWeight: '700', marginBottom: 4, flexShrink: 1 },
  row: {
    minHeight: MIN_TOUCH_SIZE,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    gap: 4,
  },
  topLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  trackingNo: {
    fontSize: 12,
    color: '#555',
    backgroundColor: '#eee',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  date: { fontSize: 12, color: '#666' },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  type: { fontSize: 13, color: '#555' },
  status: { fontSize: 13, color: '#333' },
  statusLabel: { fontWeight: '700', color: BLUE },
  emptyContainer: { flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyDescription: { fontSize: 14, color: '#555', textAlign: 'center' },
  create: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
    marginTop: 8,
    backgroundColor: BLUE,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  createSmall: {
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
    backgroundColor: BLUE,
    borderRadius: 8,
    paddingHorizontal: 14,
  },
  createText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
