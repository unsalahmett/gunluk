# Divizyon Günlüğü · Tasarım kuralları

> **Durum: revize ve güncel (12 Aralık 2026).** Bu dosya mobil arayüz için geçerli tasarım kurallarıdır; önceki tasarım kurallarının yerine geçer.
> Arayüz ekranları (22 ekran: giriş, Günlük, Akış, Taleplerim, Profil, menüler, çevrimdışı ve onay durumları) bu kurallarla birlikte hazırlandı: [arayuz-tasarimi-revize.pdf](arayuz-tasarimi-revize.pdf). Sayfa sırası tasarım panosundaki numaralara göre.

Mobil uygulama için arayüz kuralları. Kaynak: Süeda'nın ilk tasarımı ve üzerine yapılan revizyonlar (12 Aralık 2026). Çalışan demo bu kurallarla yapıldı.

---

## 1. Temel ilkeler

1. **Günlük önce gelir.** Uygulama Günlük ekranıyla açılır; alt barda ilk sekme Günlük'tür ve turuncuyla vurgulanır.
2. **Görsel isteğe bağlıdır.** Kayda görsel eklemek zorunlu değildir; görselsiz kayıt da kaydedilir. (Tasarım panosunda görsel zorunlu gösteriliyordu; bu kural onun yerine geçer.)
3. **Ana eylem sağ üsttedir.** Kayıt ekle, Kaydet, Talep oluştur, Talebi oluştur hep sağ üstte, turuncu cam düğmedir. Alt barda + düğmesi yoktur.
4. **Seçim, açılan menüyle yapılır.** Tür, durum ve kişi seçimleri sıralı çip düğmeler yerine basınca açılan cam menüdür.
5. **Liste ekranlarında arama + filtre bir arada.** Arama çubuğu solda, filtre düğmeleri sağda yuvarlak cam düğme.
6. **Bağlantı yoksa iş durmaz.** Kayıt telefonda bekler, bağlantı gelince kendiliğinden gönderilir; akış son hâliyle kalır.

---

## 2. Renkler

| Rol | Değer | Kullanım |
|---|---|---|
| Zemin | `#FEFEFE` | Ekran zemini |
| Talep detayı zemini | `#EDEFF4` | Detay ve Sohbet sekmelerinin altı |
| Metin | `#212121` | Başlık ve gövde |
| İkincil metin | `#60697B` | Tarih, meta, açıklama |
| Pasif ikon / sekme | `#4A5262` | Seçili olmayan alt bar sekmeleri |
| Çizgi | `#E3E6ED` | Ayraçlar |
| Form çerçevesi | `#8C93A1` | Input, radyo |
| Amber (marka) | `#FAB758` | Avatar, Sohbet'te "Sen" balonları |
| Turuncu cam başlangıç | `#FFB860` | Turuncu düğme degradesinin açık ucu |
| Turuncu cam bitiş | `#F07C1A` | Turuncu düğme degradesinin koyu ucu, sayaç rozeti, sekme çizgisi |
| Turuncu üstü metin | `#1F1300` | Turuncu düğme içindeki yazı ve ikon |
| Günlük vurgusu | `#C25E0A` | Günlük sekmesi seçili değilken yazı ve ikon |
| Hata / sil | `#A3323B` | Sil, çıkış, hata mesajı |

Arka plan ışıkları (camın kırılması görünsün diye): sağ üstte `#FFE2BD`, sol altta `#E6E9FF` yumuşak radyal lekeler.

### Kayıt türleri

| Tür | Zemin | Renk |
|---|---|---|
| Yapılan iş | `#EFEAFE` | `#5B3FB8` |
| Deneyim | `#E7EEFB` | `#2F57A8` |
| Etkileşim | `#FDE8F0` | `#A1305E` |
| Anı | `#F7EAE3` | `#8A4A2B` |
| Öğrenme | `#E0F4F1` | `#11695E` |

### Talep türleri

| Tür | Zemin | Renk |
|---|---|---|
| Ekipman desteği | `#E7EEFB` | `#2F57A8` |
| Teknik destek | `#E7EEFB` | `#2F57A8` |
| Proje önerisi | `#EFEAFE` | `#5B3FB8` |
| Program ve mentorluk | `#E0F4F1` | `#11695E` |
| Mekân ve operasyon | `#F7EAE3` | `#8A4A2B` |
| Diğer | `#EDEFF4` | `#4A5262` |

### Durumlar

| Durum | Zemin | Renk |
|---|---|---|
| Talep · Açık | `#E7EEFB` | `#2F57A8` |
| Talep · Üstlenildi | `#FDEBCB` | `#8A5300` |
| Talep · Çözüldü | `#E3F6F0` | `#1F7A5E` |
| Kayıt · Gönderilmeyi bekliyor | `#FFF1DC` | `#8A5300` |
| Kayıt · Gönderiliyor | `#E7EEFB` | `#2F57A8` |
| Kayıt · Gönderilemedi | `#FBE4E6` | `#A3323B` |
| Kayıt · İptal edildi | `#EDEFF4` | `#4A5262` |

---

## 3. Tipografi

Yazı tipi: **Plus Jakarta Sans** (400, 500, 600, 700, 800).

| Öğe | Boyut / satır | Ağırlık |
|---|---|---|
| Ekran başlığı (Günlük, Taleplerim…) | 28 / 32 px, harf aralığı -0.02em | 700 |
| Alt ekran başlığı (Yeni kayıt, Talep detayı) | 19–20 px | 700 |
| Bölüm başlığı | 15 px | 700 |
| Gövde | 15 px / 1.47 | 400 |
| Form etiketi | 14 px | 700 |
| Düğme | 14–16 px | 700 |
| Meta, rozet, sekme yazısı | 12 px | 600–700 |

En küçük metin 12 px. Input yazısı 16 px (iOS yakınlaştırmasın diye).

---

## 4. Ölçüler

- Ekran: 390 × 844, yan boşluk 16 px, form ekranlarında içerik 112 px'ten başlar (giriş hariç; giriş formu güvenli alanda ortalanır, §8).
- **Güvenli alan.** İçerik saat, çentik ve ana ekran çubuğunun altına girmez. Boşluklar sabit rakamla verilmez; cihazdan okunur (`SafeAreaView` / `useSafeAreaInsets`). Ortalanan içerik (giriş, boş durum, hata) tüm ekrana göre değil, güvenli alana göre ortalanır. Alt bar ve sabit alt düğmeler alt boşluğun üstünde durur. Tasarım dosyalarında referans cihaz iPhone 17'dir (üst 62, alt 34).
- Dokunma alanı en az 44 × 44 px.
- Köşe: kart 18 px, input 14 px, tür seçici 18 px, menü 22 px, hap düğme tam yuvarlak.
- Boşluk: kartlar arası 10–12 px, bölümler arası 20–24 px.
- Alt bar: 66 px yüksek, kenarlardan 12 px, alttan 22 px, köşe 33 px.

---

## 5. Liquid glass

Tüm düğmeler, menüler, alt bar, arama çubuğu ve filtre düğmeleri camdır. İki malzeme var:

**Berrak cam (`.lg`)**: arkadaki içeriği bulanıklaştırıp gösterir.
```css
background: linear-gradient(140deg, rgba(255,255,255,.72), rgba(255,255,255,.28));
backdrop-filter: blur(18px) saturate(180%);
border: 1px solid rgba(255,255,255,.8);
box-shadow: inset 0 1px 1px rgba(255,255,255,.95),
            inset 0 -1px 2px rgba(255,255,255,.4),
            inset 0 0 16px rgba(255,255,255,.45),
            0 10px 30px rgba(30,34,40,.14);
```

**Turuncu cam (`.lgo`)**: ana eylem düğmeleri.
```css
background: linear-gradient(140deg, rgba(255,184,96,.97), rgba(240,124,26,.9));
backdrop-filter: blur(14px) saturate(180%);
border: 1px solid rgba(255,228,190,.9);
box-shadow: inset 0 1px 1px rgba(255,255,255,.9),
            inset 0 -2px 6px rgba(170,70,0,.28),
            inset 0 0 14px rgba(255,255,255,.28),
            0 10px 26px rgba(240,124,26,.38);
color: #1F1300;
```

- **Işık:** Camın üstünde, imlecin/parmağın olduğu noktayı izleyen yumuşak beyaz bir parlama var (radyal degrade, soft-light).
- **Düz cam (`.lg.flat`):** Bilgi kutuları ve uyarılar için gölgesi azaltılmış hâl.
- **Gerçek kütüphane:** Hedef görünüm liquidglass.onemorethink.dev bileşenleridir (WebGL). Bu kurallar onların CSS karşılığıdır; uygulamada kütüphane kullanılırsa onun değerleri geçerlidir.

---

## 6. Hareket

| Hareket | Değer |
|---|---|
| Basma | Ölçek 0.94, bırakınca yaylı geri dönüş `cubic-bezier(.34,1.56,.64,1)` 450 ms |
| Menü açılışı | Düğmenin camı menüye dönüşür: düğme boyutundan başlar, %55'te 1.05 × 1.035 taşar, oturur. 590 ms |
| Menü öğeleri | Bulanık (6 px) ve 1.08 büyükten netleşir, açılışın ilk ~%25'inde görünmez. 480 ms |
| Menü kapanışı | Cam düğmenin içine geri çekilir, öğeler 120 ms'de söner. 420 ms |
| Alt bar seçimi | Seçili sekmenin arkasındaki cam yeni sekmeye yaylanarak kayar, kayarken yatayda hafif uzar. 550 ms |
| Talep sekmeleri | Turuncu alt çizgi yaylanarak kayar. 550 ms |
| Arama odağı | Alan 1.025 büyür, büyüteç 1.15 ve -8° döner; temizle düğmesi 0'dan yaylanarak çıkar |
| Ekran geçişi | Sağdan 18 px kayarak belirir. 380 ms |
| Bildirim (toast) | Alttan yaylanarak çıkar, 2.6 sn kalır |
| Hata titremesi | Görsel zorunlu olmadığı için "görselsiz kaydedilemez" uyarısında kullanılmaz; gerekirse başka bir hata için ayrılır. Görsel ekle kutusu yatayda ±6 px titrer, çerçevesi kırmızı olur. 500 ms |

"Hareketi azalt" açıksa bütün animasyonlar kapanır, menüler anında açılır.

---

## 7. Bileşenler

### Alt bar
- Sıra: **Günlük · Akış · Taleplerim · Profil**. Ortada + yok.
- Günlük her zaman turuncu: seçili değilken turuncu yazı ve ince turuncu çerçeve, seçiliyken arkasındaki cam turuncu.
- Gönderilmeyi bekleyen kayıt sayısı Günlük'ün üstünde turuncu rozetle görünür.
- Detay ve form ekranlarında alt bar gizlenir.

### Kayıt ekle düğmesi (Günlük, sağ üst)
- Turuncu cam hap, 60 px yüksek, köşe 22 px.
- Solda 44 px yarı saydam beyaz kare içinde + ikonu, yanında "Kayıt ekle".

### Sağ üst eylem düğmeleri
- Kaydet, Talebi oluştur, Talep oluştur: turuncu cam hap, 44–48 px, ikon + yazı.
- Geri/Kapat: solda 44 px yuvarlak berrak cam.

### Tür seçici (formlarda)
- 52 px berrak cam düğme: renkli nokta + seçili tür + aşağı ok.
- Basınca menü düğmenin **olduğu yerde** açılır; düğme ile başlık arasında boşluk kalmaz.
- Her seçenekte 28 px renkli ikon kutusu, ad, seçiliyse onay işareti.

### Filtre düğmeleri (listelerde)
- 48 px yuvarlak berrak cam. Menü düğmenin altında, sağa hizalı açılır.
- Filtre seçiliyse düğmede renkli nokta, listenin üstünde kaldırılabilir etiket çıkar.
- Akış: tür (çizgi ikon) + kimin kayıtları (kişiler ikonu: Herkes, Ekibim, Benim).
- Taleplerim: tür (çizgi ikon) + durum (üç nokta: Tümü, Açık, Üstlenildi, Çözüldü).

### Arama çubuğu
- 48 px berrak cam hap, solda büyüteç, sağda yazınca beliren temizle düğmesi.
- Yazdıkça liste süzülür; Enter gerekmez.

### Kayıt kartı
- Beyaz, köşe 18 px, yumuşak gölge.
- Akış: kişi + tür çipi + metin (4 satır) + görseller + beğeni/yorum.
- Günlük: solda 92 px görsel (birden çoksa "+N"), sağda tür, metin (3 satır), saat ve sayılar.

### Talep detayı
- Üstte **Detay / Sohbet** sekmeleri; Sohbet'te rozet yok.
- Sağ üstte **⋯** menüsü: Düzenle, İptal et (onay penceresi önce açılır). Yalnız talep sahibine ve talep düzenlenebilirken görünür; istek sürerken ⋯ yerine dönen gösterge, düğme pasif.
- Detay sırası: tür · takip no + durum rozeti, başlık, açıklama → bilgi kutusu (Talep sahibi, Açılma, Kim görebilir, Alt tür, atama/Üstlenen) → Ekler → proje önerisi alanları (yalnız proje önerisinde) → kesik çizgili durum kutusu.
- Durum kutusu (çözüm varsa en üstte "✓ Çözüm"):
  - Açık: "Talebin alındı." / "Sorumlu ekip en kısa sürede ilgilenecek."
  - Üstlenildi: "<Ad> talebinle ilgileniyor." / "Eklemek istediğin bir şey varsa Sohbet'e yaz." (ad okunamazsa "Sorumlu ekip").
  - Yanıtlandı: kutu amber; "Sorunun çözüldü mü?", turuncu **Evet, çözüldü** (onaysız kapatır) ve beyaz **Hayır** ("Ne eksik kaldı?" gerekçe alanı, Gönder / Vazgeç). Altında kalan süre: "N gün içinde kendiliğinden kapanacak."; son gün "Bugün kendiliğinden kapanacak." turuncu. Gün Europe/Istanbul'a göre sayılır.
  - Kapandı: "Talep 13 Aralık'ta kapandı." 30 gün içindeyse "Sorun tekrar ederse yeniden açabilirsin." ve altı çizili **↻ Yeniden aç** (aynı gerekçe alanı); sonra "Sorun devam ediyorsa yeni talep oluşturabilirsin."
  - İptal: "Talep iptal edildi."
- Talep sahibi olmayan (sorumlu ya da talebi gören katılımcı) yalnız tarafsız bir durum satırı görür ("Talep alındı.", "<Ad> bu talepte çalışıyor.", "Talep … kapandı."); soru ve düğmeler yok.
- Bildirimler: kapatınca "Talebin kapandı."; yeniden açınca talepte üstlenen varsa "Talebin yeniden açıldı, sorumluya iletildi.", yoksa "Talebin yeniden açıldı.". Hata olursa bildirim değil uyarı penceresi.
- Sohbet: gün etiketi, kendi mesajların sağda amber, diğerleri solda beyaz (ad · rol), altta dosya ekle + mesaj alanı + turuncu gönder.

### Onay penceresi
- Alttan açılan cam pencere: başlık, tek cümle açıklama, kırmızı onay ve beyaz Vazgeç.

---

## 8. Ekranlar ve akış

| Ekran | İçerik |
|---|---|
| Giriş | E-posta → 8 haneli kod. Şifre yok. Logo ve "Divizyon Günlüğü" sol üstte sabit (üstten 64, soldan 16). Form bloğu (başlıktan alt nota) güvenli alanın ortasında; klavye açılınca blok yaylı biçimde kayar ve klavyenin 16 px üstünde durur, logo yerinde kalır. Hata ve uyarılar formun içinde. Birincil "Kod gönder" ve "Giriş yap" turuncu cam. Girişten sonra Günlük açılır. Kod ekranında "Demo" ipucu yoktur. |
| **Günlük** (açılış) | Takvim (yalnız kendi kayıtların + program etkinlikleri), seçili günün etkinlikleri ve kayıtları, sağ üstte Kayıt ekle |
| Yeni kayıt / Kaydı düzenle | Tür menüsü, metin (2.000), tarih (değiştirilemez), görseller (isteğe bağlı, en çok 10), sağ üstte Kaydet |
| Akış | "Divizyon Günlüğü" başlığı, arama + tür + kimin, kayıt kartları |
| Kayıt detayı | Metin, görseller, beğeni, yorumlar, altta yorum yaz; kendi kaydında Düzenle |
| Taleplerim | Arama + tür + durum, talep kartları, sağ üstte Talep oluştur |
| Yeni talep | Tür menüsü, başlık (120), açıklama, kim görebilir, ekler (5), sağ üstte Talebi oluştur |
| Talep detayı | Detay ve Sohbet sekmeleri |
| Profil | Yalnız kişi bilgisi, çıkış ve küçük Kayıt / Program günü / Talep etiketleri |

---

## 9. Çevrimdışı ve hata durumları

- **Bağlantı yok uyarısı:** Düz cam kutu, wifi-yok ikonu, tek cümle.
- **Kayıt:** Telefonda saklanır → "Gönderilmeyi bekliyor". Bağlantı gelince "Gönderiliyor…" → gönderildi.
- **Sunucu reddederse:** "Gönderilemedi" + Tekrar dene / Kaydı sil. Yazılanlar kaybolmaz.
- **Gün biterse:** Bekleyen kayıt "İptal edildi" olur (kayıt yazıldığı gün paylaşılır); Metni kopyala / Kaldır.
- **Akış:** Son hâli kalır, "en son HH:MM'de güncellendi" yazar; bağlantı gelince yenilenir.
- **Beğeni, yorum, talep, mesaj:** Bağlantı gerektirir; çevrimdışıyken kısa bir bildirim çıkar, işlem yapılmaz.

---

## 10. Metin dili

- Kısa, ikinci tekil şahıs, sıcak: "Kaydın telefonda saklandı", "Ne yaşadın, sana ne kattı?"
- Büyük harfle bağırma yok; başlıklar cümle düzeninde.
- Marka adı: **Divizyon Günlüğü**.
- Sayılar Türkçe biçimde: 2.000, 11 Aralık, 14:30.

---

## 11. Erişilebilirlik

- Metin kontrastı en az 4.5:1 (turuncu üstü yazı `#1F1300`).
- İkon düğmelerde `aria-label` (ör. "Aramayı temizle", "Çıkış yap").
- Menüler ok tuşları ve Esc ile çalışır, kapanınca odak düğmeye döner.
- Seçili sekme `aria-current="page"`, seçenekler `aria-selected`.
