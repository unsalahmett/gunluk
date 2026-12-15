import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';

import { isUnassigned } from './request-assignment-query';
import type { AssignmentLoadState } from './use-request-assignment';

type Props = {
  // Veriyi RequestDetail useRequestAssignment ile bir kez okur; durum kutusu da aynı sonucu kullanır.
  loadState: AssignmentLoadState;
  onRetry: () => void;
};

/**
 * Talep detayındaki "Atanan grup" ve "Üstlenenler" hücreleri (24 · GNL-2.5-T2). Kendi kartını çizmez:
 * detaydaki bilgi kartının içine (talep sahibi, açılma, kim görebilir ile) yan yana girer.
 * Veri okuma ve canlı güncelleme use-request-assignment.ts'te.
 */
export default function RequestAssignment({ loadState, onRetry }: Props) {
  if (loadState.status === 'loading') {
    return (
      <View style={styles.fullCell}>
        <ActivityIndicator color={RENK.metin} style={styles.loading} />
      </View>
    );
  }

  if (loadState.status === 'error') {
    return (
      <View style={styles.fullCell}>
        <Text style={styles.secondary}>Atama bilgisi yüklenemedi.</Text>
        <Pressable style={styles.retry} onPress={onRetry} accessibilityRole="button">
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

// Detaydaki bilgi hücreleriyle aynı görünüm ve genişlik (yarım satır; etiket üstte soluk, değer altta kalın).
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
  // Yükleme ve hata satırı kartın tam genişliğini kaplar.
  fullCell: { width: '100%' },
  field: { width: '50%', gap: 2, paddingRight: 8 },
  label: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  value: { fontFamily: FONT.bold, fontSize: 16, lineHeight: 22, color: RENK.metin },
  secondary: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  loading: { alignSelf: 'flex-start' },
  retry: { alignSelf: 'flex-start', minHeight: MIN_TOUCH_SIZE, justifyContent: 'center' },
  retryText: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 20, color: RENK.metin },
});
