import { expect, test, type Page } from '@playwright/test'

const screens = [
  ['Genel Bakış', '/', 'Operasyon Paneli'],
  ['Talepler', '/talepler', 'Sevkiyat Talepleri'],
  ['Yeni Talep', '/talepler/yeni', 'Yeni Talep Oluştur'],
  ['Müşteriler', '/musteriler', 'Müşteriler'],
  ['Araçlar', '/araclar', 'Araçlar'],
  ['Şoförler', '/soforler', 'Şoförler'],
  ['Sevkiyat Takibi', '/sevkiyat', 'Sevkiyat Takibi'],
  ['Arızalar', '/arizalar', 'Arızalar ve Onarımlar'],
] as const

for (const [name, path, heading] of screens) {
  test(`Ofis menüsü: ${name}`, async ({ page, baseURL }) => {
    await page.goto('/')
    const link = page.getByRole('navigation').getByRole('link', { name, exact: true })
    await link.click()
    await expect(page).toHaveURL(new URL(path, baseURL).href)
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  })
}

async function addMixer(page: Page, plate: string) {
  await page.goto('/araclar')
  await page.locator('input[name="plate"]').fill(plate)
  await page.getByLabel('Kapasite (m³)').fill('8')
  await page.getByRole('button', { name: 'Aracı Kaydet' }).click()
  await expect(page.getByRole('rowheader', { name: plate, exact: true })).toBeVisible()
}

test('Araç kaydı ve tip filtresi', async ({ page }) => {
  const plate = '42 PW 801'
  await addMixer(page, plate)
  await page.reload()
  const row = page.getByRole('rowheader', { name: plate, exact: true })
  await expect(row).toBeVisible()
  const typeFilter = page.getByRole('combobox').filter({
    has: page.getByRole('option', { name: 'Tüm tipler', includeHidden: true }),
  })
  await typeFilter.selectOption('PUMP')
  await expect(row).toHaveCount(0)
  await typeFilter.selectOption('MIXER')
  await expect(row).toBeVisible()
})

test('Arıza bildirimi ve ofisten kapatma', async ({ page }) => {
  const plate = '42 PW 802'
  const description = 'Playwright hidrolik kontrolü'
  await addMixer(page, plate)
  await page.goto('/arizalar')
  await page.locator('select[name="vehicle"]').selectOption({ label: plate })
  await page.locator('input[name="description"]').fill(description)
  await page.getByRole('button', { name: 'Arızayı Kaydet' }).click()
  const row = page.getByRole('row').filter({ hasText: description })
  await expect(row.getByRole('cell', { name: 'Açık', exact: true })).toBeVisible()
  await row.getByRole('button', { name: 'Onarıldı · Arızayı Kapat' }).click()
  await page.reload()
  await expect(row.getByRole('cell', { name: 'Kapatıldı', exact: true })).toBeVisible()
})

test('Müşteri ekleme ve düzenleme', async ({ page }) => {
  await page.goto('/musteriler')
  const form = page.locator('main form')
  const name = 'Playwright Müşteri'
  await form.locator('input[name="name"]').fill(name)
  await form.getByLabel('Telefon').fill('5551234567')
  await form.getByRole('button', { name: 'Müşteriyi Ekle' }).click()
  const row = page.getByRole('row').filter({ hasText: name })
  await expect(row).toContainText('5551234567')
  await row.getByRole('button', { name: 'Düzenle' }).click()
  await form.getByLabel('Telefon').fill('5559876543')
  await form.getByRole('button', { name: 'Değişiklikleri Kaydet' }).click()
  await page.reload()
  await expect(row).toContainText('5559876543')
})

test('Talep arama, detay ve boş sonuç', async ({ page }) => {
  await page.goto('/talepler')
  const search = page.getByPlaceholder('Talep no, müşteri, beton sınıfı veya plaka')
  await search.fill('playwright-bulunmayan-talep')
  await expect(page.getByText('Aramana uyan talep bulunamadı.')).toBeVisible()
  await search.fill('TR-2026-0412')
  await page.getByRole('link', { name: 'TR-2026-0412', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Talep Detayı' })).toBeVisible()
})

test('Talep önizleme, oluşturma ve gerekçeli iptal', async ({ page }) => {
  await page.route('https://photon.komoot.io/api/**', (route) =>
    route.fulfill({ json: { features: [] } }),
  )
  await page.goto('/talepler/yeni')
  const field = (name: string) => page.locator(`[name="${name}"]`)
  await field('customerId').selectOption({ index: 1 })
  await field('concreteTypeId').selectOption({ label: 'C25/30' })
  await field('requestedQuantity').fill('12')
  await field('deliveryDate').fill('2027-06-15')
  await field('deliveryTime').fill('09:30')
  await field('deliveryAddress').fill('Playwright teslimat adresi')
  await page.getByText('Konum Seç', { exact: true }).click()
  await field('latitude').fill('37.87')
  await field('longitude').fill('32.48')
  await page.getByRole('button', { name: 'Talebi Önizle' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText('Playwright teslimat adresi')).toBeVisible()
  await dialog.getByRole('button', { name: 'Talebi Oluştur' }).click()
  await expect(page.getByRole('heading', { name: 'Sevkiyat Talepleri' })).toBeVisible()
  await page.getByRole('link', { name: /^TR-\d{4}-[A-F0-9]{8}$/ }).click()
  await page.getByText('Talebi İptal Et', { exact: true }).click()
  const cancel = page.getByRole('button', { name: 'İptali Onayla' })
  await expect(cancel).toBeDisabled()
  await page.getByLabel('İptal nedeni').fill('Playwright iptal gerekçesi')
  await cancel.click()
  await page.reload()
  await expect(page.getByText('İptal nedeni: Playwright iptal gerekçesi')).toBeVisible()
})

test('Sevkiyat durum filtresi ve talep bağlantısı', async ({ page }) => {
  await page.goto('/sevkiyat')
  const filter = page.getByLabel('Görev Durumu')
  await expect(filter).toHaveValue('active')
  await filter.selectOption('AT_PLANT')
  await expect(page.getByRole('heading', { name: 'Sevkiyatlar (1)' })).toBeVisible()
  await filter.selectOption('CANCELLED')
  await expect(page.getByRole('heading', { name: 'Sevkiyatlar (0)' })).toBeVisible()
  await expect(page.getByText('Görev bulunamadı.')).toBeVisible()
  await filter.selectOption('AT_PLANT')
  await page.getByRole('link', { name: 'TR-2026-0414' }).click()
  await expect(page.getByRole('heading', { name: 'Talep Detayı' })).toBeVisible()
})

test('Bilinmeyen talep ve sayfa için geri dönüş', async ({ page }) => {
  await page.goto('/talepler/playwright-yok')
  await expect(page.getByRole('heading', { name: 'Talep bulunamadı' })).toBeVisible()
  await page.getByRole('link', { name: 'Taleplere Dön' }).click()
  await expect(page.getByRole('heading', { name: 'Sevkiyat Talepleri' })).toBeVisible()
  await page.goto('/playwright-yok')
  await expect(page.getByRole('heading', { name: 'Sayfa bulunamadı' })).toBeVisible()
  await page.getByRole('link', { name: /Genel Bakış’a dön/ }).click()
  await expect(page.getByRole('heading', { name: 'Operasyon Paneli' })).toBeVisible()
})
