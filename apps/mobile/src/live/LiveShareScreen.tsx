import { useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCameraAccess } from '../camera/camera-access';
import CameraCapture, { type CapturedPhoto } from '../camera/CameraCapture';
import CameraPermissionNotice from '../camera/CameraPermissionNotice';
import CaptureReview from '../camera/CaptureReview';
import { RENK } from '../giris/tema';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import GlassButton from '../ui/glass/GlassButton';
import Icon from '../ui/Icon';
import StackScene from '../ui/StackScene';
import { showToast } from '../ui/toast';
import { useKeyboardHeight } from '../ui/use-keyboard-height';
import { addLivePost, LIVE_TEXT_MAX } from './live-store';

type Photo = { uri: string; width: number; height: number };

/**
 * Anlık Akış paylaşım formu (revizyon task 17, yerel prototip). Yalnız bir fotoğraf (zorunlu) ve kısa bir yazı;
 * tür, etiket ya da görünürlük seçimi yok. Paylaşınca Anlık Akış'ın en üstünde görünür.
 */
export default function LiveShareScreen() {
  // Hareketi azalt açıksa kamera ekranı aşağıdan kaymaz, yerinde belirir (revizyon 30).
  const reducedMotion = useReducedMotion();
  const [, requestPermission, getPermission] = useCameraPermissions();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [text, setText] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardHeight = useKeyboardHeight();
  const [camera, setCamera] = useState<'none' | 'camera' | 'notice'>('none');
  const [pending, setPending] = useState<CapturedPhoto | null>(null);
  const [state, setState] = useState<'idle' | 'sharing' | 'failed'>('idle');

  async function openCamera() {
    try {
      let access = getCameraAccess(await getPermission());
      if (access === 'requestable') access = getCameraAccess(await requestPermission());
      setCamera(access === 'granted' ? 'camera' : 'notice');
    } catch (error) {
      console.error('Kamera izni okunamadı', error);
      showToast('Kamera açılmadı, bir daha dener misin?');
    }
  }

  async function share() {
    if (!photo || state === 'sharing') return;
    setState('sharing');
    try {
      await addLivePost({ ...photo, text: text.trim() });
      showToast("Paylaştın! Akış'ta görünüyor.");
      router.dismissTo('/live');
    } catch (error) {
      // Yazılan ve seçilen fotoğraf kaybolmaz; düğme "Tekrar dene" olur.
      console.error('Anlık paylaşım saklanamadı', error);
      setState('failed');
    }
  }

  const remaining = LIVE_TEXT_MAX - text.length;
  const ratio = photo && photo.width > 0 && photo.height > 0 ? Math.min(1.25, Math.max(0.8, photo.height / photo.width)) : 1;

  return (
    <StackScene>
      <View style={styles.root}>
        <View style={styles.topBar}>
          <GlassButton
            testID="live-close"
            variant="clear"
            height={44}
            accessibilityLabel="Kapat"
            onPress={() => router.back()}
            icon={<Icon name="close" color={RENK.metin} size={20} />}
            style={styles.round}
          />
          <View style={styles.titleBox}>
            <Text style={styles.title} accessibilityRole="header">
              Anlık paylaş
            </Text>
            <Text style={styles.subtitle}>Bir fotoğraf, birkaç kelime</Text>
          </View>
          <GlassButton
            testID="live-share"
            height={44}
            label={state === 'failed' ? 'Tekrar dene' : 'Paylaş'}
            onPress={() => void share()}
            busy={state === 'sharing'}
            disabled={!photo}
          />
        </View>

        <View style={styles.root}>
          {/* Klavye açıkken içerik klavye kadar uzar; yazıya dokununca alan klavyenin üstüne kayar. */}
          <ScrollView ref={scrollRef} contentContainerStyle={[styles.content, keyboardHeight > 0 && { paddingBottom: keyboardHeight + 16 }]} keyboardShouldPersistTaps="handled">
            {photo ? (
              <View style={[styles.photoBox, { aspectRatio: 1 / ratio }]}>
                <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Seçilen fotoğraf" />
                <Pressable
                  testID="live-photo-change"
                  onPress={() => setPhoto(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Fotoğrafı değiştir"
                  style={styles.change}
                >
                  <Icon name="close" color="#FFFFFF" size={14} />
                  <Text style={styles.changeText}>Değiştir</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.pickBox}>
                <View style={styles.pickIcon}>
                  <Icon name="camera" color={RENK.turuncuKoyu} size={28} />
                </View>
                <Text style={styles.pickTitle}>Fotoğraf çek</Text>
                <Text style={styles.pickBody}>Akış’a yalnız o an çekilen fotoğraf girer.</Text>
                <View style={styles.pickRow}>
                  {/* Galeriden seçim yok (Sueda'nın 20 Aralık kararı): paylaşım o anın fotoğrafıdır. */}
                  <Pressable testID="live-camera" onPress={() => void openCamera()} accessibilityRole="button" style={[styles.pickButton, styles.pickPrimary]}>
                    <Icon name="camera" color={RENK.turuncuUstu} size={18} />
                    <Text style={styles.pickPrimaryText}>Kamerayı aç</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <View style={styles.textCard}>
              <TextInput
                testID="live-text"
                // Klavye açılınca yazı alanı fotoğraf kutusunun altında kalmasın: liste sona kayar.
                onFocus={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250)}
                value={text}
                onChangeText={(next) => setText(next.slice(0, LIVE_TEXT_MAX))}
                placeholder="Bu anı birkaç kelimeyle anlat…"
                placeholderTextColor="#9AA1AE"
                multiline
                scrollEnabled={false}
                accessibilityLabel="Paylaşım yazısı"
                style={styles.input}
              />
              <Text style={[styles.counter, remaining <= 20 && styles.counterLow]} accessibilityLabel={`${remaining} karakter kaldı`}>
                {remaining}
              </Text>
            </View>
            {state === 'failed' ? (
              <Text style={styles.failure} accessibilityRole="alert">
                Paylaşılamadı. Yazdıkların duruyor; tekrar dene.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      </View>

      <Modal visible={camera !== 'none'} animationType={reducedMotion ? 'fade' : 'slide'} presentationStyle="fullScreen" onRequestClose={() => setCamera('none')}>
        <SafeAreaProvider>
          {camera === 'camera' ? (
            <View style={styles.root}>
              <CameraCapture onCapture={setPending} onClose={() => setCamera('none')} paused={pending !== null} />
              {pending ? (
                <CaptureReview
                  photo={pending}
                  onRetake={() => setPending(null)}
                  onUse={() => {
                    setPhoto({ uri: pending.uri, width: pending.width, height: pending.height });
                    setPending(null);
                    setCamera('none');
                  }}
                />
              ) : null}
            </View>
          ) : camera === 'notice' ? (
            <CameraPermissionNotice onDismiss={() => setCamera('none')} />
          ) : null}
        </SafeAreaProvider>
      </Modal>
    </StackScene>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  round: { width: 44 },
  titleBox: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 22, color: RENK.metin },
  subtitle: { fontFamily: FONT.medium, fontSize: 13, lineHeight: 18, color: RENK.ikincil },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  photoBox: { width: '100%', borderRadius: 24, overflow: 'hidden', backgroundColor: 'rgba(118,118,128,0.12)' },
  change: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  changeText: { fontFamily: FONT.semibold, fontSize: 13, color: '#FFFFFF' },
  pickBox: {
    aspectRatio: 1,
    borderRadius: 24,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(17,24,39,0.18)',
    backgroundColor: 'rgba(255,255,255,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 6,
  },
  pickIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: RENK.yumusak, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  pickTitle: { fontFamily: FONT.bold, fontSize: 18, color: RENK.metin },
  pickBody: { fontFamily: FONT.regular, fontSize: 14, color: RENK.ikincil, textAlign: 'center' },
  pickRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  pickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.1)',
  },
  pickPrimary: { backgroundColor: RENK.turuncuAcik, borderColor: RENK.turuncuAcik },
  pickButtonText: { fontFamily: FONT.semibold, fontSize: 15, color: RENK.metin },
  pickPrimaryText: { fontFamily: FONT.bold, fontSize: 15, color: RENK.turuncuUstu },
  textCard: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(17,24,39,0.08)',
    padding: 14,
  },
  input: { fontFamily: FONT.regular, fontSize: 17, lineHeight: 24, color: RENK.metin, padding: 0, minHeight: 72 },
  counter: { alignSelf: 'flex-end', fontFamily: FONT.semibold, fontSize: 13, color: RENK.ikincil },
  counterLow: { color: RENK.turuncuKoyu },
  failure: { fontFamily: FONT.semibold, fontSize: 14, color: RENK.hata },
});
