# Kırmataş Operasyon Sorumlusu Paneli

React, TypeScript, Vite, React Router ve Leaflet ile hazırlanmış ofis arayüzü.

## Windows'ta çalıştırma

Node.js 22.22.0 veya üzeri ile proje klasöründe PowerShell açın. 

```powershell
npm.cmd ci
npm.cmd run dev
```

Terminalde **Local** yanında görünen adresi açın. Üretim derlemesi için `npm.cmd run build`, kod kontrolü için `npm.cmd run lint` kullanın.

## Deneme akışı

1. **Yeni Talep** ekranında müşteri ve beton sınıfı seçin. Miktar ve teslim zamanını girin. Adres önerilerinden konum seçin veya adresi elle yazıp haritada işaretleyin. Araçlar sadece müsait, aktif ve bağlı şoförü uygun olan kayıtlardan seçilir. Önizlemeyi onaylayın.
2. **Talepler** ekranında kaydı açın. Bilgileri düzenleyin, miktarı gerekçeyle güncelleyin, seçilen mikserin kapasitesine kadar sefer planlayın veya başlamamış görevde araç değiştirin. Sefer miktarı planlanmamış bakiyeyi aşarsa talep toplamını gerekçeyle onaylayarak artırın. İptalde gerekçe zorunludur. Başlamamış görevler iptal edilir. Fiziksel olarak başlamış görevler ve teslimat geçmişi korunur.
3. Dolum örneği için **TR-2026-0414** kaydını açın. **42 DEF 456 · Tesiste** bölümünde planlanan miktarı aşmadan dolum kaydedin.
4. **Müşteriler**, **Araçlar** ve **Şoförler** ekranlarında kayıtları yönetin. Şoför ve araç eşleşmesini iki ekrandan da değiştirebilirsiniz. Aktif görevdeki atamalar kilitlidir. Şoförü silince bağlı araç boşa çıkar.
5. **Arızalar** ekranından arıza bildirin. Örnek **42 KRM 06** onarımını onaylayabilir veya gerekçeyle reddedebilirsiniz. Ofis tarafından bildirilen arızayı **Onarıldı · Arızayı Kapat** ile kapatın. Açık arızalı araç atamaya kapatılır. Onarım onayı araçtaki aktif görevi kapatmaz.

## Deneme verisi ve entegrasyon

- Kayıtlar bu tarayıcının yerel depolamasında saklanır. Aynı adreste yenileme sonrası korunur. Deneme akışını tek sekmede çalıştırın. İlk verilere dönmek için tarayıcıda bu siteye ait yerel verileri temizleyin.
- Harita zemini OpenStreetMap ağ bağlantısı gerektirir. Teslimat koordinatları elle de girilebilir. Deneme panelinde gün ve geçmiş etiketleri için İstanbul saat dilimi kullanılır.
- Adres önerileri için Photon kullanılır ve Türkiye sonuçlarında Konya çevresine öncelik verilir. İsteğe bağlı olarak `VITE_ADDRESS_SEARCH_URL` ile Photon uyumlu adres arama uç noktası tanımlanabilir.
- Bu sürümde iş verileri için API bağlantısı ve gerçek oturum açma yoktur. `docs/openapi.yaml`, `docs/BUSINESS_RULES.md`, `docs/FRONTEND_GUIDE.md` ve `docs/mock-data.json` entegrasyon referanslarıdır. Tarayıcıdaki deneme kayıtları bağımsız, tutarlı bir senaryo oluşturmak için hazırlanmıştır.
- Ofis tarafında sefer ve pompa görevleri ortak kayıt modelinde tutulur. Şoför paneli eklendiğinde durum geçişleri ve onarım bildirimleri o panelden veya backend üzerinden gelmelidir. Sevkiyat takibi mevcut görev kayıtlarını gösterir.
- Canlı GPS, bildirimler, ileri tarihli araç rezervasyonu ve kesintiden sonra yüklü betonun fiziksel kapanışı için API ve iş kuralları gerekir.
