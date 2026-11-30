# KIRMATAŞ — Frontend iş kuralları (taslak)
## Önceden kesinleşen ve erişilebilen kararlar
- Ofis siparişi iptal edebilir; neden zorunlu. Fiziksel teslimat geçmişi korunur.
- Araç arızasını ofis veya ilgili şoför bildirebilir. Arızalı araç yeni göreve kapalıdır.
- Şoför onarımı bildirir; ofis onayı olmadan araç yeniden atanamaz. Önceki sefer geçmişi korunur.
- Sipariş açarken şoför yerine araç plakası seçilir; konum harita ekranından seçilir. Patron, ofis ve şoför ayrı paneller.
## Teknik tasarım önerileri (onaylanacak)
- Order 1:N Trip. PumpAssignment ayrı görev. Araçtaki güncel şoför atama sırasında kaydedilir; geçmiş değişmez.
- ADMIN / OFFICE / DRIVER. ADMIN operasyon yetkilerine sahip varsayılmıştır (özellikle onarım onayı için firma teyidi gerekir). DRIVER yalnızca kendi görevleri.
- Order: CREATED → PLANNED → IN_PROGRESS → PARTIALLY_DELIVERED → COMPLETED; durumlar operasyon ve miktarlardan hesaplanır, kısmi teslimat zorunlu ara adım değildir. CANCELLED iptal durumudur. Tamamlanmış sipariş iptalinin muhasebe/operasyon etkisi henüz belirlenmedi.
- Trip: ASSIGNED → AT_PLANT → LOADED → ON_THE_WAY → AT_SITE → DELIVERED → RETURNING → COMPLETED. INTERRUPTED / CANCELLED istisna durumları. LOADED ofis tarafından, normal hareketler şoför tarafından.
- Pump: ASSIGNED → ON_THE_WAY → AT_SITE → PUMPING → SERVICE_FINISHED → RETURNING → COMPLETED. INTERRUPTED / CANCELLED istisnaları.
- Vehicle: AVAILABLE, RESERVED, BUSY, BROKEN, REPAIR_PENDING_APPROVAL, INACTIVE. Fiziksel görev bitmeden AVAILABLE olmaz. Onarım onayı aktif görev varsa aracı otomatik müsait yapmaz. Birden çok açık arıza varsa tümü kapanmadan müsait olmaz. Aktivasyon endpoint'i arıza onayını atlayamaz.
- Bir araç/şoför aynı anda yalnızca bir aktif görevde olabilir (mikser ve pompa dahil). Backend transaction ve DB kilitleriyle garanti etmeli. İleri tarihli rezervasyon MVP dışında.
- plannedQuantity > 0, yükleme > 0; teslimat 0 veya daha fazla, yüklenen miktarı aşmaz. Plan araç kapasitesini aşamaz. İlk tasarımda yükleme planı aşamaz. Teslim edilen miktar ve açık, henüz teslim edilmemiş sefer planları toplamı sipariş miktarını aşamaz. Tamamlanan geçmiş seferleri yeniden planlı bakiye hesabına katma.
- remainingQuantity = max(0, requestedQuantity - deliveredQuantity). unallocatedQuantity = max(0, remainingQuantity - açık ve henüz teslim edilmemiş plan miktarı). Kesintiye uğramış yüklü seferin miktarı çözüm kaydedilene kadar rezerv tutulur.
- Sipariş iptaliyle henüz başlamamış görevler iptal edilir; aktif/yüklü görevlerin fiziksel kapanışı ayrıca yapılır. Araç serbest bırakılmaz. İş kuralları kesinleşmeden bu istisna ekranlarını sadece taslak yapın.
- Aynı Idempotency-Key + aynı kullanıcı/işlem/içerik tekrarında önceki cevap döner; farklı içerikte 409. Yetki her istekte kontrol edilir.
- Fiziksel silme yok; geçmiş kayıtlar ve durum geçişleri korunur.
## Açık kararlar / blokajlar
1. Dolumu kimin girdiği, gerçek miktarın nasıl düzeltildiği; dolum ofis varsayımıdır.
2. İptal/arıza sonrasında araç ve yüklü beton: iade, zayi, kurtarma, yeniden sevkiyat; `resolve-interruption` yalnızca taslak. Pompa kesinti çözümü henüz şemalandırılmadı.
3. Eksik/fazla teslimat, miktar revizyonu ve sipariş kapatma koşulları. Aktif iş veya pompa varken kapanış kararı.
4. Gelecek tarihli araç rezervasyonu, aynı araca kuyruklu iş atama, tesis sayısı.
5. Sadece pompa hizmeti, teslimat imzası/irsaliye, aktif görevde şoför değişimi.
6. Muhasebe, fatura, ödeme, fiyatlandırma kapsam dışı varsayıldı.
7. Canlı konum gizlilik/retention kuralları, harita sağlayıcısı, saat dilimi, rapor ölçütleri.
8. Şoför hesabı oluşturma: User ve Driver bağlantısı taslakta ayrı. Yönetim yetkileri ve onboarding akışı onaylanmalı.
9. Önceki 001–010 iş kurallarının tam metni doğrulanmadı; bu belge kesin şartname değildir.
