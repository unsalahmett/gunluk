import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';

import { izinVarMi } from '../../oturum/izin';
import { useMembership } from '../../oturum/membership';
import { useOturum } from '../../oturum/OturumSaglayici';
import RecordDetailScreen from '../../records/RecordDetailScreen';
import type { RecordDetail } from '../../records/record-types';
import { RENK } from '../../giris/tema';
import GlassButton from '../../ui/glass/GlassButton';
import Icon from '../../ui/Icon';
import ScreenTopBar from '../../ui/ScreenTopBar';
import StackScene from '../../ui/StackScene';

// 21 · GNL-1.10-T3 · Kayıt detayı.
// 31 · GNL-1.12-T2 (AC1): "Düzenle" yalnız kaydın sahibine ve gunluk/entries/update izni olana görünür.
// 04 · GNL-4.2-T1: pasif kişide Günlüğüm salt okunur; "Düzenle" görünmez (Selçuk, 11 Aralık).
// 05 · GNL-9.2-T2: "Öne çıkar" da aynı koşulla görünür (kendi kaydı, gunluk/entries/update, etkin hesap); veritabanı
// kuralı featured_entries politikası. Başkasının kaydında seçenek yok (AC1).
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
    return <Redirect href="/" />;
  }

  return (
    <StackScene>
      <ScreenTopBar
        title="Kayıt"
        right={
          canEdit && membership === 'active' ? (
            <GlassButton
              testID="record-edit"
              label="Düzenle"
              variant="clear"
              height={44}
              icon={<Icon name="pencil" color={RENK.metin} size={18} />}
              accessibilityLabel="Düzenle"
              onPress={() => router.push({ pathname: '/my-records/edit/[id]', params: { id } })}
            />
          ) : undefined
        }
      />
      <RecordDetailScreen key={id} recordId={id} onLoaded={handleLoaded} canFeature={canEdit && membership === 'active'} />
    </StackScene>
  );
}
