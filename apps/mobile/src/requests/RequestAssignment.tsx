import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  fetchRequestAssignment,
  isUnassigned,
  type RequestAssignment as Assignment,
} from './request-assignment-query';
import { subscribeToRequestAssignment } from './request-assignment-realtime';

type Props = {
  requestId: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  // assignment null: talep artık görülemiyor (RLS döndürmedi); bölüm hiçbir şey çizmez.
  | { status: 'ready'; assignment: Assignment | null };

// Art arda gelen olaylar (ör. üstlenme hem request_claims hem requests'i değiştirir) tek okumaya indirilir.
const REFRESH_DEBOUNCE_MS = 300;

/**
 * Talep detayındaki "Atanan grup" ve "Üstlenenler" bölümü (24 · GNL-2.5-T2). Verisini kendisi okur;
 * ekran açıkken atama ya da üstlenme değişirse yükleme göstermeden yeniden okur. Ekrandan çıkınca
 * (bileşen kaldırılınca) abonelik kapanır.
 */
export default function RequestAssignment({ requestId }: Props) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  // Her artışta veri yeniden istenir ("Tekrar dene" ve canlı güncelleme).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Ekran kapandıysa ya da yeni istek başladıysa eski cevap yok sayılır.
    let stale = false;
    fetchRequestAssignment(requestId).then(
      (assignment) => {
        if (!stale) setLoadState({ status: 'ready', assignment });
      },
      (error: unknown) => {
        // Kullanıcıya iç ayrıntı gösterilmez; hata yutulmaz, kaydedilir.
        console.error('Talep ataması okunamadı', error);
        if (!stale) setLoadState({ status: 'error' });
      },
    );
    return () => {
      stale = true;
    };
  }, [requestId, attempt]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToRequestAssignment(requestId, () => {
      clearTimeout(timer);
      // Ekrandaki bilgi yerinde kalır; yeni veri gelince değişir.
      timer = setTimeout(() => setAttempt((n) => n + 1), REFRESH_DEBOUNCE_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [requestId]);

  function retry() {
    setLoadState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }

  if (loadState.status === 'loading') {
    return (
      <View style={styles.field}>
        <ActivityIndicator style={styles.loading} />
      </View>
    );
  }

  if (loadState.status === 'error') {
    return (
      <View style={styles.field}>
        <Text style={styles.secondary}>Atama bilgisi yüklenemedi.</Text>
        <Pressable style={styles.retry} onPress={retry} accessibilityRole="button">
          <Text style={styles.retryText}>Tekrar dene</Text>
        </Pressable>
      </View>
    );
  }

  const { assignment } = loadState;
  if (assignment === null) {
    return null;
  }

  return (
    <>
      <Field label="Atanan grup">
        {isUnassigned(assignment) ? (
          <Text style={styles.secondary}>Atama bekliyor</Text>
        ) : (
          <>
            {assignment.groupName !== null && (
              <Text style={styles.value}>{assignment.groupName}</Text>
            )}
            {/* Elle yönlendirilen talepte kişi, grup olsun olmasın görünür. Rol yalnız biliniyorsa yazılır. */}
            {assignment.assignedUser !== null && (
              <Text style={assignment.groupName !== null ? styles.secondary : styles.value}>
                {assignment.assignedUser.role
                  ? `${assignment.assignedUser.name} · ${assignment.assignedUser.role}`
                  : assignment.assignedUser.name}
              </Text>
            )}
          </>
        )}
      </Field>
      <Field label="Üstlenenler">
        {assignment.claimedBy.length > 0 ? (
          // Aynı ad (ya da iki "—") gelebilir; sıra numarası anahtarı tekil tutar.
          assignment.claimedBy.map((name, index) => (
            <Text key={`${index}-${name}`} style={styles.value}>
              {name}
            </Text>
          ))
        ) : (
          <Text style={styles.secondary}>Henüz üstlenen yok</Text>
        )}
      </Field>
    </>
  );
}

// RequestDetail'deki Field ile aynı görünüm; o dosyada fark küçük kalsın diye burada ayrı tutuldu.
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const BLUE = '#1565c0';

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  field: { marginTop: 8, gap: 2 },
  label: { fontSize: 13, fontWeight: '600', color: '#666' },
  value: { fontSize: 15 },
  secondary: { fontSize: 13, color: '#666' },
  loading: { alignSelf: 'flex-start' },
  retry: { alignSelf: 'flex-start', minHeight: MIN_TOUCH_SIZE, justifyContent: 'center' },
  retryText: { fontSize: 15, color: BLUE },
});
