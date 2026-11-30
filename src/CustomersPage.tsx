import { useState } from 'react'
import type { Customer, CustomerFields } from './customers'
import { field } from './operations'

export default function CustomersPage({
  customers,
  onAddCustomer,
  onUpdateCustomer,
}: {
  customers: readonly Customer[]
  onAddCustomer: (customer: CustomerFields) => void
  onUpdateCustomer: (id: number, customer: CustomerFields) => void
}) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const editingCustomer = customers.find((customer) => customer.id === editingId)

  return (
    <>
      <h1>Müşteriler</h1>

      <form
        key={editingId ?? 'new'}
        className="order-form order-form-card"
        onSubmit={(event) => {
          event.preventDefault()

          const form = event.currentTarget
          const data = new FormData(form)
          const name = String(data.get('name') ?? '').trim()
          const phone = String(data.get('phone') ?? '').trim()

          const fields: CustomerFields = {
            name,
            phone,
            contactName: field(data, 'contactName'),
            address: field(data, 'address'),
            notes: field(data, 'notes'),
            active: data.has('active'),
          }

          if (!name || (!editingCustomer && !phone)) {
            setMessage('Zorunlu alanları doldurun.')
            return
          }

          if (editingCustomer) {
            onUpdateCustomer(editingCustomer.id, fields)
            setMessage(`${name} güncellendi.`)
            setEditingId(null)
          } else {
            onAddCustomer(fields)
            setMessage(`${name} müşteri listesine eklendi.`)
            form.reset()
          }
        }}
      >
        <h2>{editingCustomer ? 'Müşteriyi Düzenle' : 'Yeni Müşteri Ekle'}</h2>

        <div className="order-form-grid">
          <label className="order-field">
            Müşteri Adı
            <input
              name="name"
              defaultValue={editingCustomer?.name ?? ''}
              autoFocus={Boolean(editingCustomer)}
              required
            />
          </label>

          <label className="order-field">
            Telefon
            <input
              name="phone"
              type="tel"
              defaultValue={editingCustomer?.phone ?? ''}
              required={!editingCustomer}
            />
          </label>
          <label className="order-field">
            Yetkili Kişi
            <input name="contactName" defaultValue={editingCustomer?.contactName} />
          </label>
          <label className="order-field">
            Müşteri Adresi
            <input name="address" defaultValue={editingCustomer?.address} />
          </label>
          <label className="order-field">
            Not
            <textarea name="notes" rows={2} defaultValue={editingCustomer?.notes} />
          </label>
          <label>
            <input type="checkbox" name="active" defaultChecked={editingCustomer?.active !== false} />{' '}
            Aktif müşteri
          </label>
        </div>

        <div className="order-form-actions">
          <p role="status">{message}</p>

          <div>
            {editingCustomer && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setMessage('')
                }}
              >
                Vazgeç
              </button>
            )}{' '}
            <button className="order-submit" type="submit">
              {editingCustomer ? 'Değişiklikleri Kaydet' : 'Müşteriyi Ekle'}
            </button>
          </div>
        </div>
      </form>

      <section className="orders-panel" aria-labelledby="customers-title">
        <h2 id="customers-title">Müşteri Listesi</h2>

        <div className="orders-table-scroll">
          <table className="orders-table">
            <thead>
              <tr>
                <th scope="col">Müşteri No</th>
                <th scope="col">Müşteri Adı</th>
                <th scope="col">Telefon</th>
                <th scope="col">Durum</th>
                <th scope="col">İşlem</th>
              </tr>
            </thead>

            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id}>
                  <td>{customer.id}</td>
                  <th scope="row">{customer.name}</th>
                  <td>{customer.phone || '—'}</td>
                  <td>{customer.active !== false ? 'Aktif' : 'Pasif'}</td>
                  <td>
                    <button
                      type="button"
                      aria-label={`${customer.name} kaydını düzenle`}
                      onClick={() => {
                        setEditingId(customer.id)
                        setMessage('')
                      }}
                    >
                      Düzenle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
