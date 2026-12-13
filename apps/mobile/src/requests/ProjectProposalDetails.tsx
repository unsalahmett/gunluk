import { StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import { isProjectProposal, PROJECT_PROPOSAL_FIELDS, type ProjectProposal } from './project-proposal';

type Props = {
  /** Talebin türü (request_types.code). Proje önerisi değilse bölüm hiç çizilmez. */
  requestTypeCode: string;
  /** fetchProjectProposal'ın sonucu; henüz yüklenmediyse ya da satır yoksa null. */
  proposal: ProjectProposal | null;
};

// 22 · GNL-2.3-T3 · Talep detayındaki "Proje önerisi" bölümü.
// Detay ekranı (18 · GNL-2.6-T3) bu bileşeni açıklamanın altına ekler:
//   <ProjectProposalDetails requestTypeCode={talep.typeCode} proposal={proposal} />
// Diğer türlerde ve alanlar yokken hiçbir şey göstermez (AC4, "Dikkat" maddesi).
export default function ProjectProposalDetails({ requestTypeCode, proposal }: Props) {
  if (!isProjectProposal(requestTypeCode) || proposal === null) {
    return null;
  }

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">
        Proje önerisi
      </Text>
      {PROJECT_PROPOSAL_FIELDS.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={styles.fieldTitle} accessibilityRole="header">
            {field.title}
          </Text>
          <Text style={styles.fieldValue}>{proposal[field.key]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    padding: 16,
    gap: 12,
    borderRadius: 18,
    backgroundColor: RENK.yuzey,
    shadowColor: '#1E2228',
    shadowOpacity: 0.07,
    shadowRadius: 17,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  sectionTitle: { fontFamily: FONT.bold, fontSize: 15, lineHeight: 22, color: RENK.metin },
  field: { gap: 4 },
  fieldTitle: { fontFamily: FONT.semibold, fontSize: 14, lineHeight: 20, color: RENK.ikincil },
  fieldValue: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.metin },
});
