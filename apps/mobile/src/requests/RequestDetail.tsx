import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import RequestAttachments from './attachments/RequestAttachments';
import RequestResolutions from './RequestResolutions';
import { AUDIENCE_OPTIONS } from './audience';
import MessageComposer from './messages/MessageComposer';
import RequestMessages from './messages/RequestMessages';
import type { RequestDetails } from './my-requests';
import ProjectProposalDetails from './ProjectProposalDetails';
import { formatDate } from '../utils/format-date';

type Props = {
  // null: talep yok ya da görme yetkisi yok. Asıl korumayı veritabanı (RLS, can_see_request) yapar;
  // yetkisi olmayana talep hiç gelmez, ekran yalnızca bunu kullanıcıya söyler.
  request: RequestDetails | null;
  onBack: () => void;
  // Verilmezse "Düzenle" düğmesi görünmez (19 · GNL-2.4-T2). Kimin görebileceğine çağıran karar verir (request.canEdit).
  onEdit?: () => void;
  // Verilmezse "İptal et" düğmesi görünmez. Kimin görebileceğine çağıran karar verir (request.canEdit).
  onCancel?: () => void;
  // İptal isteği sürerken düğme pasif olur; iki kez basılamaz.
  cancelling?: boolean;
  // 28 · GNL-2.9-T2: "Çözüldü, kapat" ve "Yeniden aç" (RequestOutcomeActions). Verilmezse bölüm çizilmez.
  outcomeActions?: ReactNode;
  // Mesaj gönderilirken sunucu talebin kapandığını söylerse çağrılır: ekran talebi yeniden okur (AC5).
  onRequestChanged?: () => void;
};

export default function RequestDetail({
  request,
  onBack,
  onEdit,
  onCancel,
  cancelling = false,
  outcomeActions,
  onRequestChanged,
}: Props) {
  // Her artışta mesaj bölümü yeniden kurulur ve mesajları yeniden okur (gönderimden sonra).
  const [messagesVersion, setMessagesVersion] = useState(0);

  if (request === null) {
    return (
      <View style={styles.container}>
        <BackButton onPress={onBack} />
        <View style={styles.notFound}>
          {/* Yetkisiz ve olmayan talep için aynı mesaj: talebin var olup olmadığı belli edilmez. */}
          <Text style={styles.notFoundTitle}>Talep açılamadı</Text>
          <Text style={styles.notFoundDescription}>
            Bu talep bulunamadı ya da görme yetkin yok.
          </Text>
        </View>
      </View>
    );
  }

  const audience = AUDIENCE_OPTIONS.find((o) => o.value === request.audience);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <BackButton onPress={onBack} />

      <Text style={styles.trackingNo}>{request.trackingNo}</Text>
      <Text style={styles.title}>{request.title}</Text>

      {/* 27 · GNL-2.8-T1: çözümler detayın en üstünde; hiç çözüm yoksa bölüm çizilmez. */}
      <RequestResolutions requestId={request.id} />

      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>{request.statusLabel}</Text>
        <Text style={styles.statusDescription}>{request.statusDescription}</Text>
      </View>

      <Field label="Açıklama">
        <Text style={styles.value}>{request.description}</Text>
      </Field>
      {/* 22 · GNL-2.3-T3: yalnız proje önerisinde dört alan; diğer türlerde bileşen hiçbir şey çizmez. */}
      <ProjectProposalDetails
        requestTypeCode={request.typeCode}
        proposal={request.projectProposal}
      />
      <Field label="Tür">
        <Text style={styles.value}>{request.typeName}</Text>
      </Field>
      {/* Alt türü olmayan talepte alan hiç görünmez. */}
      {request.subtypeName !== null && (
        <Field label="Alt tür">
          <Text style={styles.value}>{request.subtypeName}</Text>
        </Field>
      )}
      <Field label="Oluşturulma tarihi">
        <Text style={styles.value}>{formatDate(request.createdAt)}</Text>
      </Field>
      <Field label="Kim görebilir?">
        <Text style={styles.value}>{audience?.label ?? request.audience}</Text>
        {audience && <Text style={styles.secondary}>{audience.description}</Text>}
      </Field>
      <Field label="Üstlenenler">
        {request.claimedBy.length > 0 ? (
          // Aynı ad (ya da iki "—") gelebilir; sıra numarası anahtarı tekil tutar.
          request.claimedBy.map((name, index) => (
            <Text key={`${index}-${name}`} style={styles.value}>
              {name}
            </Text>
          ))
        ) : (
          <Text style={styles.secondary}>Henüz üstlenen yok</Text>
        )}
      </Field>
      {/* Ekler (GNL-2.2-T4, AC5): talebi görebilen herkese görünür; yetkiyi veritabanı korur. Eki yoksa bölüm çizilmez. */}
      <RequestAttachments requestId={request.id} />
      {/* Yazışma (25 · GNL-2.10-T3): kendi yükleme ve hata durumu var; okunamazsa detay açık kalır. */}
      <RequestMessages key={messagesVersion} requestId={request.id} />
      {/* Mesaj yazma (CU-z8r3fe9h4v): kapalı ve iptal edilmiş talepte pasif, nedeni yazar. */}
      <MessageComposer
        requestId={request.id}
        status={request.status}
        onSent={() => setMessagesVersion((n) => n + 1)}
        onClosed={onRequestChanged}
      />

      {onEdit && (
        <Pressable
          style={styles.edit}
          onPress={onEdit}
          disabled={cancelling}
          accessibilityRole="button"
          accessibilityState={{ disabled: cancelling }}
        >
          <Text style={styles.editText}>Talebi düzenle</Text>
        </Pressable>
      )}

      {outcomeActions}
      {onCancel && <CancelButton onConfirm={onCancel} busy={cancelling} />}
    </ScrollView>
  );
}

// Onay penceresi: "Vazgeç" hiçbir şey yapmaz, "İptal et" talebi iptal eder.
function CancelButton({ onConfirm, busy }: { onConfirm: () => void; busy: boolean }) {
  function askConfirmation() {
    Alert.alert(
      'Talebi iptal et',
      'Bu talebi iptal etmek istiyor musun? İptal edilen talep sorumluların listesinden kalkar ve bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'İptal et', style: 'destructive', onPress: onConfirm },
      ],
    );
  }

  return (
    <Pressable
      style={[styles.cancel, busy && styles.cancelBusy]}
      onPress={askConfirmation}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy, busy }}
    >
      <Text style={styles.cancelText}>{busy ? 'İptal ediliyor…' : 'Talebi iptal et'}</Text>
    </Pressable>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable style={styles.back} onPress={onPress} accessibilityRole="button">
      <Text style={styles.backText}>‹ Taleplerim</Text>
    </Pressable>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const BLUE = '#1565c0';
const RED = '#c62828';

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 16, gap: 8 },
  back: {
    alignSelf: 'flex-start',
    minHeight: MIN_TOUCH_SIZE,
    minWidth: MIN_TOUCH_SIZE,
    justifyContent: 'center',
  },
  backText: { fontSize: 16, color: BLUE },
  trackingNo: {
    alignSelf: 'flex-start',
    fontSize: 12,
    color: '#555',
    backgroundColor: '#eee',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 8,
  },
  title: { fontSize: 22, fontWeight: '700' },
  statusBox: { backgroundColor: '#e3f2fd', borderRadius: 8, padding: 10, gap: 2 },
  statusLabel: { fontSize: 15, fontWeight: '700', color: BLUE },
  statusDescription: { fontSize: 13, color: '#333' },
  field: { marginTop: 8, gap: 2 },
  label: { fontSize: 13, fontWeight: '600', color: '#666' },
  value: { fontSize: 15 },
  secondary: { fontSize: 13, color: '#666' },
  cancel: {
    marginTop: 12,
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: RED,
    alignItems: 'center',
  },
  cancelBusy: { opacity: 0.5 },
  edit: {
    marginTop: 24,
    minHeight: MIN_TOUCH_SIZE,
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BLUE,
    alignItems: 'center',
  },
  editText: { fontSize: 15, fontWeight: '600', color: BLUE },
  cancelText: { fontSize: 15, fontWeight: '600', color: RED },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  notFoundTitle: { fontSize: 18, fontWeight: '700' },
  notFoundDescription: { fontSize: 14, color: '#555', textAlign: 'center' },
});
