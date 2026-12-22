// Hafif titreşim (revizyon mood: kayıt sonrası "hafif bir titreşim"). expo-haptics yeni geliştirme derlemesiyle gelir;
// eski derlemede yerel modül yoksa titreşim sessizce atlanır, ekran çalışmaya devam eder. iOS cihaz ayarına uyar.
export function successHaptic(): void {
  import('expo-haptics')
    .then((Haptics) => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    .catch((error: unknown) => console.warn('Titreşim çalışmadı', error));
}

// Takvim bir hafta/ay kayınca yumuşak bir dokunuş. Eski derlemede sessizce atlanır.
export function pageTurnHaptic(): void {
  import('expo-haptics')
    .then((Haptics) => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft))
    .catch((error: unknown) => console.warn('Titreşim çalışmadı', error));
}

// Akışta karta uzun basınca ifade balonu açılırken orta şiddette bir dokunuş. Eski derlemede sessizce atlanır.
export function longPressHaptic(): void {
  import('expo-haptics')
    .then((Haptics) => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))
    .catch((error: unknown) => console.warn('Titreşim çalışmadı', error));
}

// İfade balonunda bir emoji seçilince kısa seçim dokunuşu.
export function selectionHaptic(): void {
  import('expo-haptics')
    .then((Haptics) => Haptics.selectionAsync())
    .catch((error: unknown) => console.warn('Titreşim çalışmadı', error));
}
