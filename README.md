# 📓 Divizyon Günlüğü

> **Divizyon x Zerotoone Yazılım Geliştirme Programı** kapsamında oluşturulmuştur.

Katılımcının Divizyon gününü, anılarını, önerilerini ve destek taleplerini **tek yerde** topladığı kişisel günlük. Günü 30 saniyede kaydedersin; önerin ve destek talebin bir mesajda kaybolmaz.

Programa katılanlar gün içinde yaptıkları işi, deneyimlerini ve kazanımlarını telefondan kaydeder, öneri ya da destek talebi açar. Program ekibi ve mentorlar bu kayıtları web panelden arar, katılımı izler ve talepleri sonuçlandırır.

Divizyon Yazılım Disiplini Gelişim Programı 2026–2027 · Squad 01

| | |
|---|---|
| **Olgunluk** | Hedef: S4 Demo ürün (temel akış uçtan uca çalışıyor). Şu an: kurulum aşaması, 1. iterasyon |
| **Demo ortamı** | https://gunluk.divizyon.dev · web panel, Vercel'de. Henüz `main`'i göstermiyor; ayrıntı [`docs/altyapi.md`](docs/altyapi.md) |
| **Mobil test build'i** | Android: [EAS build listesi](https://expo.dev/accounts/divizyon-yazilim-gelisim-programi/projects/gunluk/builds) · ayrıntı [`docs/altyapi.md`](docs/altyapi.md). iOS henüz yok |
| **Lisans** | MIT |

## Teknolojiler

- **Mobil:** React Native (TypeScript). Geliştirme araçları: Expo, EAS
- **Web panel:** Next.js (TypeScript), Vercel'de yayınlanır
- **Veri, giriş, dosya:** Supabase (PostgreSQL + RLS, Auth, Storage, Edge Functions)
- **Ayrı backend yok:** Mobil ve web doğrudan Supabase'e bağlanır, yetkiyi veritabanındaki RLS korur. 

Kararların gerekçeleri `docs/adr/` altındaki ADR'lerde.

## Çalıştırma

Gerekenler: Git, nvm (macOS / Linux: [nvm](https://github.com/nvm-sh/nvm), Windows: [nvm-windows](https://github.com/coreybutler/nvm-windows)), telefonda **Expo Go** uygulaması. Docker gerekmez.

1. Repoyu klonla:
   ```bash
   git clone https://github.com/Divizyon/gunluk.git
   cd gunluk
   ```
   Varsayılan dal `dev`'dir; klonlayınca doğrudan onda olursun.
2. Node sürümünü ayarla. Sürüm `.nvmrc` dosyasında yazılı (Node 26 LTS).

   **macOS / Linux:**
   ```bash
   nvm install
   nvm use
   node -v   # v26 ile başlamalı
   ```

   **Windows** (Komut İstemi):
   1. Bilgisayarda önceden kurulu bir Node varsa önce onu **Programlar ve Özellikler**'den kaldır; yoksa nvm-windows ile PATH'te çakışır.
   2. nvm-windows'u kur, sonra terminali kapatıp yeniden aç:
      ```bat
      winget install CoreyButler.NVMforWindows
      nvm --version
      ```
   3. Node 26'yı kur ve kullan. nvm-windows `.nvmrc` dosyasını okumaz, sürümü elle ver:
      ```bat
      nvm install 26
      nvm use 26
      node -v   # v26 ile başlamalı
      ```

   Windows'ta hata alırsan aşağıdaki [Takılırsan](#takılırsan) bölümüne bak.
3. Ortam değişkenleri: örnek dosyaları `.env.local` olarak kopyala.

   macOS / Linux ve Windows PowerShell:
   ```bash
   cp apps/web/.env.example apps/web/.env.local
   cp apps/mobile/.env.example apps/mobile/.env.local
   ```
   Windows cmd (Komut İstemi) `/` yerine `\` ister:
   ```bat
   copy apps\web\.env.example apps\web\.env.local
   copy apps\mobile\.env.example apps\mobile\.env.local
   ```
   Değerler (Supabase adresi ve publishable key) #günlük-sprinti kanalında paylaşıldı; bulamazsan TL'den iste. Secret key paylaşılmaz. Hangi değişkenin ne olduğu: [`docs/ortam-degiskenleri.md`](docs/ortam-degiskenleri.md).
4. Bağımlılıkları kur:
   ```bash
   npm ci
   ```



5. Veritabanı: Yerel veritabanı kurulmaz. Herkes ortak Supabase projesine (`divizyon-yazilim-gelisim`) bağlanır, örnek (sentetik) veri orada hazırdır. Şema ve örnek veri `divizyon-veri` reposunda yönetilir. Şema değişince tipleri yeniden üretmek için `npm run gen:types` komutu **Supabase gelince** eklenecek (T35); şimdilik bu komut yok.
6. Web paneli başlat:
   ```bash
   npm run dev -w apps/web
   ```
   Tarayıcıda `http://localhost:3000` adresini aç.
7. Mobil uygulamayı başlat:
   ```bash
   npm run start -w apps/mobile
   ```
   Terminalde çıkan QR kodu telefondaki Expo Go ile okut.
   Telefon ve bilgisayar aynı Wi-Fi ağında olmalı. Expo Go, projenin Expo SDK sürümünü desteklemelidir (sürüm `apps/mobile/package.json` içindeki `expo` paketinde yazar); Expo Go projeyi açmayıp sürüm uyumsuzluğu hatası verirse uygulamayı mağazadan güncelle.

Telefon bilgisayara bağlanamazsa (okul ya da kurum ağlarında sık olur) tünel moduyla başlat: `npm run start -w apps/mobile -- --tunnel`. Tünel modu Expo hesabı ister: giriş yapmadan çalıştırınca "You're not logged in to your Expo account" hatası verir. Bu yüzden önce expo.dev'de ücretsiz hesap açıp `npx expo login` ile giriş yap.

### Takılırsan

- **Windows'ta `nvm use` "exit status 1" ya da "Access is denied" veriyor:** Komut İstemi'ni **Yönetici olarak çalıştır** ve komutu orada tekrarla.
- **Windows'ta `C:\Users\<kullanıcı-adın>\AppData\Local\nvm could not be found` hatası:** Kullanıcı adında Türkçe karakter (Ş, ü, ç…) varsa çıkar. nvm-windows'u kaldırıp yeniden kur ve kurulumda nvm klasörü olarak `C:\nvm`, Node.js klasörü olarak `C:\nvm4w\nodejs` seç; Türkçe karakter ve boşluk içermeyen bir yol olsun.
- **macOS / Linux'ta `nvm: command not found`:** nvm kurulu değil ya da terminal onu yüklemiyor. [nvm kurulum adımlarını](https://github.com/nvm-sh/nvm#installing-and-updating) uygula, terminali kapatıp yeniden aç ve `nvm --version` ile kontrol et.

Bir adımda takılırsan çözümü bu dosyaya PR ile ekle. README'nin amacı, projeyi ilk kez gören birinin ek yardım almadan kurabilmesi.

## Temel akış

1. Katılımcı telefondan giriş yapar. Günlük, 360° Değerlendirme ve Marketplace aynı hesabı kullanır.
2. Günlük kaydını bırakır: günün işi, deneyim, kazanım ve en fazla 3 görsel.
3. Gerekirse öneri ya da destek talebi açar.
4. Program ekibi web panelden kayıtları ekip, kişi ve güne göre arar, talebi yanıtlayıp sonuçlandırır.
5. 5 gün yanıtsız kalan talep kendiliğinden kapanır.

Rol kuralları: Kişisel kaydı sahibi, ilgili mentor ve program ekibi görür. Direktörlük yalnızca toplu sonuçları görür.

## Pipeline ve ortamlar

```
feature/CU-<clickup-id>-kisa-aciklama → PR → dev (squash) → release PR → main (merge commit) → demo
```

- **Dallar:** Varsayılan dal `dev`'dir; PR'lar otomatik olarak `dev`'e açılır. `dev` test ortamını, `main` demo ortamını besler. `dev`'de biriken değişiklikler release PR'ı ile `main`'e alınır.
- **Dal adı:** Yalnızca `feature/CU-<clickup-id>-kisa-aciklama` biçimine izin verilir, başka adla dal açılamaz. Örnek: `feature/CU-z8r3fe7ztc-readme`
- **Birleştirme:** `dev`'e yalnızca squash, `main`'e yalnızca merge commit ile birleştirilir. `main` ve `dev`'e doğrudan push kapalıdır; kural admin'ler dahil herkes için geçerlidir.
- **Onay:** Her PR'da en az 1 onay şarttır. Çözülmemiş yorum varsa PR birleşmez. Onaydan sonra yeni commit gelirse onay düşer, yeniden onay gerekir.
- **CI (GitHub Actions):** Her PR'da `install → lint → typecheck → build → test` sırayla çalışır. CI kırmızıysa PR birleştirilmez.
- **PR önizlemesi:** Kapalı (6 Aralık). Vercel'in günlük yayın sınırı ürünler arasında ortak olduğu için yalnızca `dev` ve `main` yayınlanır ([`vercel.json`](vercel.json); 9 Aralık'ta repo köküne taşındı, `apps/web` içindeyken Vercel okumuyordu).
- **Güvenlik:** Secret scanning ve push protection açıktır. Koda anahtar ya da şifre konursa GitHub push'u reddeder.
- **Mobil:** Test build'ini EAS'te Tech Lead'ler tetikler.

| Ortam | Ne için? | Nasıl güncellenir? |
|---|---|---|
| Yerel | Geliştirme | `npm ci`, ortak Supabase projesine publishable key ile bağlanılır |
| Test (`dev` dalı) | Ekibin birleştirilen işi birlikte denediği ortam | PR `dev`'e birleşince otomatik |
| Demo (`main` dalı) | Program ekibine ve review'lara gösterilen sürüm | Release PR'ı `main`'e birleşince otomatik |
| Ortak Supabase projesi | Tek veritabanı: yerel, test ve demo buna bağlanır; yalnızca sentetik veri | `divizyon-veri`'de birleştirme sonrası migration otomatik |

Adresler ve ayrıntılar: [`docs/altyapi.md`](docs/altyapi.md).

## Bilinen hatalar ve teknik borç

Liste QA tarafından tutulur. Her madde ilgili ClickUp task kimliğiyle yazılır.

- Henüz kayıtlı hata yok.

Biçim: `- açıklama (CU-xxx)`

## Ekip ve roller

| Rol | Kişiler |
|---|---|
| Tech Lead | Ahmet Ünsal, Ahmet Demirci |
| Product Owner | Şükran Akkaya (Epic 1), Edanur Koç (Epic 2), Aziz Eren Sekmen (Epic 3) |
| DevOps | Kerem Şahin |
| QA | Şule Gönüllü |
| Developer | Zeynep Işık, Osman Şamil Erdem, Nursima Erkoç, Batuhan Ünlüler, Müslüme Bakım, Emine Tunç, Gözde Zeliha Gürbüz, Sueda Kurnaz |

## Repo düzeni

```
apps/mobile      mobil uygulama (React Native, Expo)
apps/web         yönetim paneli (Next.js)
packages/        ortak tipler ve ayarlar
docs/adr/        mimari kararlar (ADR)
docs/tasarim/    arayüz tasarım kuralları (revize ve güncel)
.github/         CI, PR ve issue şablonları
```

Veritabanı şeması, RLS politikaları ve migration'lar bu repoda değil, `divizyon-veri` reposunda.

## Katkı

- Her iş bir ClickUp task'ıdır. Dal adı: `feature/CU-<clickup-id>-kisa-aciklama`, `dev`'den açılır.
- Bir task, bir PR. PR `dev`'e açılır; CI yeşil olmadan ve en az 1 onay almadan birleşmez.
- Repo herkese açık: `.env`, anahtar ya da şifre commit etme. Push protection bunları zaten reddeder.
- Ayrıntılar: [CONTRIBUTING.md](CONTRIBUTING.md)

## Lisans

[MIT](LICENSE)