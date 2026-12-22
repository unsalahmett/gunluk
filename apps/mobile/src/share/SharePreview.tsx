import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import type { RecordKind } from '../records/record-types';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import Icon from '../ui/Icon';
import ScreenTopBar from '../ui/ScreenTopBar';
import StackScene from '../ui/StackScene';
import { showToast } from '../ui/toast';
import ToastHost from '../ui/ToastHost';
import ShareCard from './ShareCard';
import type { ShareCardData } from './share-card';
import { captureShareImage, saveImageToGallery, shareImage } from './share-actions';

type Props = {
  visible: boolean;
  data: ShareCardData<RecordKind> | null;
  onClose: () => void;
};

type Busy = 'share' | 'save' | null;

/**
 * 06 · GNL-9.3-T1 (AC1, AC3) · Paylaşım önizlemesi (tasarım GNL-9/10-T0, 8. ekran).
 * Önce görsel gösterilir; "Paylaş" telefonun paylaş menüsünü açar, "Galeriye kaydet" görseli fotoğraflara kaydeder.
 * Galeri izni yalnız "Galeriye kaydet"e basınca istenir. Tam ekran pencere kökteki ToastHost'un üstünü örttüğü için
 * mesajlar burada ayrıca çizilir.
 */
export default function SharePreview({ visible, data, onClose }: Props) {
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const [busy, setBusy] = useState<Busy>(null);

  const run = useCallback(async (kind: Exclude<Busy, null>) => {
    if (busy) return;
    setBusy(kind);
    try {
      const uri = await captureShareImage(cardRef);
      if (kind === 'share') {
        if ((await shareImage(uri)) === 'unavailable') showToast('Bu cihazda paylaşma kullanılamıyor.');
      } else if ((await saveImageToGallery(uri)) === 'saved') {
        showToast('Galeriye kaydedildi');
      } else {
        Alert.alert(
          'Galeriye kaydedilemedi',
          'Görseli fotoğraflarına kaydetmek için izin vermen gerekiyor. İzni telefonun ayarlarından açabilirsin.',
        );
      }
    } catch (error: unknown) {
      console.error(kind === 'share' ? 'Özet görseli paylaşılamadı' : 'Özet görseli kaydedilemedi', error);
      showToast(kind === 'share' ? 'Paylaşılamadı. Tekrar dene.' : 'Kaydedilemedi. Tekrar dene.');
    } finally {
      setBusy(null);
    }
  }, [busy]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} statusBarTranslucent>
      <StackScene>
        <ScreenTopBar title="Önizleme" backIcon="close" backLabel="Kapat" onBack={onClose} />
        {data ? (
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.cardWrap}>
              <ShareCard ref={cardRef} data={data} />
            </View>
            <GlassButton
              testID="share-send"
              label="Paylaş"
              height={56}
              busy={busy === 'share'}
              disabled={busy !== null}
              icon={<Icon name="share" color={RENK.turuncuUstu} size={20} />}
              onPress={() => void run('share')}
            />
            <GlassButton
              testID="share-save"
              label="Galeriye kaydet"
              variant="clear"
              height={56}
              busy={busy === 'save'}
              disabled={busy !== null}
              icon={<Icon name="download" color={RENK.metin} size={20} />}
              onPress={() => void run('save')}
            />
            <Text style={styles.note}>
              {data.highlights.length > 0
                ? 'Görselde fotoğraf yok. Öne çıkanların metni yazdığın gibi görünür; içinde birinin adı geçiyorsa paylaşmadan önce kontrol et.'
                : 'Görselde yalnız sayılar var; fotoğraf ya da kayıt metni yok.'}
            </Text>
          </ScrollView>
        ) : null}
        <ToastHost />
      </StackScene>
    </Modal>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 14 },
  cardWrap: {
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#1E2228',
    shadowOpacity: 0.1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  note: { textAlign: 'center', fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, color: RENK.ikincil },
});
