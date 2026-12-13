import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';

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
      <View style={styles.card}>
        <ActivityIndicator color={RENK.metin} style={styles.loading} />
      </View>
    );
  }

  if (loadState.status === 'error') {
    return (
      <View style={styles.card}>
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
    <View style={styles.card}>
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
    </View>
  );
}

// Detaydaki bilgi hücreleriyle aynı görünüm (etiket üstte soluk, değer altta kalın).
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

// Dokunma alanı en az 44 px (erişilebilirlik).
const MIN_TOUCH_SIZE = 44;

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14, borderRadius: 22, backgroundColor: RENK.yuzey },
  field: { gap: 2 },
  label: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  value: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  secondary: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  loading: { alignSelf: 'flex-start' },
  retry: { alignSelf: 'flex-start', minHeight: MIN_TOUCH_SIZE, justifyContent: 'center' },
  retryText: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
});
