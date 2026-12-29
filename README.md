# Job Finder

Kullanıcının profilini bir kez kurduğu, sonra ona uyan ilanları bulup başvuruları hazırlayan uygulama.

Şu an hazır olan bölüm: giriş, ilk kurulum (CV, bağlantılar, kontrol, tercihler, ülke soruları, özet) ve profil.
İlan toplama, puanlama ve başvuru henüz yok.

## Yerelde çalıştırma

Gerekenler: Node.js 22+, pnpm 10, Docker.

```bash
pnpm install
pnpm db:start                # yerel Supabase; adres ve anahtarları yazar
cp .env.example .env.local   # PUBLISHABLE_KEY değerini doldur
pnpm dev
```

Giriş e-postaları yerelde gerçekten gönderilmez, http://127.0.0.1:54324 adresinde görünür.

`ANTHROPIC_API_KEY` isteğe bağlıdır. Boşsa CV'den yalnızca iletişim bilgileri okunur, gerisi elle girilir.

## Kontroller

`pnpm verify` tip kontrolü, lint ve bütün testleri çalıştırır; yerel Supabase açık olmalıdır.
Tarayıcı testleri için bir kez `pnpm exec playwright install chromium` gerekir.

| Komut | Ne yapar |
| --- | --- |
| `pnpm test` | İş kuralları ve dönüştürücüler |
| `pnpm test:db` | Veritabanı işlemleri ve kullanıcılar arası erişim |
| `pnpm test:e2e` | Kurulumun tamamı, telefon boyutunda gerçek tarayıcıda |
| `pnpm db:reset` | Yerel veritabanını silip migration'ları baştan uygular |
| `pnpm db:types` | Şema değişince TypeScript tiplerini yeniler |

## Buluta kurarken

- Supabase'de Auth > URL Configuration altına `APP_URL/auth/callback` adresini ekle.
- Supabase'in kendi e-posta servisi çok düşük kotalıdır; başka kullanıcılara açmadan önce SMTP tanımla.
- `.env.example` içindeki değişkenleri Vercel'e ekle.
