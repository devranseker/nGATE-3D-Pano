# nGATE 3D Pano Simülatörü · NETKON

[NETKON Endüstriyel Çözümler](https://netkon.com.tr/) için geliştirilen 3D elektrik panosu eğitim ve test simülatörü.

Tarayıcıda çalışan 3D elektrik panosu simülatörü. Malzemeyi DIN rayına, kapağa ya da saha panosuna yerleştir, vidadan vidaya kablo çek, enerji ver ve devrenin çalışmasını izle. Kısa devre, aşırı akım, faz kopması, kaçak akım ve yanlış bobin gerilimi gerçek kurallarla oluşur; multimetre ve pens ampermetre ile ölçüm yapılır.

Tek dosyalık bir uygulamadır (`index.html`). Kurulum ya da derleme gerekmez. three.js internetten (jsDelivr) yüklendiği için çalıştırırken internet bağlantısı olmalıdır.

## VS Code'da çalıştırma

1. Depoyu klonla ve VS Code'da aç:
   ```bash
   git clone https://github.com/devranseker/nGATE-3D-Pano.git
   code nGATE-3D-Pano
   ```
2. İki yoldan birini seç:
   - **Live Server (önerilen):** VS Code önerilen eklentiyi (Live Server) kurmayı teklif eder. Kurduktan sonra `index.html` dosyasına sağ tıkla ve **Open with Live Server** seç. Dosyayı kaydettikçe sayfa kendiliğinden yenilenir.
   - **Terminal:** VS Code terminalinde (Node.js kurulu olmalı)
     ```bash
     npm start
     ```
     yaz ve tarayıcıda `http://localhost:5173` adresini aç.

`index.html` dosyasına çift tıklayarak açmak her tarayıcıda çalışmayabilir (ES modülleri `file://` altında kısıtlanabilir). Bu yüzden yukarıdaki yöntemlerden birini kullan.

## Kısayollar

V seç · W kablo · M multimetre · A pens · D kapak · E enerji · Del sil · Esc vazgeç · Ctrl+Z geri al

## Not

nGATE 3D bir eğitim simülatörüdür. Gerçek elektrik tesisatında çalışmak yetkili ve eğitimli kişilerin işidir; her zaman yönetmeliklere ve iş güvenliği kurallarına uy.
