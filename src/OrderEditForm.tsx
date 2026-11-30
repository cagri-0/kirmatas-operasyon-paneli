import DeliveryLocationCard from './DeliveryLocationCard'

export type OrderEdits = {
  date: string
  time: string
  contactName: string
  phone: string
  notes: string
  address: string
  latitude: number
  longitude: number
  coordinates: string
}

export default function OrderEditForm({
  details,
  onSave,
}: {
  details: OrderEdits
  onSave: (edits: OrderEdits) => void
}) {
  return (
    <details className="order-form-card vehicle-assignment">
      <summary>Talebi Düzenle</summary>

      <form
        className="order-form"
        onSubmit={(event) => {
          event.preventDefault()

          const form = event.currentTarget
          const data = new FormData(form)
          const field = (name: string) => String(data.get(name) ?? '').trim()

          onSave({
            date: field('date').split('-').reverse().join('.'),
            time: field('time'),
            contactName: field('contactName'),
            phone: field('phone'),
            notes: field('notes'),
            address: field('deliveryAddress'),
            latitude: Number(field('latitude')),
            longitude: Number(field('longitude')),
            coordinates: `${field('latitude')} / ${field('longitude')}`,
          })

          form.closest('details')?.removeAttribute('open')
        }}
      >
        <div className="order-form-grid">
          <label className="order-field">
            Teslim Tarihi
            <input
              name="date"
              type="date"
              defaultValue={details.date.split('.').reverse().join('-')}
              required
            />
          </label>

          <label className="order-field">
            Teslim Saati
            <input name="time" type="time" defaultValue={details.time} required />
          </label>

          <label className="order-field">
            Yetkili Kişi
            <input name="contactName" defaultValue={details.contactName} />
          </label>

          <label className="order-field">
            Telefon
            <input name="phone" type="tel" defaultValue={details.phone} />
          </label>
        </div>

        <label className="order-field">
          Açıklama
          <textarea name="notes" rows={3} defaultValue={details.notes} />
        </label>

        <DeliveryLocationCard initial={details} />

        <div className="order-form-actions">
          <button className="order-submit" type="submit">
            Değişiklikleri Kaydet
          </button>
        </div>
      </form>
    </details>
  )
}
