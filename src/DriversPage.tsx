import { useState } from 'react'
import { assignmentLocked, driverVehicle, field, type OfficeData } from './operations'
import { deleteDriver, saveDriver } from './officeActions'

export default function DriversPage({
  data,
  onChange,
}: {
  data: OfficeData
  onChange: (data: OfficeData) => void
}) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const driver = data.drivers.find((item) => item.id === editingId)
  const assignedVehicle = driver ? driverVehicle(data, driver.id) : undefined
  const onDuty = driver ? assignmentLocked(data, driver.id, assignedVehicle?.id) : false

  function removeDriver(id: number, name: string) {
    if (!window.confirm(`${name} silinsin mi? Bağlı araç varsa şoför ataması kaldırılacak.`)) return
    try {
      onChange(deleteDriver(data, id))
      if (editingId === id) setEditingId(null)
      setMessage(`${name} silindi.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Şoför silinemedi.')
    }
  }
  return (
    <>
      <h1>Şoförler</h1>
      <p>Şoför kayıtlarını ve bağlı araçlarını görüntüleyin.</p>
      <section className="orders-panel">
        <h2>Şoför Listesi</h2>
        <div className="orders-table-scroll">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Ad Soyad</th>
                <th>Telefon</th>
                <th>Bağlı Araç</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {data.drivers.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.name}</th>
                  <td>{item.phone || '—'}</td>
                  <td>{driverVehicle(data, item.id)?.plateNumber ?? '—'}</td>
                  <td>{item.active ? 'Aktif' : 'Pasif'}</td>
                  <td>
                    <div className="inline-actions">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id)
                          setMessage('')
                          document
                            .getElementById('driver-editor')
                            ?.scrollIntoView({ block: 'start' })
                        }}
                      >
                        Düzenle
                      </button>
                      <button
                        type="button"
                        className="danger-button"
                        onClick={() => removeDriver(item.id, item.name)}
                      >
                        Sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!data.drivers.length && (
                <tr>
                  <td colSpan={5}>Kayıtlı şoför bulunamadı.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <form
        id="driver-editor"
        key={editingId ?? 'new'}
        className="order-form order-form-card"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const values = new FormData(form)
          const name = field(values, 'name')
          const phone = field(values, 'phone')
          if (!name) {
            setMessage('Ad soyad girin.')
            return
          }
          const active = onDuty || values.has('active')
          const vehicleId = onDuty
            ? (assignedVehicle?.id ?? null)
            : Number(field(values, 'vehicle')) || null
          try {
            onChange(saveDriver(data, { name, phone, active }, editingId, vehicleId))
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Şoför kaydedilemedi.')
            return
          }
          if (!driver) form.reset()
          setEditingId(null)
          setMessage(`${name} kaydedildi.`)
        }}
      >
        <h2>{driver ? 'Şoförü Düzenle' : 'Yeni Şoför Ekle'}</h2>
        <div className="order-form-grid">
          <label className="order-field">
            Ad Soyad
            <input name="name" defaultValue={driver?.name} required />
          </label>
          <label className="order-field">
            Telefon
            <input type="tel" name="phone" defaultValue={driver?.phone} />
          </label>
          <label className="order-field">
            Araç Plakası
            <select name="vehicle" defaultValue={assignedVehicle?.id ?? ''} disabled={onDuty}>
              <option value="">Araç atama</option>
              {data.vehicles.map((vehicle) => {
                const locked = assignmentLocked(data, vehicle.driverId, vehicle.id)
                const currentDriver = data.drivers.find((item) => item.id === vehicle.driverId)
                return (
                  <option
                    key={vehicle.id}
                    value={vehicle.id}
                    disabled={vehicle.id !== assignedVehicle?.id && (locked || !vehicle.active)}
                  >
                    {vehicle.plateNumber}
                    {currentDriver && currentDriver.id !== driver?.id
                      ? ` · ${currentDriver.name} yerine`
                      : ''}
                    {locked ? ' · Aktif görev' : ''}
                  </option>
                )
              })}
            </select>
          </label>
        </div>
        <label>
          <input
            type="checkbox"
            name="active"
            defaultChecked={driver?.active ?? true}
            disabled={onDuty}
          />{' '}
          Aktif
        </label>
        {onDuty && <p>Aktif görev bitene kadar şoförün aracı ve aktif durumu değiştirilemez.</p>}
        <div className="inline-actions">
          <button className="order-submit" type="submit">
            Şoförü Kaydet
          </button>
          {driver && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null)
                setMessage('')
              }}
            >
              Vazgeç
            </button>
          )}
          {driver && (
            <button
              type="button"
              className="danger-button"
              onClick={() => removeDriver(driver.id, driver.name)}
            >
              Şoförü Sil
            </button>
          )}
          <p role="status">{message}</p>
        </div>
      </form>
    </>
  )
}
