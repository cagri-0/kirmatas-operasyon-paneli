import DeliveryLocationCard from './DeliveryLocationCard'
import VehicleAssignmentCard from './VehicleAssignmentCard'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import PumpAssignmentCard from './PumpAssignmentCard'
import type { Customer } from './customers'
import type { OrderPreview, OrderRow, vehicleStatusLabels } from './operations'
import type { Driver, Vehicle } from './vehicles'

export default function NewOrderPage({
  customers,
  onCreateOrder,
  vehicles,
  drivers,
  fleet,
}: {
  customers: readonly Customer[]
  vehicles: readonly Vehicle[]
  drivers: readonly Driver[]
  fleet: readonly { vehicle: Vehicle; status: keyof typeof vehicleStatusLabels }[]
  onCreateOrder: (order: OrderRow) => void
}) {
  const [requestedQuantity, setRequestedQuantity] = useState('')
  const [serviceType, setServiceType] = useState('MIXER_ONLY')
  const [contactName, setContactName] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [submitMessage, setSubmitMessage] = useState('')
  const [preview, setPreview] = useState<OrderPreview | null>(null)
  const previewDialog = useRef<HTMLDialogElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    const dialog = previewDialog.current
    if (preview && dialog && !dialog.open) dialog.showModal()
  }, [preview])

  function handleCreateOrder() {
    if (!preview) return

    try {
      onCreateOrder({
        number: `TR-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        customer: preview.customer,
        concrete: preview.concrete,
        quantity: preview.quantity,
        time: preview.time,
        status: 'CREATED',
        details: preview,
      })
    } catch (error) {
      setSubmitMessage(error instanceof Error ? error.message : 'Talep oluşturulamadı.')
      previewDialog.current?.close()
      return
    }

    previewDialog.current?.close()
    navigate('/talepler')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const form = event.currentTarget
    const data = new FormData(form)
    const field = (name: string) => String(data.get(name) ?? '').trim()

    function selectedLabel(name: string) {
      const select = form.querySelector<HTMLSelectElement>(`select[name="${name}"]`)
      return select?.selectedOptions[0]?.textContent?.trim() ?? ''
    }

    function selectedPlate(name: string) {
      const radio = form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)
      return radio?.dataset.plate ?? 'Daha sonra atanacak'
    }

    const address = field('deliveryAddress')

    if (!address) {
      setSubmitMessage('Teslimat adresini girin.')
      return
    }

    setSubmitMessage('')
    setPreview({
      customerId: Number(field('customerId')),
      concreteTypeId: Number(field('concreteTypeId')),
      customer: selectedLabel('customerId'),
      concrete: selectedLabel('concreteTypeId'),
      quantity: Number(field('requestedQuantity')),
      date: field('deliveryDate').split('-').reverse().join('.'),
      time: field('deliveryTime'),
      serviceType: serviceType === 'MIXER_AND_PUMP' ? 'MIXER_AND_PUMP' : 'MIXER_ONLY',
      service: selectedLabel('serviceType'),
      address,
      latitude: Number(field('latitude')),
      longitude: Number(field('longitude')),
      mixerId: Number(field('mixerVehicleId')) || null,
      pumpId: Number(field('pumpVehicleId')) || null,
      coordinates: `${field('latitude')} / ${field('longitude')}`,
      contactName: field('contactName'),
      phone: field('contactPhone'),
      mixer: selectedPlate('mixerVehicleId'),
      plannedQuantity: field('plannedQuantity'),
      pump: selectedPlate('pumpVehicleId'),
      notes: field('notes'),
    })
  }

  return (
    <>
      <h1>Yeni Talep Oluştur</h1>
      <p>Beton sevkiyatı için müşteri ve sipariş bilgilerini girin.</p>

      <form className="order-form" onSubmit={handleSubmit} onChange={() => setSubmitMessage('')}>
        <div className="order-form-grid order-form-grid--details">
          <DeliveryLocationCard />
          <section className="order-form-card" aria-labelledby="customer-title">
            <h2 id="customer-title">Müşteri Bilgileri</h2>

            <label className="order-field">
              Müşteri
              <select
                name="customerId"
                defaultValue=""
                onChange={(event) => {
                  const customerId = Number(event.currentTarget.value)
                  const selectedCustomer = customers.find((customer) => customer.id === customerId)
                  setContactPhone(selectedCustomer?.phone ?? '')
                  setContactName(selectedCustomer?.contactName ?? '')
                }}
                required
              >
                <option value="" disabled>
                  Müşteri seç
                </option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="order-field">
              Yetkili Kişi
              <input
                name="contactName"
                type="text"
                value={contactName}
                onChange={(event) => setContactName(event.currentTarget.value)}
              />
            </label>

            <label className="order-field">
              Telefon
              <input
                name="contactPhone"
                type="tel"
                value={contactPhone}
                onChange={(event) => setContactPhone(event.currentTarget.value)}
              />
            </label>
          </section>

          <section className="order-form-card" aria-labelledby="order-title">
            <h2 id="order-title">Sipariş Bilgileri</h2>

            <div className="order-form-grid">
              <label className="order-field">
                Beton Sınıfı
                <select name="concreteTypeId" defaultValue="" required>
                  <option value="" disabled>
                    Beton sınıfı seç
                  </option>
                  <option value="1">C25/30</option>
                  <option value="2">C30/37</option>
                  <option value="3">C35/45</option>
                </select>
              </label>

              <label className="order-field">
                Miktar (m³)
                <input
                  name="requestedQuantity"
                  type="number"
                  step="any"
                  value={requestedQuantity}
                  onChange={(event) => {
                    const input = event.currentTarget
                    setRequestedQuantity(input.value)
                    input.setCustomValidity(
                      input.valueAsNumber <= 0 ? 'Sipariş miktarı sıfırdan büyük olmalı.' : '',
                    )
                  }}
                  required
                />
              </label>

              <label className="order-field">
                Teslim Tarihi
                <input name="deliveryDate" type="date" required />
              </label>

              <label className="order-field">
                Teslim Saati
                <input name="deliveryTime" type="time" required />
              </label>
            </div>

            <label className="order-field">
              Hizmet Tipi
              <select
                name="serviceType"
                value={serviceType}
                onChange={(event) => setServiceType(event.target.value)}
                required
              >
                <option value="MIXER_ONLY">Mikser</option>
                <option value="MIXER_AND_PUMP">Mikser ve Pompa</option>
              </select>
            </label>

            <label className="order-field">
              Açıklama
              <textarea name="notes" rows={3} />
            </label>
          </section>
        </div>
        <VehicleAssignmentCard
          requestedQuantity={Number(requestedQuantity)}
          fleet={fleet}
          drivers={drivers}
        />

        {serviceType === 'MIXER_AND_PUMP' && (
          <PumpAssignmentCard vehicles={vehicles} drivers={drivers} />
        )}

        <div className="order-form-actions">
          <p role="status">{submitMessage}</p>

          <button className="order-submit" type="submit">
            Talebi Önizle
          </button>
        </div>
      </form>
      <dialog
        ref={previewDialog}
        className="order-preview"
        aria-labelledby="order-preview-title"
        onClose={() => setPreview(null)}
      >
        {preview && (
          <>
            <h2 id="order-preview-title">Talep Önizlemesi</h2>
            <p>Talebi oluşturmadan önce bilgileri kontrol edin.</p>

            <dl className="order-preview-details">
              <dt>Müşteri</dt>
              <dd>{preview.customer}</dd>

              <dt>Beton sınıfı</dt>
              <dd>{preview.concrete}</dd>

              <dt>Sipariş miktarı</dt>
              <dd>{preview.quantity.toLocaleString('tr-TR')} m³</dd>

              <dt>Teslim zamanı</dt>
              <dd>
                {preview.date} · {preview.time}
              </dd>

              <dt>Teslimat adresi</dt>
              <dd>{preview.address}</dd>

              <dt>Enlem / Boylam</dt>
              <dd>{preview.coordinates}</dd>

              <dt>Yetkili kişi</dt>
              <dd>{preview.contactName || 'Belirtilmedi'}</dd>

              <dt>Telefon</dt>
              <dd>{preview.phone || 'Belirtilmedi'}</dd>

              <dt>Hizmet tipi</dt>
              <dd>{preview.service}</dd>

              <dt>Mikser</dt>
              <dd>{preview.mixer}</dd>

              {preview.plannedQuantity && (
                <>
                  <dt>İlk sefer miktarı</dt>
                  <dd>{Number(preview.plannedQuantity).toLocaleString('tr-TR')} m³</dd>
                </>
              )}

              {serviceType === 'MIXER_AND_PUMP' && (
                <>
                  <dt>Pompa</dt>
                  <dd>{preview.pump}</dd>
                </>
              )}

              {preview.notes && (
                <>
                  <dt>Açıklama</dt>
                  <dd>{preview.notes}</dd>
                </>
              )}
            </dl>

            <div className="order-preview-actions">
              <button type="button" onClick={() => previewDialog.current?.close()}>
                Düzenlemeye Dön
              </button>

              <button className="order-submit" type="button" onClick={handleCreateOrder}>
                Talebi Oluştur
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  )
}
