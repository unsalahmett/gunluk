import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { izinVarMi } from '../../oturum/izin';
import { useMembership } from '../../oturum/membership';
import { useOturum } from '../../oturum/OturumSaglayici';
import RecordDetailScreen from '../../records/RecordDetailScreen';
import type { RecordDetail } from '../../records/record-types';
import ScreenHeader, { RECORD_BACKGROUND } from '../../records/ScreenHeader';

// 21 · GNL-1.10-T3 · Kayıt detayı.
// 31 · GNL-1.12-T2 (AC1): "Düzenle" yalnız kaydın sahibine ve gunluk/entries/update izni olana görünür.
// 04 · GNL-4.2-T1: pasif kişide Günlüğüm salt okunur; "Düzenle" görünmez (Selçuk, 11 Aralık).
// Bu yalnız ekran içindir; asıl kural veritabanında (update_entry, entries güncelleme politikası).
export default function RecordDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kullanici } = useOturum();
  const userId = kullanici?.id ?? null;
  const membership = useMembership();
  const [canEdit, setCanEdit] = useState(false);

  const handleLoaded = useCallback(
    (record: RecordDetail) => {
      if (record.ownerId !== userId) {
        setCanEdit(false);
        return;
      }
      izinVarMi('entries', 'update').then(setCanEdit, (error: unknown) => {
        // İzin okunamazsa düğme gizli kalır (güvenli taraf); hata yutulmaz, kaydedilir.
        console.error('Kayıt düzenleme izni okunamadı', error);
        setCanEdit(false);
      });
    },
    [userId],
  );

  if (!id) {
    return <Redirect href="/records" />;
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScreenHeader
        title="Kayıt"
        onEdit={
          canEdit && membership === 'active'
            ? () => router.push({ pathname: '/my-records/edit/[id]', params: { id } })
            : undefined
        }
      />
      <RecordDetailScreen key={id} recordId={id} onLoaded={handleLoaded} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: RECORD_BACKGROUND,
  },
});
