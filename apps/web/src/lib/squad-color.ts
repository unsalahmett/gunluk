// Squad adından kimlik rengi (tasarım kuralları §2.4). Bilinmeyen squad accent ile çizilir.
// Genel bakış grafikleri ve kayıt listesi aynı rengi kullanır.

type SquadKey = "gunluk" | "360" | "market" | "izleme";

function squadKey(name: string): SquadKey | null {
  const n = name.toLocaleLowerCase("tr-TR");
  if (n.includes("günlü") || n.includes("gunlu")) return "gunluk";
  if (n.includes("360")) return "360";
  if (n.includes("market")) return "market";
  if (n.includes("izleme")) return "izleme";
  return null;
}

/** Ekibin çizgi/dolgu rengi. */
export function squadColor(name: string): string {
  const key = squadKey(name);
  return key ? `var(--squad-${key})` : "var(--accent)";
}

/** Ekibin yumuşak zemin rengi (avatar, etiket). */
export function squadTint(name: string | null): string {
  const key = name ? squadKey(name) : null;
  return key ? `var(--squad-${key}-bg)` : "var(--yumusak)";
}

