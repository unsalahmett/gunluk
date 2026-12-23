# Web paneli yeni arayüz: değişiklik notu

Görev: [CU-z8r3feekmk · yeni web paneli arayüzü tasarımı](https://app.clickup.com/t/z8r3feekmk)

Bu not, yeni arayüzün `dev`'deki panelden farkını anlatır. PR yalnız referans içindir, **merge edilmeyecek**. Revize görevlerini alan herkes kodu bu PR'dan alır, ayrıntıyı bu nottan okur.

**Ekran görüntüleri:** `docs/screenshots/` klasöründe (22 Aralık, kişisel alanlar bulanıklaştırıldı).

**Okurken:** "Eklendi" yeni gelen şeydir. "Değişti" aynı işin yeni görünümüdür. "Çıktı" `dev`'de olup yeni arayüzde artık olmayan şeydir. "Çıktı" başlıklı maddelerin bir kısmı başkalarının bitmiş görevlerinden gelir. Bunlar tasarım kararıyla bilerek kaldırıldı. Görev açarken ürün kararı gerekip gerekmediğine PO ile birlikte bakın.

## Değişmeyenler

- **Veri ve yetki:** Veri sorguları, yetki kontrolleri (`panel-access.ts`, `panel-role.ts`), oturum (`proxy.ts`, `auth.getUser()`) ve rota yapısı `dev`'deki gibi kaldı.
- **Direktörlük:** Bu rol yine yalnız toplu sonuç görür. Yeni grafikler tarayıcıya kişi bazlı veri göndermez.
- **Şema:** Tablo, RLS ya da şema değişikliği yok.

## Genel (bütün ekranlar)

**Eklendi**
- Marka fontu THICCCBOI (divizyon.org ile aynı, SIL Open Font License). Dosyalar `src/app/fonts/thicccboi/` altında.
- Açık ve koyu tema. Üst çubuğun sağındaki güneş / ay düğmesiyle değişir; seçim tarayıcıda saklanır.
- Ortak arayüz parçaları: `ui/Button`, `ui/Field`, `ui/Search`, `ui/Ticker`.
- Kişi avatarı (`Avatar`): şimdilik baş harfler gösterilir. Profil fotoğrafı alanı gelince fotoğraf eklenecek.
- Arama sonucunda eşleşen metin vurgulanır (`Highlight`).
- Ekip rengi (`lib/squad-color.ts`): her ekibin grafiklerde ve listelerde aynı rengi olur.
- Hareket dili: kartlar sırayla yerine oturur, sayılar kademeli sayar. "Hareketi azalt" ayarı açıksa animasyonlar kapanır.

**Değişti**
- Üst çubuk artık yol göstergesini, sayfa açıklamasını ve tema düğmesini gösterir. Örnek açıklamalar: "En yeni üstte · sayfa başına N kayıt", Direktörlük için "Yalnız toplu sonuçlar; kişi bazlı veri gösterilmez."

**Çıktı**
- Üst çubuktaki kayıt arama kutusu (`SearchBox`). Arama artık her sayfanın kendi tablosunun üstünde.
- Üst çubuktaki bugünün tarihi.
- `Sparkline` bileşeni. Genel bakış artık kendi grafiklerini kullanıyor.

## Giriş ekranı

**Eklendi**
- Yeni giriş iskeleti (`auth/AuthShell`): solda el çizimi illüstrasyon (`public/illustrations/panel-login.webp`), sağda iki adımlı e-posta kodu formu ve adım göstergesi ("Adım 1 / 2").
- Alt yazıda daktilo gibi değişen kelime (`auth/TypedWord`): "Her gün bırakılan iz, programın … yazar."
- Giriş ekranında sağ üstte tema düğmesi (güneş / ay).

**Değişmedi**
- Giriş akışı ve sunucu tarafı (`login/actions.ts`, e-posta ile tek kullanımlık kod).

## Genel bakış

**Değişti**
- Ekran yeniden düzenlendi: üstte KPI kartları, altında grafikler, talep durumu, ekip kayıt oranı (en yüksek 6 ekip) ve "Yanıt bekleyenler" tablosu. Tabloda takip no, başlık, durum ve kaç gündür beklediği yazar. Kişi adı yoktur.
- `dev`'deki "Dikkat gerektirenler" listesi "Yanıt bekleyenler" tablosu oldu. Sorgu aynı.

**Örnek veriyle çizilenler (`dev`'de de böyleydi)**
- Bugün kayıt bırakan, Ortalama ilk yanıt, Çözüm oranı ve Günlük kayıt sayısı grafiği hâlâ `lib/overview-sample.ts` içindeki sabit sayılarla çiziliyor.
- Kartlarda "Örnek" etiketi var.
- Gerçek veriye bağlamak ayrı bir iş. Bağlayan kişi, karttaki `sample` işaretini ve dosyayı kaldırmalı.

## Kayıtlar

**Eklendi**
- Üstte tür bandı (`RecordsKindBand`, `lib/records-summary.ts`): her tür grubunda kaç kayıt olduğu ve bugün kaç kayıt geldiği. Banda basınca o tür grubuna süzülür. Sayılar liste ile aynı fonksiyondan (`search_panel_entries`) ve aynı filtrelerle gelir, yalnız tür filtresi yok sayılır.
- Listede satırın küçük görselleri (`RowImages`).
- Kayıt detayında görsel galerisi (`EntryImageGallery`) ve listeden hızlı kaldırma (`EntryQuickRemove`).
- **Görseli gerekçesiyle kaldırma ve geri alma** (`records/image-moderation-actions.ts`). Bu özellik **veritabanını bekliyor**, ayrıntısı aşağıda.

**Değişti**
- Filtre formu yeniden çizildi. Ekip, sprint ve tarih alanları kaldı. Arama tablonun üstüne, tür seçimi tür bandına taşındı.

## Talepler

**Eklendi**
- Üstte nabız kartları (`RequestsKpis`): bugün gelen, açılmamış, yanıt bekleyen, kapanma oranı.
- Solda durum menüsü (`StatusCards`): her durumun sayısı ve yüzdesi, toplam çubuğu ve son 14 günün dağılımı. Duruma basınca liste o duruma süzülür.
- Sonuç kartında arama: takip no ya da başlık (`?q=`).
- Güne göre gruplanmış ve sayfalara bölünmüş liste (`Pagination`, `requests-days.ts`).

**Çıktı (tasarım kararıyla bilerek)**
- **Kutu sekmeleri:** kişiye göre kutular, ör. bana atananlar ve grubum (`RequestTabs`, `InboxTab`, `parseInboxTab`). Sayfa açılınca artık bütün talepler listelenir.
- **Filtre satırı** (`RequestFilters`):
  - tür filtresi (GNL-3.6-T3; #179 "yalnız etkin türler" dahil)
  - grup filtresi
  - iterasyon filtresi (GNL-3.6-T4, #176)
  - tarih aralığı
  - "Yalnız gecikenler" (GNL-8.3-T1, #125)
- Bunlara bağlı yardımcılar: `activeFilterOptions`, `createdAtBounds`, `fetchRequestFilterOptions`.
- Adresteki eski filtre parametreleri (`type`, `group`, `iteration`, `from`, `to`, `overdue`, `tab`) artık yok sayılır. Bu durum testte de var.

## Talep detayı

**Değişti**
- Sayfanın görünümü yenilendi: başlık, durum, mesajlar ve kullanıcı bloğu. Durum değiştirme, üstlenme ve yönlendirme işlemleri `dev`'deki gibi çalışır.

## Talep ayarları

**Değişti**
- Üstte özet kartları eklendi: talep türü sayısı (tanımsız tür varsa uyarır), aktif grup (üyesiz grup varsa uyarır), sorumlu kişi sayısı ve yönlendirme oranı (çubuklu).
- "Varsayılan gruplar" panel olarak yeniden çizildi (`TypeRoutingSettings`). Başlıkta tür sayısı ve "N tür yönlendirilmemiş" uyarısı var. Her tür tek satırda: ad, ardından "→" ve varsayılan grup. Grubu olmayan ya da kapalı türde satır kırmızı kenarlı olur ve uyarı yazıyla da verilir.
- Gruplar her biri ayrı kart: üyeler avatarlı etiket olarak görünür ve "×" ile çıkarılır, kişi seçilerek eklenir. Kartta grubun hangi talep türlerinin varsayılan grubu olduğu yazar.
- **Not:** Yerel tasarım `dev`'deki eski "Konular" bölümü üzerine yapılmıştı. `dev`'de bu bölüm #210 ile tür bazlı "Varsayılan gruplar"a dönüştüğü için tasarım yeni yapıya uyarlandı. #210'un mantığı aynen duruyor: kapalı grup seçilemez, uyarılar ve hata mesajları değişmedi.

## Katılım (yoklama)

**Eklendi**
- Özet kartları (`AttendanceSummary`).
- Günlük katılım grafiği (`AttendanceInsights`):
  - Çizgi ve alan grafiği. Ölçek verinin aralığına göre ayarlanır, eksende yuvarlak yüzdeler yazar.
  - Ortalama kesikli çizgiyle gösterilir, son gün vurgulanır.
  - Günün üzerine gelince tarih, yüzde ve kayıt bırakan / ekipteki kişi sayısı görünür.
  - Ekipte kimsenin olmadığı günde çizgi kesilir.
- Katılımcı dağılımı halkası: katılımcılar %80 ve üstü, %50–79, %1–49 ve "hiç yok" bantlarına ayrılır.

**Değişti**
- Özet kartları ve grafikler tablonun üstünde, tam genişlikte. Geçmiş paneli açılınca yalnız tablo daralır.
- Tablo ve lejant yeniden çizildi (`AttendanceTable`, `AttendanceLegend`, `AttendanceFilters`).

## Ekip karşılaştırma

**Eklendi**
- Özet kartları (`CoverageKpis`) ve en yüksek oranlı ekipler (`CoverageStandings`).
- Günlük kapsama eğrisi (`CoverageTrendChart`, `lib/coverage-trend.ts`):
  - En fazla 3 ekip öne çıkarılır, diğerleri ince gri çizgi olarak görünür, program ortalaması kesikli çizgiyle gösterilir.
  - Değerler tablo olarak da açılabilir.
  - Toplama sunucuda yapılır, tarayıcıya yalnız ekip başına oranlar gider.
- Ortak eşikler ve özet hesabı: `coverage-levels.ts`, `lib/coverage-summary.ts`.

**Değişti**
- Dönem filtresi ve tablo yeniden çizildi. Adreste dönem yoksa açık sprint seçili görünür. Satırdan katılım tablosuna geçerken aynı dönem taşınır.

## `dev`'e sonradan eklenen sayfalar (yeni arayüze uyarlandı)

Bu sayfalar yerel tasarımdan sonra `dev`'e girdi ve bu PR'da yeni arayüze uyarlandı. Uyarlama yalnız görünümü
kapsıyor. Veri sorguları, yetki kontrolleri ve kayıt işlemleri (`actions.ts`) sayfayı yazan arkadaşın bıraktığı gibi.

**Bütün sayfalar**
- Başlık ve açıklama üst çubuğa taşındı. Sayfa gövdesindeki `page-head` kalktı.
- Stüdyo onayı ve Etkinlik katılımı üst çubuk başlık listesine eklendi. Önceden bu sayfalarda üst çubuk boş kalıyordu.

### Program takvimi (`/program-calendar`, #212)
- **Değişti:** Sekmeler (`LensNav`) Katılım ekranındaki gibi alt çizgili oldu. Her sekmenin yanında kayıt sayısı yazıyor.
- **Değişti:** Ekleme formu ve liste ayrı paneller oldu. Listede satırın üstüne gelince zemin açılıyor. Düzenlenen satırın solunda amber çizgi çıkıyor.
- **Değişti:** Ana eylem (Ekle / Kaydet) amber, ikincil eylemler (Düzenle / Vazgeç) çerçeveli. Form alanları ortak alan stilini kullanıyor.
- **Çıktı:** `LensNav` bileşeni. Başka yerde kullanılmıyordu.

### Üyelik onayı (`/signup-approvals`, #228)

- **Vitrin sayfası:** arayüz çalışır ama veritabanına bağlı değildir. Kişiler kurgu (`lib/signup-sample.ts`), kararlar kaydedilmez; sayfada "Örnek" etiketi durur.
- Durum menüsü (Bekleyen, Onaylanan, Reddedilen, Tümü), ad ve e-posta araması, onay ve ret pencereleri, "Geri al".
- Yalnız Program ekibi açar. Gerçek veri GNL-8.4-T2 ile bağlanacak.

### Stüdyo onayı (`/studio`, #203)
- **Değişti:** İstekler tek panelde, başlıkta bekleyen sayısı var.
- **Değişti:** Her istek avatarlı bir satır: kişi, oda rozeti ve saat, amaç, istek zamanı.
- **Değişti:** Onayla amber, Reddet çerçeveli. Ret notu açılınca Reddet kırmızı oluyor.

### Etkinlik katılımı (`/event-attendance`, #195)
- **Değişti:** Etkinlik seçimi tek satır araç çubuğu oldu.
- **Değişti:** Etkinlik bilgisi (tür rozeti, ad, saat) ve QR paneli yan yana duruyor. Dar ekranda (1000 px altı) alt alta.
- **Eklendi:** Durum sayıları dört kart oldu (Katıldı, Online, Mazeretli, Katılmadı). Her kartta katılımcılara oranını gösteren ince çubuk var.
- **Değişti:** Katılımcı tablosunda avatar ve renkli durum rozeti var. Rozette durum yazıyla da yazıyor.

### Etkinlik QR ekranı (`/event-qr`, #195)
- **Değişti:** Projeksiyonda okunsun diye beyaz zemin ve siyah QR kaldı. Yalnız yazı tipi, başlık altı amber çizgi ve düğme yeni arayüze uyduruldu.

**Doğrulama:** Program takvimi ve stüdyo için ekran görüntüsünü alan hesabın yetkisi yoktu. Etkinlik katılımı ise kullanılan veritabanında `gunluk.event_roster` fonksiyonu olmadığı için açılmadı (#195'in migration'ı o ortama uygulanmamış). Bu üç sayfa kurgusal veriyle, geçici bir önizleme sayfasında açık ve koyu temada kontrol edildi. Görüntüleri `docs/screenshots/12-15` dosyalarında, adları `-fictional` ile bitiyor.

## Veritabanı bekleyen iş (`divizyon-veri`)

Kayıt görselini kaldırma ve geri alma özelliğinin arayüzü hazır, iki veritabanı fonksiyonu eksik:

| Fonksiyon | Parametre | İş |
| --- | --- | --- |
| `gunluk.unpublish_entry_image` | `p_image_id uuid`, `p_reason text` | Görseli gerekçesiyle kaldırır (silmez, gizler). Gerekçe boşsa reddeder. |
| `gunluk.republish_entry_image` | `p_image_id uuid` | Kaldırmayı geri alır. |

- **Davranış:** Fonksiyonlar `unpublish_entry` ile aynı mantıkta çalışmalı. Yetki `gunluk / entries_moderation / update` izniyle verilir.
- **Hata kodları:** `42501` yetki yok, `22023` gerekçe boş ya da görsel zaten bu durumda, `P0002` görsel yok.
- **Şu anki durum:** Fonksiyonlar yokken panel `PGRST202` hatası alır ve kullanıcıya "henüz açılmadı" der. Ekran bozulmaz.

## Bu PR'a bilerek girmeyenler

- **Demo profil fotoğrafları:** `public/demo-avatars/`, `DemoPhoto` ve `lib/demo-avatar.ts`. Yerel demoda kişilere adlarından tahmin edilen cinsiyete göre gerçek insan portreleri atanıyordu. Repo herkese açık ve panel gerçek katılımcılarla çalışıyor, o yüzden PR'da yalnız baş harfler var.
- **Tünel ayarı** (`next.config.ts`, cloudflared): yalnız yerel paylaşım içindi. `dev`'deki hâli kaldı.
- **Palet önizleme sayfası** (`/preview/palettes`): yalnız yerel tasarım denemesiydi.
- **`apps/web` dışındaki dosyalar** (ör. `docs/handoff/entry-image-removal.md`): bu PR yalnız `apps/web`'i kapsıyor. Görsel kaldırmanın veritabanı tarifi yukarıda özetlendi.
