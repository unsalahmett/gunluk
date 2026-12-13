import { StyleSheet, View } from 'react-native';

import { FONT } from '../theme/fonts';
import Text from '../ui/AppText';
import Icon from '../ui/Icon';
import { requestStatusColors, requestStatusName, requestTypeColors } from './request-badge-colors';

/** Talep türü rozeti (tasarım: türe özgü zemin ve yazı rengi, 12 px). */
export function RequestTypeBadge({ typeName }: { typeName: string }) {
  const colors = requestTypeColors(typeName);
  return (
    <View style={[styles.badge, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.color }]} numberOfLines={1}>
        {typeName}
      </Text>
    </View>
  );
}

/** Türün renkli yuvarlatılmış kare ikonu (liste kartı ve detay: 28 dp, tür renginde soluk zemin). */
export function RequestTypeIcon({ typeName, size = 28 }: { typeName: string; size?: number }) {
  const colors = requestTypeColors(typeName);
  return (
    <View
      style={[
        styles.typeIcon,
        { width: size, height: size, borderRadius: Math.round(size * 0.3), backgroundColor: colors.background },
      ]}
    >
      <Icon name="requests" color={colors.color} size={Math.round(size * 0.57)} bold />
    </View>
  );
}

/** Talep durumu rozeti; durum adı tablodan, "Kapandı" tasarımdaki adıyla "Çözüldü" görünür. */
export function RequestStatusBadge({ status, label }: { status: string; label: string }) {
  const colors = requestStatusColors(status);
  return (
    <View style={[styles.badge, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.color }]} numberOfLines={1}>
        {requestStatusName(status, label)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: 'flex-start', flexShrink: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  text: { fontFamily: FONT.bold, fontSize: 13, lineHeight: 16 },
  typeIcon: { alignItems: 'center', justifyContent: 'center' },
});
