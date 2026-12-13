import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  /** "Kayıt oluştur" formunu açar. Verilmezse (pasif katılımcı, 04 · GNL-4.2-T1 AC2) düğme hiç çizilmez. */
  onCreateRecord?: () => void;
};

// GNL-1.10 AC5: hiç kayıt yoksa boş durum mesajı ve "Kayıt oluştur" butonu.
export default function MyRecordsEmptyState({ onCreateRecord }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Henüz kayıt yok</Text>
      {onCreateRecord ? (
        <>
          <Text style={styles.description}>Divizyon’daki gününü ilk kaydınla anlatmaya başla.</Text>
          <Pressable
            onPress={onCreateRecord}
            accessibilityRole="button"
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Text style={styles.buttonText}>Kayıt oluştur</Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1c1f24',
  },
  description: {
    fontSize: 15,
    lineHeight: 21,
    color: '#5b6270',
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    backgroundColor: '#1c1f24',
    borderRadius: 10,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
