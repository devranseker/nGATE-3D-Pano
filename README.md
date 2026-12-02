# nGATE 3D Pano Simülatörü · NETKON

[NETKON Endüstriyel Çözümler](https://netkon.com.tr/) için geliştirilen 3D elektrik panosu eğitim ve test simülatörü. Malzemeyi DIN rayına, kapağa ya da saha panosuna yerleştir, vidadan vidaya kablo çek, enerji ver ve devrenin çalışmasını izle. Kısa devre, aşırı akım, faz kopması, kaçak akım ve yanlış bobin gerilimi gerçek kurallarla oluşur; multimetre ve pens ampermetre ile ölçüm yapılır.

Altyapı: **Next.js 16 (App Router) + React 19 + TypeScript + three.js**. Evvâ Dekorasyon projesiyle aynı yapı, Vercel'e doğrudan yüklenebilir.

## VS Code'da çalıştırma

Gerekenler: [Node.js](https://nodejs.org/) 20.9 veya üstü.

```bash
git clone https://github.com/devranseker/nGATE-3D-Pano.git
cd nGATE-3D-Pano
code .
```

VS Code'un terminalinde (Ctrl+`):

```bash
npm install      # ilk seferde bir kez
npm run dev      # geliştirme sunucusu
```

Tarayıcıda **http://localhost:3000** adresini aç. Dosyaları kaydettikçe sayfa kendiliğinden yenilenir.

Diğer komutlar:

| Komut | Ne yapar |
| --- | --- |
| `npm run build` | Yayın için derler (TypeScript kontrolü dahil) |
| `npm start` | Derlenmiş sürümü çalıştırır |
| `npm run lint` | ESLint kontrolü |
| `npm run typecheck` | Yalnız TypeScript kontrolü |

## Klasör yapısı

```
app/
  layout.tsx          Sayfa başlığı, yazı tipleri, NETKON simgesi
  page.tsx            Ana sayfa
  globals.css         Tüm arayüz stilleri (NETKON kırmızı/mavi)
components/
  SimulatorClient.tsx 3D kısmı yalnız tarayıcıda yükler (ssr: false)
  Simulator.tsx       Arayüz iskeleti: üst menü, kütüphane, 3D alan, özellikler
lib/ngate/
  constants.ts        Ray, kanal, kapak ve saha ölçüleri, kablo renk/kesitleri
  context.ts          Açık proje
  potentials.ts       Faz/nötr/toprak potansiyelleri ve gerilim hesabı
  catalog.ts          Malzeme kataloğu: otomat, kontaktör, termik, motor, sürücü…
  netlist.ts          Bağlantılardan elektriksel ağ çıkarma
  examples.ts         Hazır örnek panolar
  scene/cabinet.ts    Pano gövdesi, raylar, kanallar, kapak, saha panosu
  scene/parts.ts      Malzemelerin 3D modelleri
  scene/util.ts       Malzeme, yazı ve parlama yardımcıları
  app.ts              Simülasyon döngüsü, kablolama, ölçü aletleri, menüler
legacy/index.html     Eski tek dosyalık sürüm (Live Server ile açılabilir)
```

## Kısayollar

V seç · W kablo · M multimetre · A pens · D kapak · E enerji · Del sil · Esc vazgeç · Ctrl+Z geri al

## Not

nGATE 3D bir eğitim simülatörüdür. Gerçek elektrik tesisatında çalışmak yetkili ve eğitimli kişilerin işidir; her zaman yönetmeliklere ve iş güvenliği kurallarına uy.
