import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';

import { RENK } from '../../../giris/tema';
import { createAttachmentUpdater, type AttachmentChanges } from '../../../requests/attachment-update';
import { supabaseAttachmentDeps } from '../../../requests/attachment-update-supabase';
import {
  fetchRequestAttachments,
  type RequestAttachment,
} from '../../../requests/attachments/request-attachments-query';
import type { RequestDetails } from '../../../requests/my-requests';
import { fetchRequestDetail } from '../../../requests/request-detail-query';
import { PROJECT_PROPOSAL_FIELDS, type ProjectProposal } from '../../../requests/project-proposal';
import { fetchClientRequestId, updateRequest, type RequestChanges } from '../../../requests/request-update';
import RequestForm, { type RequestEdit } from '../../../requests/RequestForm';
import { FONT } from '../../../theme/fonts';
import Text from '../../../ui/AppText';
import GlassButton from '../../../ui/glass/GlassButton';
import ScreenTopBar from '../../../ui/ScreenTopBar';
import StackScene from '../../../ui/StackScene';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  // request null: talep yok ya da görme yetkisi yok.
  | {
      status: 'ready';
      request: RequestDetails | null;
      attachments: RequestAttachment[];
      clientRequestId: string | null;
    };

// 19 · GNL-2.4-T2 · Talebi düzenleme ekranı. Talep detayındaki "Talebi düzenle" ile açılır.
// Form talebin mevcut başlığı, açıklaması ve (proje önerisiyse) dört proje alanıyla açılır (AC1, AC4);
// kaydedince detaya dönülür, detay yeniden okunur. Yalnız değişen kısım yazılır.
// Düzenlenebilirliği veritabanı söyler (canEdit, gunluk.can_edit_request) ve kaydederken yeniden uygular.
export default function EditRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [saving, setSaving] = useState(false);

  // Her artışta talep yeniden istenir ("Tekrar dene").
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    // Ekler ve client_request_id (yeni ek dosyalarının klasörü) da okunur; biri okunamazsa form açılmaz.
    Promise.all([fetchRequestDetail(id), fetchRequestAttachments(id), fetchClientRequestId(id)]).then(
      ([request, attachments, clientRequestId]) => {
        if (!stale) setLoadState({ status: 'ready', request, attachments, clientRequestId });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Düzenlenecek talep okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [id, attempt]);

  function goBack() {
    // Bağlantıyla doğrudan açıldıysa geri gidilecek ekran yoktur; talebin detayına gidilir.
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({ pathname: '/requests/[id]', params: { id } });
    }
  }

  // Ek güncelleyici ekran açıkken tek örnek: "Tekrar dene" biten adımları (silinen, yüklenen, eklenen) tekrarlamaz.
  const attachmentUpdater = useRef<ReturnType<typeof createAttachmentUpdater> | null>(null);

  async function save(initial: RequestEdit, edited: RequestEdit, clientRequestId: string) {
    setSaving(true);
    try {
      let result = await updateRequest(id, changesBetween(initial, edited));
      const attachmentChanges = attachmentChangesBetween(initial, edited);
      if (result === 'updated' && attachmentChanges) {
        attachmentUpdater.current ??= createAttachmentUpdater(id, clientRequestId, supabaseAttachmentDeps);
        const attachmentResult = await attachmentUpdater.current(attachmentChanges);
        if (attachmentResult.status === 'failed') {
          Alert.alert(
            'Ekler kaydedilemedi',
            attachmentResult.failure === 'offline'
              ? 'Bağlantını kontrol edip tekrar dene. Yazdıkların ve eklerin formda duruyor.'
              : 'Ekler sınırı aşıyor ya da kabul edilmedi. Ekleri kontrol edip tekrar dene.',
          );
          return;
        }
        if (attachmentResult.status === 'notEditable') result = 'notEditable';
      }
      if (result === 'updated') {
        goBack();
        return;
      }
      // Ekran açıkken talebe ilk yanıt geldi ya da talep kapandı: kural güncellemeyi reddetti.
      Alert.alert(
        'Talep artık düzenlenemez',
        'Talebe yanıt gelmiş ya da talep kapanmış. Değişikliklerin kaydedilmedi.',
        [{ text: 'Tamam', onPress: goBack }],
      );
    } catch (error: unknown) {
      // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir. Form açık kalır, yazılanlar kaybolmaz.
      console.error('Talep kaydedilemedi', error);
      Alert.alert('Kaydedilemedi', 'Bağlantını kontrol edip tekrar dene. Yazdıkların formda duruyor.');
    } finally {
      setSaving(false);
    }
  }

  if (loadState.status === 'loading') {
    return (
      <StackScene>
        <ScreenTopBar title="Talebi düzenle" backLabel="Vazgeç" onBack={goBack} />
        <View style={styles.centered}>
          <ActivityIndicator color={RENK.metin} accessibilityLabel="Talep yükleniyor" />
        </View>
      </StackScene>
    );
  }

  if (loadState.status === 'error') {
    return (
      <StackScene>
        <ScreenTopBar title="Talebi düzenle" backLabel="Vazgeç" onBack={goBack} />
        <View style={[styles.centered, styles.message]}>
          <Text style={styles.messageTitle}>Talep yüklenemedi</Text>
          <Text style={styles.messageText}>Bağlantını kontrol edip tekrar dene.</Text>
          <GlassButton
            label="Tekrar dene"
            height={48}
            onPress={() => {
              setLoadState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          />
          <GlassButton label="Geri dön" variant="clear" height={48} onPress={goBack} />
        </View>
      </StackScene>
    );
  }

  const { request, clientRequestId } = loadState;

  // Talep yok, görme yetkisi yok ya da artık düzenlenemiyor (sahibi değil, yanıt geldi, kapandı):
  // form açılmaz. Bağlantıyla doğrudan gelinse de aynı.
  if (request === null || !request.canEdit || clientRequestId === null) {
    return (
      <StackScene>
        <ScreenTopBar title="Talebi düzenle" backLabel="Geri" onBack={goBack} />
        <View style={[styles.centered, styles.message]}>
          <Text style={styles.messageTitle}>Bu talep düzenlenemez</Text>
          <Text style={styles.messageText}>
            Talebi yalnızca sahibi, talebe ilk yanıt gelene kadar düzenleyebilir.
          </Text>
          <GlassButton label="Geri dön" variant="clear" height={48} onPress={goBack} />
        </View>
      </StackScene>
    );
  }

  const initial: RequestEdit = {
    title: request.title,
    description: request.description,
    projectProposal: request.projectProposal,
    attachments: loadState.attachments,
    newAttachments: [],
  };

  return (
    <StackScene>
      <RequestForm
        mode="edit"
        initial={initial}
        onSave={(edited) => void save(initial, edited, clientRequestId)}
        saving={saving}
        onBack={goBack}
      />
    </StackScene>
  );
}

/** Formdaki değerlerden yalnız değişen kısımları çıkarır; değişmeyen tabloya yazılmaz. */
function changesBetween(initial: RequestEdit, edited: RequestEdit): RequestChanges {
  const changes: RequestChanges = {};
  if (edited.title !== initial.title || edited.description !== initial.description) {
    changes.text = { title: edited.title, description: edited.description };
  }
  if (edited.projectProposal && initial.projectProposal && proposalChanged(initial.projectProposal, edited.projectProposal)) {
    changes.projectProposal = edited.projectProposal;
  }
  return changes;
}

/** Ek değişiklikleri: başlangıçta olup formda kalmayanlar kaldırılır, yeni seçilenler eklenir. Değişiklik yoksa null. */
function attachmentChangesBetween(initial: RequestEdit, edited: RequestEdit): AttachmentChanges | null {
  const kept = new Set(edited.attachments.map((a) => a.id));
  const removed = initial.attachments.filter((a) => !kept.has(a.id));
  if (removed.length === 0 && edited.newAttachments.length === 0) return null;
  return { removed, added: edited.newAttachments };
}

function proposalChanged(before: ProjectProposal, after: ProjectProposal): boolean {
  return PROJECT_PROPOSAL_FIELDS.some((field) => before[field.key] !== after[field.key]);
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', padding: 24 },
  message: { gap: 12, alignItems: 'center' },
  messageTitle: { fontFamily: FONT.bold, fontSize: 18, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  messageText: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
});
