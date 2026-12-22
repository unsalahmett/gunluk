"use client";

import { useState } from "react";
import type { EntryImage } from "@/lib/entry-detail-query";
import { CrossIcon, RemoveDialog, Viewer } from "./EntryImageGallery";
import styles from "./RowImages.module.css";

// Kayıt listesinde satırın sağındaki küçük görsel önizlemeleri.
// - Küçük resme basınca büyük görüntüleyici açılır (detay paneline gitmeden; ←/→ ile gezilir, Esc kapatır).
// - Kaldırma izni olana her küçük resmin sağ üstünde çarpı çıkar; çarpı ortada gerekçe penceresini açar.
// Görüntüleyici ve gerekçe penceresi detay panelindekiyle aynıdır (EntryImageGallery).

/** Satırda en çok bu kadar küçük resim; fazlası "+n" ile görüntüleyiciye açılır. */
const MAX_THUMBS = 3;

export default function RowImages({
  images,
  canModerate,
}: {
  images: EntryImage[];
  canModerate: boolean;
}) {
  const live = images.filter((i) => i.removal === null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [removing, setRemoving] = useState<EntryImage | null>(null);

  if (live.length === 0) return null;
  const shown = live.slice(0, MAX_THUMBS);
  const extra = live.length - shown.length;

  return (
    <div className={styles.strip}>
      {shown.map((image, i) => (
        <div key={image.id} className={styles.thumb}>
          <button
            type="button"
            className={styles.open}
            onClick={() => setViewing(i)}
            aria-label={`Görsel ${i + 1} / ${live.length}: büyüt`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt="" loading="lazy" decoding="async" />
            {i === shown.length - 1 && extra > 0 ? (
              <span className={styles.more} aria-hidden="true">
                +{extra}
              </span>
            ) : null}
          </button>
          {canModerate && (
            <button
              type="button"
              className={styles.remove}
              onClick={() => setRemoving(image)}
              aria-label={`Görsel ${i + 1}'i kaldır`}
              title="Görseli kaldır"
            >
              <CrossIcon />
            </button>
          )}
        </div>
      ))}

      {viewing !== null && live[viewing] && (
        <Viewer
          images={live}
          index={viewing}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
        />
      )}
      {removing && (
        <RemoveDialog
          key={removing.id}
          image={removing}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
