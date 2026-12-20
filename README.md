# Kariyer Panosu

Şirketleri, iş başvurularını ve takip tarihlerini yöneten Türkçe bir kişisel pano. Vercel dağıtımı kayıtları Neon Postgres üzerinden sunar. Pano, kişisel erişim anahtarıyla açılır. Veritabanı ayarlanmadan yerelde çalıştırıldığında örnek pano açılır ve kayıtlar tarayıcıda saklanır.

## Yerelde çalıştırma

```sh
npm ci
npm run dev
```

Tarayıcıda http://127.0.0.1:3000 adresini aç. Posta ayarlarını yerelde denemek için aşağıdaki değişkenleri bir `.env` dosyasına ekleyip `node --env-file=.env dev.mjs` çalıştırabilirsin.

## Vercel

Projeyi Vercel'e içe aktar. `vercel.json`, statik panoyu `public` dizininden ve posta API'sini Node.js Function olarak sunar. Neon entegrasyonunun `DATABASE_URL` değişkenini sağlaması gerekir. Veritabanında `db/schema.sql` dosyasını uygula ve `career_private.board` tablosuna bir başlangıç kaydı ekle. Boş bir pano için `INSERT INTO career_private.board DEFAULT VALUES ON CONFLICT DO NOTHING;` kullanabilirsin. Vercel’de en az 32 karakterlik rastgele bir `PANEL_ACCESS_KEY` tanımla. Pano, iCloud posta ayarları olmadan da açılır.

## iCloud Mail

ChatGPT'deki iCloud bağlantısı Vercel uygulamasına aktarılmaz. Apple hesabından bu uygulama için bir [uygulamaya özel parola](https://support.apple.com/102654) oluştur. Değişkenleri Vercel projesinin Environment Variables ayarına girip yeni bir dağıtım yap.

| Değişken | Değer |
| --- | --- |
| `ICLOUD_USER` | iCloud Mail kullanıcı adı. Önce e-posta adresinin @ işaretinden önceki bölümünü kullan. |
| `ICLOUD_APP_PASSWORD` | Apple'da oluşturduğun uygulamaya özel parola. |
| `PANEL_ACCESS_KEY` | En az 32 karakterlik rastgele erişim anahtarı. Örneğin `openssl rand -hex 32` ile oluştur. |

Uygulamada **iCloud Mail** sayfasını aç. Yerel örnek panoda posta araması için ayrıca `PANEL_ACCESS_KEY` değerini gir. Arama, gelen kutusundaki son 180 günün konularına bakar ve en fazla 25 eşleşme gösterir. Bir iletiyi seçip şirket ve pozisyon bilgisini onaylayınca pano kaydı oluşturulur. Uygulama yalnızca ileti başlık bilgilerini okur ve gelen kutusunu salt okunur modda açar.

[iCloud IMAP ayarları](https://support.apple.com/102525) · [Vercel proje yapılandırması](https://vercel.com/docs/project-configuration/vercel-json)
