# DevOps Runbook

Bu belge bir şey ters gittiğinde ne yapılacağını anlatır: bir değişiklik nasıl yayına çıkar, hatalı yayın nasıl geri alınır, sızan bir anahtar nasıl değiştirilir. Ortamlar ve adresler [`altyapi.md`](altyapi.md) dosyasında, dal ve PR kuralları [`gelistirme-standartlari.md`](gelistirme-standartlari.md) dosyasında.

Sorumlu: DevOps (Kerem Şahin). Bu belgedeki adımları Vercel, Supabase ve GitHub'da yetkisi olan kişi uygular: DevOps ya da Tech Lead.

## 1. Deploy: değişiklik nasıl yayına çıkar

Deploy için elle bir şey yapılmaz; **birleştirme deploy'u başlatır.**

| Ne olunca | Ne olur | Nerede görülür |
|---|---|---|
| PR açılınca ya da PR'a push gelince | Vercel yayın yapmaz: PR önizlemesi 6 Aralık'ta kapatıldı (günlük 100 yayın sınırı, [`vercel.json`](../vercel.json), repo kökünde; Vercel yalnız `dev` ve `main`'den yayın alır) | — |
| PR `dev`'e birleşince | Test ortamı güncellenir | Test adresi ([`altyapi.md`](altyapi.md)) |
| Release PR'ı (`dev` → `main`) birleşince | Demo güncellenir (Vercel'de "Production") | Demo adresi ([`altyapi.md`](altyapi.md)) |
| Mobil | Birleştirme yayın yapmaz; Tech Lead EAS'te build alır (aşağıda) | [EAS build listesi](https://expo.dev/accounts/divizyon-yazilim-gelisim-programi/projects/gunluk/builds) |

**Deploy'un bittiğini nasıl anlarım?** `dev` ya da `main`'e birleşen commit'in yanında GitHub'da **Vercel** kontrolü yeşil olur ("Deployment has completed"). Kırmızıysa **Details**'e tıkla; Vercel'deki build kaydı açılır.

**Deploy kırmızı, CI yeşil:** CI ile Vercel aynı build'i yapar, fark genelde ortam değişkenidir. Vercel'de ilgili ortamda ([`ortam-degiskenleri.md`](ortam-degiskenleri.md)) değişkenin tanımlı olduğuna bak.

### Mobil build (EAS)

Web'in aksine mobilde birleştirme kendiliğinden yayın yapmaz. Telefona kurulan sürüm, Expo'nun bulutunda (EAS) elle build alınarak çıkar. Profiller ve hesap bilgisi [`altyapi.md`](altyapi.md)'de.

| Profil | Ne için | Hangi daldan | EAS ortam değişkenleri |
|---|---|---|---|
| `dev` | Ekibin ve QA'nın denemesi | `dev` | `preview` |
| `demo` | PO ve program ekibine gösterim | `main` (release'ten sonra) | `production` |

1. Build'i Expo'da yetkisi olan kişi alır (Tech Lead).
2. İlgili dalın güncel halinde, `apps/mobile` klasöründen:
   ```bash
   npx eas-cli build -p android --profile dev
   ```
   Demo için `--profile demo`. İlk kullanımda `npx eas-cli login` ile program hesabına girilir.
3. Build Expo'nun bulutunda çalışır; ilerlemesi [EAS build listesi](https://expo.dev/accounts/divizyon-yazilim-gelisim-programi/projects/gunluk/builds)'nde görünür. Bitince build sayfasında kurulum linki ve QR kodu çıkar.
4. Linki PO ve QA ile paylaş. Android telefonda APK kurulurken "bilinmeyen kaynaklardan yükleme" izni istenebilir.

**Supabase adresi ve anahtar** build'e `.env.local`'den değil, EAS'taki ortam değişkenlerinden girer. Değer değişirse (ör. publishable key yenilenirse) yeni bir build alınmalıdır; eski build eski değerle kalır.

**Demo giriş butonu (geçici, #61):** `EXPO_PUBLIC_DEMO_LOGIN`, `EXPO_PUBLIC_DEMO_EMAIL` ve `EXPO_PUBLIC_DEMO_PASSWORD` yalnız EAS'taki `preview` ortamına girilir, `production`'a **girilmez**. Böylece buton yalnız `dev` profilindeki build'de görünür; `demo` build'inde hiç çıkmaz.

**Geri alma:** Eski build'ler listede durur. Hatalı build'den önceki build'in linkini paylaş. Android daha yeni bir sürümün üstüne eskisini kurmaya izin vermeyebilir; o zaman önce telefondaki uygulamayı kaldır, sonra eski build'i kur.

**iOS:** Apple Developer hesabı olmadığı için iOS build'i yok.

## 2. Geri alma: hatalı yayın

Demoda (ya da testte) bir şey bozulduysa iki adım vardır: **önce yayını hızla eski haline döndür, sonra hatayı kodda kalıcı olarak geri al.** Yalnızca birincisini yapmak yetmez; hatalı kod hâlâ dalda durur ve bir sonraki release'te geri gelir.

### Adım 1 · Hızlı yol: Vercel'de Instant Rollback (dakikalar içinde)

1. Vercel'de **gunluk** projesini aç. Proje sayfasındaki **Production Deployment** kutusunda **Instant Rollback** düğmesine bas. (Aynı işlem **Deployments** sekmesinde bir yayının sağındaki **⋮** menüsünden de yapılır.)
2. Dönülecek yayını seç, **Continue** → **Confirm Rollback**.
3. Demo adresini aç ve eski sürümün geldiğini kontrol et.

Dikkat:
- Yalnızca daha önce **Production**'a (demo) çıkmış bir yayına dönülebilir; test ve PR önizlemeleri bunun için kullanılamaz. Testte gerek de yoktur: düzeltme `dev`'e birleşince test kendiliğinden güncellenir.
- Ücretsiz (Hobby) planda yalnızca **bir önceki** Production yayınına dönülebilir.
- Rollback'ten sonra Vercel, `main`'e gelen yeni yayınları demo adresine **otomatik bağlamaz**. Düzeltme `main`'e gelince proje sayfasındaki **Production Deployment** kutusunda **Manage**'e bas, yeni yayını seç ve **Confirm** de. Bu, otomatik bağlamayı da yeniden açar. Yapılmazsa demo eski sürümde kalır.

### Adım 2 · Kalıcı yol: `git revert` ile PR

Hatalı değişikliği geri alan **yeni bir commit** açılır; geçmiş silinmez, force push gerekmez.

```bash
git switch dev
git pull
git switch -c feature/CU-<id>-geri-al-<konu>
git revert <hatali-commit-sha>
git push -u origin feature/CU-<id>-geri-al-<konu>
```

1. `<hatali-commit-sha>`: `dev`'in geçmişinde hatalı PR'ın squash commit'i. GitHub'da PR sayfasının sonunda "merged commit …" olarak yazar.
2. PR'ı `dev`'e aç; başlık `CU-<id> · <konu> geri alındı`. Açıklamaya neyin neden geri alındığını yaz.
3. Onay ve yeşil CI'dan sonra birleşir; test ortamı düzelir.
4. Demoyu da düzeltmek için `dev` → `main` release PR'ı açılır. Rollback yaptıysan birleşince yeni yayını **Manage** ile demoya bağla (yukarıdaki not).

### Veritabanı

Şema ve migration'lar `divizyon-veri` reposunda ([ADR-0012](adr/0012-semalar-divizyon-veride.md)). Bir migration geri alınacaksa:
- Eski migration silinmez, değiştirilmez. Geri alma **yeni bir migration** ile yapılır, `divizyon-veri`'de PR olarak.
- Supabase panelinden elle tablo ya da veri değişikliği yapılmaz.
- Veritabanı tek ve ortak: yerel, test ve demo aynı Supabase projesine (`divizyon-yazilim-gelisim`) bağlı ([`altyapi.md`](altyapi.md)). Ayrı bir `demo` veritabanı yok; bu yüzden migration uygulamak dahil her değişiklik herkesi etkiler ve program ekibinin onayıyla yapılır.

## 3. Secret döndürme: anahtar sızınca

Bir gizli değer GitHub'a, Slack'e, ekran görüntüsüne ya da herhangi bir yere düştüyse **sızmış sayılır**. Dosyayı ya da mesajı silmek yetmez; anahtar değiştirilir.

Gizli olan değerler [`ortam-degiskenleri.md`](ortam-degiskenleri.md) tablosunda "Gizli mi: Evet" yazanlardır: `SUPABASE_SECRET_KEY` ve SMTP şifresi. Publishable key gizli değildir; Supabase de herkese açık olmasını güvenli sayar, çünkü yalnızca RLS'in izin verdiği veriye ulaşır. Sızması döndürme gerektirmez.

**Sıra önemli:** eski anahtar, yenisi her yerde çalışmadan iptal edilmez; yoksa uygulama kapanır.

1. **Haber ver.** Tech Lead'e ve DevOps'a hemen yaz: ne sızdı, nereye, ne zaman. Supabase projesi Divizyon'un diğer ürünleriyle ortak olduğu için Supabase anahtarı sızdıysa projede yönetici (Owner ya da Admin) yetkisi olan kişiye de haber ver.
2. **Yeni anahtarı üret.** Supabase → `divizyon-yazilim-gelisim` projesi → **Settings → API Keys** → yeni bir secret key oluştur. Bu adım Supabase'de yönetici yetkisi isteyebilir; yetkin yoksa (Developer rolü) yönetici yetkisi olan kişiden yapmasını iste. Yeni anahtar eskisinin yanına eklenir; eskisi bu adımda çalışmaya devam eder. SMTP şifresi sızdıysa SMTP sağlayıcısında yeni şifre üret.
3. **Yeni anahtarı yerine koy.** `SUPABASE_SECRET_KEY` için Vercel → **gunluk** → **Settings → Environment Variables** → Preview ve Production'daki değeri güncelle (ikisi de aynı projeye bağlı olduğu için değer aynıdır). SMTP şifresi için Supabase → **Authentication → SMTP**.
4. **Yeniden deploy et.** Vercel değişkeni yalnızca yeni yayınlarda okur: **Deployments**'ta Preview ve Production'ın son yayınının sağındaki **⋮** menüsünden **Redeploy**.
5. **Çalıştığını kontrol et.** Uygulama açılıyor, giriş çalışıyor.
6. **Eski anahtarı iptal et.** Supabase → **Settings → API Keys**'te eski secret key'i sil (2. adımdaki gibi yönetici yetkisi isteyebilir). Silme geri alınamaz; o yüzden 5. adım bitmeden yapılmaz.
7. **Kayıt düş.** Ne sızdı, ne zaman fark edildi, ne yapıldı. ClickUp'ta kısa bir kayıt aç.

> Henüz denenmedi: `SUPABASE_SECRET_KEY` henüz Vercel'e eklenmedi, çünkü onu kullanan sunucu kodu yok (T16). Eklenince ekran adları bir kez doğrulanacak. Proje ortak olduğu için deneme amacıyla anahtar silinmez.

Push protection, GitHub'a anahtar içeren push'u çoğunlukla **daha push sırasında** reddeder ([`gelistirme-standartlari.md`](gelistirme-standartlari.md), Sorun giderme). Ama her anahtar türünü tanımaz; reddetmemesi anahtarın güvende olduğu anlamına gelmez.

## 4. Güvenlik uyarıları

| Ne | Nerede | Ne yapılır |
|---|---|---|
| Dependabot güncelleme PR'ı | PR listesi, hedefi `dev` | Normal PR gibi: CI yeşilse Tech Lead inceler ve birleştirir |
| Dependabot güvenlik uyarısı | Repo → **Security → Dependabot** | Dependabot düzeltme PR'ı açtıysa önce o birleştirilir. Açamadıysa nedenine bakılır (aşağıdaki örnek) |
| Secret scanning uyarısı | Repo → **Security → Secret scanning** | Bölüm 3'teki adımlar uygulanır, sonra uyarı kapatılır |

**Açık uyarılar: `minimatch` (üç uyarı: 2 orta, 1 düşük).** Üçü de aynı pakette ve aynı sebepten. Açık sürüm bizim değil, Expo'nun kullandığı bir paketin içinde (`expo` → `@expo/fingerprint` → `minimatch` 10.x). Düzeltmeler 11. sürümde, ama Expo eski sürümü sabitlediği için Dependabot güncelleyemiyor. Paket yalnızca build sırasında çalışıyor, kullanıcıdan gelen veriyi işlemiyor; risk düşük. Expo güncellendiğinde uyarılar kendiliğinden kapanır. Aynı paketten yeni bir uyarı gelirse karar aynıdır; başka bir paketten gelirse ayrıca bakılır.

## 5. GitHub tarafında kurulu olanlar

- `dev` ve `main` korumalı: doğrudan push, force push ve dal silme kapalı ([`gelistirme-standartlari.md`](gelistirme-standartlari.md)).
- Secret scanning ve push protection açık.
- Dependabot güvenlik güncellemeleri açık; haftalık güncelleme ayarı [`.github/dependabot.yml`](../.github/dependabot.yml) dosyasında.
- GitHub Actions'ın varsayılan yetkisi **yalnızca okuma**; Actions PR onaylayamaz.
