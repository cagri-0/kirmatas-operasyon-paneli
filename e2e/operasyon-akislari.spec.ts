import { expect, test, type Page } from '@playwright/test'
import { initialOfficeData, type OfficeData } from '../src/operations'

const detail = '/talepler/TR-2026-0412'
const photon = 'https://photon.komoot.io/api/**'

async function seed(page: Page, prepare: (data: OfficeData) => void) {
  const data = initialOfficeData()
  prepare(data)
  await page.addInitScript((officeData) => {
    const key = 'kirmatas-office-v1'
    if (location.protocol.startsWith('http') && localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify(officeData))
    }
  }, data)
}

const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('rowheader', { name, exact: true }) })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const job = (page: Page, plate: string) =>
  page.locator('details').filter({ has: page.locator('summary').filter({ hasText: plate }) })

test('Talep arama ve detay geçişlerinde React key uyarısı çıkmaz', { tag: '@temel' }, async ({ page }) => {
  const warnings: string[] = []
  page.on('console', (message) => {
    if (/same key|unique ["']?key|duplicate key|keys should be unique/i.test(message.text())) {
      warnings.push(message.text())
    }
  })
  await page.goto('/talepler')
  const search = page.getByPlaceholder('Talep no, müşteri, beton sınıfı veya plaka')
  for (const number of ['TR-2026-0412', 'TR-2026-0413', 'TR-2026-0414', 'TR-2026-0412']) {
    await search.fill('test-sonuçsuz')
    await expect(page.getByText('Aramana uyan talep bulunamadı.')).toBeVisible()
    await search.fill(number)
    await page.getByRole('link', { name: number, exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Talep Detayı' })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/talepler/${number}$`))
    await expect(page.locator('.detail-status')).toContainText(number)
    await page.getByRole('link', { name: /Taleplere Dön/ }).click()
    await expect(search).toBeVisible()
  }
  expect(warnings).toEqual([])
})

test('Şoför düzenleme, iki ekrandan atama ve silme', { tag: '@temel' }, async ({ page }) => {
  const plate = '42 PW 901'
  const driver = 'Deneme Şoförü'
  const revised = 'Güncel Deneme Şoförü'
  await seed(page, (data) => {
    data.drivers.push({ id: 901, name: driver, phone: '', active: true })
    data.vehicles.push({ id: 901, plateNumber: plate, type: 'MIXER', capacity: 8, active: true, driverId: null })
  })
  await page.goto('/soforler')
  await row(page, driver).getByRole('button', { name: 'Düzenle' }).click()
  await page.getByLabel('Ad Soyad').fill(revised)
  await page.getByLabel('Telefon').fill('5554443322')
  await page.getByLabel('Araç Plakası').selectOption({ label: plate })
  await button(page, 'Şoförü Kaydet').click()
  await expect(row(page, revised)).toContainText(plate)
  await expect(row(page, revised)).toContainText('5554443322')
  await page.goto('/araclar')
  await expect(row(page, plate)).toContainText(revised)
  await row(page, plate).getByRole('button', { name: 'Düzenle' }).click()
  await page.locator('select[name="driver"]').selectOption({ label: 'Ahmet Demir · 42 KRM 01 aracından aktar' })
  await button(page, 'Aracı Kaydet').click()
  await expect(row(page, plate)).toContainText('Ahmet Demir')
  await page.goto('/soforler')
  await expect(row(page, 'Ahmet Demir')).toContainText(plate)
  await expect(row(page, revised)).not.toContainText(plate)
  page.once('dialog', (dialog) => dialog.accept())
  await row(page, 'Ahmet Demir').getByRole('button', { name: 'Sil', exact: true }).click()
  await expect(row(page, 'Ahmet Demir')).toHaveCount(0)
  await page.goto('/araclar')
  await expect(row(page, plate)).toContainText('Şoför Atanmamış')
})

test('Aktif görevdeki şoför silinemez', async ({ page }) => {
  await page.goto('/soforler')
  page.once('dialog', (dialog) => dialog.accept())
  await row(page, 'İsmail Yılmaz').getByRole('button', { name: 'Sil', exact: true }).click()
  await expect(page.getByText('Aktif görevi olan şoför silinemez.')).toBeVisible()
  await page.reload()
  await expect(row(page, 'İsmail Yılmaz')).toContainText('42 DEF 456')
})

test('Mikser kapasitesini aşan sefer kaydedilmez', async ({ page }) => {
  await page.goto(detail)
  await page.getByLabel('Müsait Mikser').selectOption('101')
  const quantity = page.locator('form').filter({ hasText: 'Mikser Seferi Planla' }).locator('input[name="quantity"]')
  await quantity.fill('9')
  await button(page, 'Sefer Oluştur').click()
  expect(await quantity.evaluate((input: HTMLInputElement) => input.validity.rangeOverflow)).toBe(true)
  await expect(page.getByText('Görev bulunamadı.')).toBeVisible()
})

test('Planlanmamış bakiye aşılınca gerekçe ve onayla hem toplam hem sefer artar', async ({ page }) => {
  await seed(page, (data) => {
    data.orders[0].quantity = 5
    data.orders[0].details!.quantity = 5
  })
  await page.goto(detail)
  await page.getByLabel('Müsait Mikser').selectOption('101')
  await page.locator('form').filter({ hasText: 'Mikser Seferi Planla' }).locator('input[name="quantity"]').fill('7')
  const reason = page.getByLabel('Miktar Artış Nedeni')
  const approval = page.getByRole('checkbox', { name: /Talep toplamını 7 m³/ })
  await expect(reason).toHaveAttribute('required', '')
  await expect(approval).toHaveAttribute('required', '')
  await approval.check()
  await button(page, 'Sefer Oluştur').click()
  await expect(page.getByText('Görev bulunamadı.')).toBeVisible()
  await reason.fill('Saha ek miktar istedi')
  await approval.uncheck()
  await button(page, 'Sefer Oluştur').click()
  await expect(page.getByText('Görev bulunamadı.')).toBeVisible()
  await approval.check()
  await button(page, 'Sefer Oluştur').click()
  await page.reload()
  const total = page.getByLabel('Miktar özeti').locator('div').filter({ hasText: /^Sipariş/ })
  await expect(total).toHaveText('Sipariş7 m³')
  await expect(page.getByRole('row').filter({ hasText: '42 KRM 01' }).getByRole('cell', { name: '7 m³', exact: true })).toBeVisible()
  await expect(page.getByText(/Saha ek miktar istedi/)).toBeVisible()
})

test('Atanan mikserin planı güncellenir ve görev iptal edilir', async ({ page }) => {
  await page.goto(detail)
  await page.getByLabel('Müsait Mikser').selectOption('101')
  await button(page, 'Sefer Oluştur').click()
  const operation = job(page, '42 KRM 01')
  await operation.locator('summary').click()
  await operation.locator('input[name="quantity"]').fill('6')
  await operation.getByRole('button', { name: 'Planı Güncelle' }).click()
  const trip = page.getByRole('row').filter({ hasText: '42 KRM 01' })
  await expect(trip).toContainText('6 m³')
  await operation.getByLabel('İptal Nedeni').fill('Saha planı değişti')
  await operation.getByRole('button', { name: 'Görevi İptal Et' }).click()
  await expect(trip).toContainText('İptal Edildi')
})

test('Tesisteki mikserin dolumu kaydedilir', async ({ page }) => {
  await page.goto('/talepler/TR-2026-0414')
  const operation = job(page, '42 DEF 456')
  await operation.locator('summary').click()
  await operation.getByLabel('Yüklenen Miktar (m³)').fill('8')
  await operation.getByRole('button', { name: 'Dolumu Kaydet' }).click()
  await page.reload()
  const trip = page.getByRole('row').filter({ hasText: '42 DEF 456' })
  await expect(trip).toContainText('Yüklendi')
  await expect(trip.getByRole('cell', { name: '8 m³', exact: true })).toBeVisible()
})

for (const type of ['MIXER', 'PUMP'] as const) {
  test(`${type === 'MIXER' ? 'Mikser' : 'Pompa'} atama ve gerekçeli araç değişimi`, async ({ page }) => {
    const mixer = type === 'MIXER'
    const original = mixer ? '42 KRM 01' : '42 KRM 05'
    const replacement = mixer ? '42 PW 910' : '42 PW 911'
    const replacementId = mixer ? 910 : 911
    await seed(page, (data) => {
      data.orders[0].details!.serviceType = 'MIXER_AND_PUMP'
      data.drivers.push({ id: replacementId, name: 'Yedek Sürücü', active: true, phone: '' })
      const vehicle = data.vehicles.find((item) => item.plateNumber === original)!
      data.vehicles.push({ ...vehicle, id: replacementId, plateNumber: replacement, driverId: replacementId })
    })
    await page.goto(detail)
    await page.getByLabel(mixer ? 'Müsait Mikser' : 'Müsait Pompa').selectOption(mixer ? '101' : '201')
    await button(page, mixer ? 'Sefer Oluştur' : 'Pompayı Ata').click()
    const current = job(page, original)
    await expect(current.locator('summary')).toContainText('Atandı')
    await current.locator('summary').click()
    await current.getByLabel('Yeni Araç').selectOption({ label: replacement })
    await current.getByLabel('Değişiklik Nedeni').fill('Yedek araç planlandı')
    await current.getByRole('button', { name: 'Aracı Değiştir' }).click()
    const updated = job(page, replacement)
    await expect(updated.locator('summary')).toContainText('Atandı')
    await expect(current.locator('summary')).toContainText('İptal Edildi')
    await expect(page.getByText(/Araç değişikliği nedeni: Yedek araç planlandı/)).toBeVisible()
    if (!mixer) {
      await updated.locator('summary').click()
      await updated.getByLabel('İptal Nedeni').fill('Pompa ihtiyacı kalktı')
      await updated.getByRole('button', { name: 'Görevi İptal Et' }).click()
      await expect(updated.locator('summary')).toContainText('İptal Edildi')
    }
  })
}

test('Onay bekleyen onarım kapatılır ve araç müsait olur', async ({ page }) => {
  await page.goto('/arizalar')
  await button(page, 'Onarımı Onayla').click()
  await expect(row(page, '42 KRM 06')).toContainText('Kapatıldı')
  await expect(row(page, '42 KRM 06')).toContainText('Onarım onaylandı')
  await page.goto('/araclar')
  await expect(row(page, '42 KRM 06')).toContainText('Müsait')
})

test('Onarım gerekçesiz reddedilemez, gerekçeli ret aracı blokeli bırakır', async ({ page }) => {
  await page.goto('/arizalar')
  await button(page, 'Reddet').click()
  await expect(page.getByText('Onarımı reddetmek için neden girin.')).toBeVisible()
  await expect(row(page, '42 KRM 06')).toContainText('Onay Bekliyor')
  await page.getByLabel('Ret Nedeni').fill('Sızıntı devam ediyor')
  await button(page, 'Reddet').click()
  await expect(row(page, '42 KRM 06')).toContainText('Reddedildi: Sızıntı devam ediyor')
  await page.goto('/araclar')
  await expect(row(page, '42 KRM 06')).toContainText('Arızalı')
})

test('Arıza giderildikten sonra sefer önceki durumuna döner', { tag: '@temel' }, async ({ page }) => {
  await page.goto('/arizalar')
  await page.locator('select[name="vehicle"]').selectOption('103')
  await page.getByLabel('Arıza Açıklaması').fill('Deneme arızası')
  await button(page, 'Arızayı Kaydet').click()
  const order = '/talepler/TR-2026-0414'
  await page.goto(order)
  const operation = job(page, '42 DEF 456')
  await expect(operation.locator('summary')).toContainText('Kesintiye Uğradı')
  await operation.locator('summary').click()
  await expect(button(page, 'Göreve Devam Et')).toHaveCount(0)
  await page.goto('/arizalar')
  await row(page, '42 DEF 456').getByRole('button', { name: 'Onarıldı · Arızayı Kapat' }).click()
  await page.goto(order)
  await operation.locator('summary').click()
  await button(page, 'Göreve Devam Et').click()
  await expect(operation.locator('summary')).toContainText('Tesiste')
  await expect(operation.getByRole('button', { name: 'Dolumu Kaydet' })).toBeVisible()
})

async function openNewOrder(page: Page) {
  await page.route('https://tile.openstreetmap.org/**', (route) => route.abort())
  await page.goto('/talepler/yeni')
  await page.locator('[name="customerId"]').selectOption({ index: 1 })
  await page.locator('[name="concreteTypeId"]').selectOption('1')
  await page.locator('[name="requestedQuantity"]').fill('6')
  await page.locator('[name="deliveryDate"]').fill('2027-06-15')
  await page.locator('[name="deliveryTime"]').fill('09:30')
}

async function saveLocation(page: Page, address: string, latitude: number, longitude: number) {
  await button(page, 'Talebi Önizle').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(address, { exact: true })).toBeVisible()
  await dialog.getByRole('button', { name: 'Talebi Oluştur' }).click()
  await page.getByRole('link', { name: /^TR-\d{4}-[A-F0-9]{8}$/ }).click()
  await page.reload()
  const details = page.locator('main dl').first()
  await expect(details.getByText(address, { exact: true })).toBeVisible()
  const coordinates = details.locator('dt:has-text("Enlem / Boylam") + dd')
  await expect(coordinates).toBeVisible()
  expect((await coordinates.innerText()).split('/').map(Number)).toEqual([latitude, longitude])
}

test('Haritadan seçilen koordinatlar talebe kaydedilir', { tag: '@temel' }, async ({ page }) => {
  await page.route(photon, (route) => route.fulfill({ json: { features: [] } }))
  await openNewOrder(page)
  const address = 'Haritadan seçilen deneme adresi'
  await page.getByLabel('Teslimat Adresi').fill(address)
  await page.getByText('Konum Seç', { exact: true }).click()
  await expect(page.getByLabel('Enlem')).toHaveValue('')
  await expect(page.getByLabel('Boylam')).toHaveValue('')
  await page.locator('.leaflet-container').click({ position: { x: 150, y: 110 } })
  await expect(page.getByLabel('Enlem')).toHaveValue(/^37\.\d{1,6}$/)
  await expect(page.getByLabel('Boylam')).toHaveValue(/^32\.\d{1,6}$/)
  await saveLocation(
    page,
    address,
    Number(await page.getByLabel('Enlem').inputValue()),
    Number(await page.getByLabel('Boylam').inputValue()),
  )
})

test('Adres önerisi adresi ve koordinatları doldurur', async ({ page }) => {
  await page.route(photon, (route) => route.fulfill({ json: {
    features: [{ geometry: { coordinates: [32.48, 37.87] }, properties: { street: 'Deneme Sokak', city: 'Konya' } }],
  } }))
  await openNewOrder(page)
  await page.getByLabel('Teslimat Adresi').fill('Deneme Sokak')
  await button(page, 'Deneme Sokak, Konya').click()
  await expect(page.getByLabel('Teslimat Adresi')).toHaveValue('Deneme Sokak, Konya')
  await expect(page.getByLabel('Enlem')).toHaveValue(/^37\.870*$/)
  await expect(page.getByLabel('Boylam')).toHaveValue(/^32\.480*$/)
  await saveLocation(page, 'Deneme Sokak, Konya', 37.87, 32.48)
})

for (const response of [
  { name: 'Sonuç bulunmadığında', status: 200, message: /Adres bulunamadı/ },
  { name: 'Adres servisi hata verdiğinde', status: 503, message: /Adres aramasına ulaşılamadı/ },
]) {
  test(`${response.name} adres ve koordinatlar elle kaydedilir`, async ({ page }) => {
    await page.route(photon, (route) => route.fulfill({ status: response.status, json: { features: [] } }))
    await openNewOrder(page)
    const address = 'Elle girilen deneme adresi'
    await page.getByLabel('Teslimat Adresi').fill(address)
    await expect(page.getByRole('status').filter({ hasText: response.message })).toBeVisible()
    await page.getByText('Konum Seç', { exact: true }).click()
    await page.getByLabel('Enlem').fill('37.87')
    await page.getByLabel('Boylam').fill('32.48')
    await saveLocation(page, address, 37.87, 32.48)
  })
}

test('Talep sayfalaması, arama ve yenileme sonrası kayıt', { tag: '@temel' }, async ({ page }) => {
  await seed(page, (data) => {
    for (let index = 1; index <= 5; index++) {
      data.orders.push({ ...data.orders[0], number: `PW-SAYFA-${index}` })
    }
  })
  await page.goto('/talepler')
  await expect(page.getByRole('status')).toHaveText('8 talep · Sayfa 1 / 2')
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(5)
  await button(page, 'Sonraki').click()
  await expect(page.getByRole('status')).toHaveText('8 talep · Sayfa 2 / 2')
  await expect(page.getByRole('table').locator('tbody tr')).toHaveCount(3)
  await expect(button(page, 'Sonraki')).toBeDisabled()
  await button(page, 'Önceki').click()
  await expect(page.getByRole('status')).toHaveText('8 talep · Sayfa 1 / 2')
  await page.reload()
  await page.getByPlaceholder('Talep no, müşteri, beton sınıfı veya plaka').fill('PW-SAYFA-5')
  await page.getByRole('link', { name: 'PW-SAYFA-5' }).click()
  await expect(page.getByRole('heading', { name: 'Talep Detayı' })).toBeVisible()
})

test('Canlı Photon adres önerisi', { tag: '@canli' }, async ({ page }) => {
  const diagnostics: string[] = []
  page.on('requestfailed', (request) => {
    if (request.url().includes('photon.komoot.io')) diagnostics.push(request.failure()?.errorText ?? 'İstek başarısız')
  })
  page.on('response', (response) => {
    if (response.url().includes('photon.komoot.io')) diagnostics.push(`HTTP ${response.status()}`)
  })
  await page.goto('/talepler/yeni')
  await page.getByLabel('Teslimat Adresi').fill('Konya Selçuklu')
  try {
    await expect(page.getByRole('list', { name: 'Adres önerileri' })).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('list', { name: 'Adres önerileri' }).getByRole('button').first()).toBeVisible()
  } finally {
    console.log('Photon tarayıcı isteği', diagnostics, await page.locator('.address-search-status').textContent())
  }
})
