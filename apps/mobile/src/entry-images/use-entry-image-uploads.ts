import { useCallback, useEffect, useRef, useState } from 'react';

import { checkImageFile, type ImageLimits } from '../camera/image-limits';
import { readPhotoFile } from '../camera/photo-file';
import { prepareImage } from '../lib/images/prepare-image';
import { supabase } from '../lib/supabase';
import {
  entryImagePath,
  hasPendingUploads,
  orphanPaths,
  removeImage,
  updateImage,
  uploadedPaths,
  type EntryImage,
} from './entry-image-state';
import { deleteEntryImage, deleteEntryImages, uploadEntryImage } from './upload-entry-image';

/**
 * Formdaki görsellerin yüklenmesi (GNL-1.5-T4). Her görsel eklenince ayrı ayrı yüklenir ve kendi
 * ilerlemesini taşır. Başarısız görsel "Tekrar dene" ile aynı yola yeniden yüklenir.
 *
 * "Kaldır" (GNL-1.6-T1): yüklenmiş görsel Storage'dan silinir; silinemezse listede kalır ve "Tekrar dene"
 * ile yeniden silinir (dosya silinmeden listeden çıkmaz). Yüklenmemiş görsel hemen listeden çıkar.
 *
 * `entryId`: form açılınca üretilen kayıt kimliği; dosyalar bu kimliğin klasörüne yüklenir ve kayıt
 * aynı kimlikle eklenir (25 · GNL-1.7-T2).
 * Form kapanınca (kaydedilmeden ya da kaydedildikten sonra) süren yüklemeler iptal edilir ve kayda bağlanmamış
 * dosyalar silinir (en iyi çaba, 25). Silinemeyenleri sunucudaki saatlik temizlik 24 saat sonra siler.
 *
 * Boyut ve biçim yüklenecek dosyada, prepareImage'dan sonra denetlenir (GNL-1.5-T3): ham fotoğraf sınırı
 * aşabilir ama küçültülmüş hali sığar. Uymayan görsel listeden çıkar ve `notice` ile bildirilir.
 *
 * `existing` (31 · GNL-1.12-T2, düzenleme): kayda zaten bağlı görseller. Yüklenmiş olarak başlar ve kayda bağlı
 * sayılır: form kapanınca silinmez. "Kaldır" yalnız listeden çıkarır; dosya kaydetme başarılı olunca silinir
 * (update_entry kaldırılan yolları döner). Yeni görsel aynı klasöre, mevcut sıra numaralarından sonra yüklenir.
 * Oluşturmada `existing` boştur ve davranış değişmez.
 */
export function useEntryImageUploads(entryId: string, existing: readonly ExistingEntryImage[] = []) {
  const [images, setImages] = useState<EntryImage[]>(() => existing.map(toExistingImage));
  const [notice, setNotice] = useState<string | null>(null);
  const limitsRef = useRef<ImageLimits | null>(null);
  const nextKey = useRef(nextKeyAfter(existing));
  const controllers = useRef(new Map<number, AbortController>());
  // Kapanışta silinecek dosyaları bulmak için son liste ve kayda bağlanan yollar.
  const imagesRef = useRef<EntryImage[]>(images);
  // Kayda zaten bağlı görseller baştan bağlı sayılır (düzenleme); kapanışta silinmez.
  const existingRef = useRef(new Set(existing.map((image) => image.storagePath)));
  const linkedRef = useRef(new Set(existing.map((image) => image.storagePath)));

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    const running = controllers.current;
    // Küme yeniden atanmaz, yalnız içine eklenir; kapanışta güncel içeriği okunur.
    const linked = linkedRef.current;
    return () => {
      running.forEach((controller) => controller.abort());
      running.clear();
      // Bağlanmamış dosyalar: kaydedilmeden kapanan form, kaldırılamayan ya da iptal edilen yükleme.
      // Kayda bağlı dosyayı veritabanı zaten sildirmez; burada hiç denenmez.
      const orphans = orphanPaths(imagesRef.current, linked);
      if (orphans.length > 0) {
        deleteEntryImages(orphans).catch((e: unknown) =>
          console.error('Kaydedilmeyen kaydın görselleri silinemedi', e),
        );
      }
    };
  }, []);

  const patch = useCallback((key: number, change: Partial<Omit<EntryImage, 'key'>>) => {
    setImages((current) => updateImage(current, key, change));
  }, []);

  const run = useCallback(
    async (key: number, sourceUri: string, preparedUri: string | null) => {
      const controller = new AbortController();
      controllers.current.set(key, controller);
      try {
        let fileUri = preparedUri;
        if (!fileUri) {
          patch(key, { status: 'preparing', progress: 0 });
          // Yüklemeden önce mutlaka: küçültür, JPG'ye çevirir, konum verisini düşürür (#37).
          fileUri = (await prepareImage(sourceUri)).uri;
          if (controller.signal.aborted) return;
          // prepareImage her zaman JPG yazar. Uymayan dosya yüklenmez; tekrar denemek sonucu değiştirmez.
          const limits = limitsRef.current;
          const check = limits
            ? checkImageFile(readPhotoFile(fileUri, 'jpg'), limits)
            : ({ ok: false, message: 'Görsel ayarları okunamadı. Tekrar dene.' } as const);
          if (!check.ok) {
            setImages((current) => current.filter((item) => item.key !== key));
            setNotice(check.message);
            return;
          }
          patch(key, { preparedUri: fileUri });
        }

        const { data, error } = await supabase.auth.getSession();
        if (error || !data.session) throw error ?? new Error('Oturum yok');
        const path = entryImagePath(data.session.user.id, entryId, key);

        patch(key, { status: 'uploading', progress: 0, storagePath: path });
        let shown = 0;
        await uploadEntryImage({
          fileUri,
          path,
          accessToken: data.session.access_token,
          signal: controller.signal,
          onProgress: (sent) => {
            // Bildirilen ilerleme telefonun gönderim belleğine yazılan bayttır; sunucu onaylayana kadar
            // %100 gösterilmez (küçük dosya belleğe bir anda sığar, yanıt ise sonra gelir).
            const progress = Math.min(sent, 0.99);
            // Her yüzde değişiminde bir kez günceller; sık gelen bildirimler ekranı yormaz.
            if (Math.floor(progress * 100) === Math.floor(shown * 100)) return;
            shown = progress;
            patch(key, { progress });
          },
        });
        patch(key, { status: 'uploaded', progress: 1 });
      } catch (e) {
        if (controller.signal.aborted) return;
        console.error('Görsel yüklenemedi', e);
        patch(key, { status: 'failed' });
      } finally {
        controllers.current.delete(key);
      }
    },
    [entryId, patch],
  );

  /** Kameradan onaylanan görseli listeye ekler ve hemen yüklemeye başlar. Görselin anahtarını döner. */
  const add = useCallback(
    (sourceUri: string, limits: ImageLimits): number => {
      limitsRef.current = limits;
      setNotice(null);
      const key = nextKey.current++;
      setImages((current) => [
        ...current,
        { key, sourceUri, preparedUri: null, status: 'preparing', progress: 0, storagePath: '' },
      ]);
      void run(key, sourceUri, null);
      return key;
    },
    [run],
  );

  // Yüklenmiş görselin dosyasını siler. Başarılıysa görsel listeden çıkar, değilse "Kaldırılamadı" kalır.
  const removeUploaded = useCallback(
    async (key: number, path: string) => {
      patch(key, { status: 'removing' });
      try {
        await deleteEntryImage(path);
        setImages((current) => removeImage(current, key));
      } catch (e) {
        console.error('Görsel Storage\'dan silinemedi', e);
        patch(key, { status: 'removeFailed' });
      }
    },
    [patch],
  );

  /** Başarısız yüklemeyi ya da silinemeyen görseli yeniden dener. */
  const retry = useCallback(
    (key: number) => {
      const image = images.find((item) => item.key === key);
      if (!image) return;
      if (image.status === 'removeFailed') {
        void removeUploaded(key, image.storagePath);
        return;
      }
      if (image.status !== 'failed') return;
      // Durum hemen değişir: iki hızlı basış iki yükleme başlatmaz.
      patch(key, { status: image.preparedUri ? 'uploading' : 'preparing', progress: 0 });
      void run(key, image.sourceUri, image.preparedUri);
    },
    [images, patch, removeUploaded, run],
  );

  /** "Kaldır": görseli formdan çıkarır; yüklenmişse önce Storage'dan siler. */
  const remove = useCallback(
    (key: number) => {
      const image = images.find((item) => item.key === key);
      if (!image || image.status === 'removing') return;

      // Kayda bağlı görsel (düzenleme): yalnız listeden çıkar. Dosya kaydetme başarılı olunca silinir; kullanıcı
      // kaydetmeden çıkarsa görsel kayıtta kalır.
      if (existingRef.current.has(image.storagePath)) {
        setImages((current) => removeImage(current, key));
        return;
      }

      if (image.status === 'uploaded' || image.status === 'removeFailed') {
        void removeUploaded(key, image.storagePath);
        return;
      }

      // Hazırlanıyor, yükleniyor ya da yüklenemedi: işlem iptal edilir, görsel hemen çıkar.
      controllers.current.get(key)?.abort();
      controllers.current.delete(key);
      setImages((current) => removeImage(current, key));
      // Yükleme iptalden hemen önce sunucuda tamamlanmış olabilir; dosya varsa silinir. Silinemezse
      // kayda bağlanmamış dosya olarak kalır, temizliği 25'te (GNL-1.7-T2).
      if (image.storagePath) {
        deleteEntryImage(image.storagePath).catch((e: unknown) =>
          console.error('İptal edilen görselin dosyası silinemedi', e),
        );
      }
    },
    [images, removeUploaded],
  );

  /** Kayda zaten bağlı (düzenlemede formla gelen) yol mu? Bunlar markLinked/unmarkLinked'e verilmez. */
  const isExisting = useCallback((path: string) => existingRef.current.has(path), []);

  /** Bu yollar kayda bağlanıyor (kayıt isteği gitti): form kapanınca silinmez. */
  const markLinked = useCallback((paths: readonly string[]) => {
    paths.forEach((path) => linkedRef.current.add(path));
  }, []);

  /** Kayıt başarısız: yollar yine bağlanmamış sayılır, form kapanınca silinir. */
  const unmarkLinked = useCallback((paths: readonly string[]) => {
    paths.forEach((path) => linkedRef.current.delete(path));
  }, []);

  return {
    images,
    /** Son eklenen görsel sınıra uymadığı için eklenmediyse kullanıcıya gösterilecek metin. */
    notice,
    add,
    retry,
    remove,
    /** Hazırlanan, yüklenen ya da kaldırılan görsel varken "Kaydet" bekler. */
    pending: hasPendingUploads(images),
    /** Kayda bağlanacak yollar, eklenme sırasıyla (25). */
    uploadedPaths: uploadedPaths(images),
    markLinked,
    unmarkLinked,
    isExisting,
  };
}

/** Kayda bağlı görsel (düzenleme): Storage yolu ve önizleme adresi (imzalı URL). */
export type ExistingEntryImage = {
  storagePath: string;
  previewUri: string;
};

/** Yol <user_id>/<entry_id>/<sıra>.jpg; sıra okunamazsa 0 (yeni anahtarlar yine çakışmaz, bkz. nextKeyAfter). */
function keyFromPath(path: string): number {
  const match = /\/(\d+)\.jpg$/.exec(path);
  return match ? Number(match[1]) : 0;
}

function toExistingImage(image: ExistingEntryImage, index: number): EntryImage {
  // Anahtar dosyadaki sıra numarasıdır; okunamazsa listede tekil kalması için eksi sayı verilir.
  const key = keyFromPath(image.storagePath) || -(index + 1);
  return {
    key,
    sourceUri: image.previewUri,
    preparedUri: image.previewUri,
    status: 'uploaded',
    progress: 1,
    storagePath: image.storagePath,
  };
}

/** Yeni görselin sıra numarası mevcutların en büyüğünden sonra başlar: aynı klasörde dosya adı çakışmaz. */
function nextKeyAfter(existing: readonly ExistingEntryImage[]): number {
  return existing.reduce((max, image) => Math.max(max, keyFromPath(image.storagePath)), 0) + 1;
}
