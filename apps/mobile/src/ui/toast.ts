// Kısa süreli bilgi mesajı ("Kaydedildi"). Bir ekran kapanırken gösterilen mesaj sonraki ekranda görünsün
// diye durum kökte tutulur; ToastHost (kök düzende) bunu çizer.

type Toast = { id: number; message: string };

let current: Toast | null = null;
let counter = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** Mesajı gösterir; `durationMs` sonra kendiliğinden kapanır. Yeni mesaj eskisinin yerini alır. */
export function showToast(message: string, durationMs = 2600) {
  if (timer) clearTimeout(timer);
  counter += 1;
  current = { id: counter, message };
  emit();
  timer = setTimeout(() => {
    current = null;
    timer = null;
    emit();
  }, durationMs);
}

export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToast(): Toast | null {
  return current;
}
