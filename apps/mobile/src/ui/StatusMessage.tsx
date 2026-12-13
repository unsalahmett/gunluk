import { Pressable, StyleSheet, View } from 'react-native';

import { RENK } from '../giris/tema';
import Text from './AppText';
import Icon, { type IconName } from './Icon';
import GlassView from './glass/GlassView';
import { FONT } from '../theme/fonts';

type StatusMessageProps = {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  testID?: string;
  /** Başlığın üstünde gösterilen ikon (örn. 'wifi-off' bağlantı yokken). */
  icon?: IconName;
};

/**
 * Boş liste ve hata durumları (tasarım sistemi §5.4): ne olduğunu söyler, gerekirse tek bir eylem sunar.
 * Hata iç ayrıntı (SQL, anahtar) içermez; ayrıntı konsola yazılır.
 */
export default function StatusMessage({ title, body, actionLabel, onAction, testID, icon }: StatusMessageProps) {
  return (
    <View testID={testID} style={styles.container}>
      {icon ? <Icon name={icon} color={RENK.ikincil} size={28} /> : null}
      <Text style={styles.title}>{title}</Text>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <GlassView variant="clear" radius={22} style={styles.actionGlass}>
            <Text style={styles.actionText}>{actionLabel}</Text>
          </GlassView>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 32 },
  title: { fontFamily: FONT.bold, fontSize: 17, lineHeight: 24, color: RENK.metin, textAlign: 'center' },
  body: { fontFamily: FONT.regular, fontSize: 15, lineHeight: 22, color: RENK.ikincil, textAlign: 'center' },
  action: { marginTop: 8, minHeight: 44 },
  actionGlass: { minHeight: 44, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  actionPressed: { opacity: 0.7 },
  actionText: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20, color: RENK.metin },
});
