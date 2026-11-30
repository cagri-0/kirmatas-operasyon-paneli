# KIRMATAŞ — React entegrasyon kılavuzu
Sözleşme: 0.1.0-draft. Backend henüz çalışmıyor. `openapi.yaml` tek teknik sözleşme kaynağıdır. `x-stage: MVP` ilk hedef, `LATER` sonraki geliştirme, `PENDING_RULE` onay bekleyen işlemdir. Taslak onaylanmadan kalıcı varsayımlar yapmayın.

## Kurulum
- React + TypeScript önerilir. `openapi.yaml` dosyasını Swagger Editor veya Postman'a import edin.
- Tip üretimi: `npx openapi-typescript ./openapi.yaml -o ./src/api/schema.ts` (paket kurulumu gerekir).
- `.env.local`: `VITE_API_BASE_URL=http://localhost:8080/api/v1`. Backend başka bilgisayardaysa ortak geliştirme sunucusu adresi kullanılmalı.
- Mock aşamasında `mock-data.json` içindeki operationId bazlı örnekleri kullanın. Örnekler bağımsız, otomatik üretilmiş şema örnekleridir; gerçek bir uçtan uca senaryo değildir.
- API katmanı tek yerde olsun: `src/api/`; ekranlar doğrudan URL yazmasın. Enum değerlerini Türkçe etiketlere map edin.

## Ekran → API (prefix /api/v1)
| Ekran | Endpoint |
|---|---|
| Login | POST /auth/login; GET /auth/me |
| Oturum | POST /auth/refresh; POST /auth/logout; PATCH /auth/change-password |
| Patron | GET /dashboard/admin |
| Kullanıcı yönetimi | GET/POST /users; GET/PATCH /users/{id}; activate/deactivate |
| Ofis | GET /dashboard/office |
| Müşteri yönetimi | GET/POST /customers; GET/PATCH /customers/{id} |
| Beton sınıfları | GET /concrete-types; patron için POST/PATCH |
| Sipariş listesi | GET /orders (filtreler, sayfalama) |
| Yeni sipariş | GET /customers; GET /concrete-types; GET /vehicles/available?type=MIXER veya PUMP; POST /orders |
| Sipariş detayları | GET /orders/{id}/summary; PATCH /orders/{id}; POST /orders/{id}/quantity-revisions; POST /orders/{id}/cancel |
| Mikser planlama | POST /orders/{orderId}/trips; PATCH /trips/{id}; POST /trips/{id}/reassign |
| Dolum | POST /trips/{id}/load |
| Pompa planlama | POST /orders/{id}/pump-assignments |
| Araçlar | GET/POST /vehicles; GET/PATCH /vehicles/{id}; driver-assignments |
| Şoförler | GET/POST /drivers; GET/PATCH /drivers/{id} |
| Arıza | GET /breakdowns; POST /vehicles/{id}/breakdowns; POST /breakdowns/{id}/approve-repair veya reject-repair |
| Şoför ana ekranı | GET /driver/me/dashboard; GET /driver/me/vehicle |
| Şoför mikser görevi | GET /driver/me/trips/current; POST /trips/{id}/at-plant, depart, arrive, deliver, return, complete |
| Şoför pompa görevi | GET /driver/me/pump-assignments; POST /pump-assignments/{id}/depart, arrive, start-service, finish-service, return, complete |
| Şoför arıza | POST /vehicles/{id}/breakdowns; POST /breakdowns/{id}/report-repair |
| Geçmiş | GET /driver/me/history; GET /trips/{id}/status-history |
| İleri aşama | /dispatch/live, /reports/*, /notifications, /audit-logs |

## Yeni sipariş akışı
1. Müşteri seç veya oluştur. Beton sınıfı, m³, hizmet tipi, teslim tarihi, iletişim ve not gir.
2. Haritadan nokta seç; latitude, longitude ve adres kaydet. Harita sağlayıcısı henüz seçilmedi.
3. Şoför seçme: plakadan araç seç. Backend şoförü bulur.
4. Şu an müsait araçlardan ilk seferleri `initialTrips` ile, gerekiyorsa pompayı `initialPump` ile POST /orders isteğine ekle. Bunlar opsiyonel; plan daha sonra eklenebilir. Birlikte gönderildiğinde tüm işlem atomiktir.
5. Bir mikseri aynı anda birden fazla aktif sefere atama. İkinci seferi araç dönüşünden sonra ekle.
6. 409 alınırsa listeyi yeniden çek, kullanıcıya nedenini göster. Başarıda order detayını aç.

## HTTP ve güvenlik
- Access token Authorization: Bearer <token>; refresh_token HttpOnly cookie (önerilen sözleşme). Refresh isteği credentials: include. Üretimde HTTPS; cookie, CORS ve CSRF ayarları backend ile ortak test edilmeli. Cross-site cookie politikası deployment seçimine bağlı.
- 401 için en fazla bir refresh denemesi, ardından login; 403 yetkisiz; 404 yok; 409 çakışma; 400 doğrulama; 429 hız sınırı.
- Değişiklik isteklerindeki version son GET'ten alınır. 409 CONCURRENT_UPDATE durumunda veriyi tekrar getir, otomatik üzerine yazma.
- OpenAPI'de zorunlu belirtilen POST işlemlerinde Idempotency-Key UUID gönder; aynı mantıksal işlemin tekrarında aynı key kullan. Yeni işlemde yeni key. Çift tıklamayı da engelle.
- 204 cevabında JSON parse etme. Listeler aksi belirtilmedikçe content/page/size/totalElements/totalPages döner; page 0 tabanlı, varsayılan size 20, üst sınır 100 önerisi.
- Tarih/saat UTC ISO 8601; tarih filtreleri YYYY-MM-DD, şirket yerel saat diliminde gün başlangıcı/dahil ve bitiş günü dahil. Şirket saat dilimi henüz seçilmedi. Miktarlar m³. Nullable alanları ve opsiyonel alanları destekle.
- Yetki sadece frontend route guard değildir; backend de kontrol eder. allowedActions ile butonları yönet, 409 ihtimalini yine ele al.
- allowedActions önerilen kodları: AT_PLANT, LOAD, DEPART, ARRIVE, DELIVER, RETURN, COMPLETE, CANCEL, REASSIGN, REPORT_BREAKDOWN, REPORT_REPAIR, APPROVE_REPAIR, REJECT_REPAIR, START_SERVICE, FINISH_SERVICE, UPDATE, REVISE_QUANTITY, CREATE_TRIP, ASSIGN_PUMP. Nihai action seti iş kuralları onayıyla dondurulacak.

## UI durumları
Her ekranda loading, empty, error ve retry; mobil şoför ekranlarında bağlantı kesilmesi ve tekrar gönderim durumlarını tasarla. GPS arka plan takibi React web'de garanti edilmez. Şu an ileri tarih rezervasyonu ve yüklenmiş betonun arıza/iptal sonrası yönetimi tamamlanmamıştır; ilgili ekranlarda otomatik tamamlanmış/müsait varsayımı yapma.
