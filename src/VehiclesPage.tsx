import { useState } from 'react'
import {
  assignmentLocked,
  driverVehicle,
  field,
  nextId,
  vehicleStatus,
  vehicleStatusLabels,
  type OfficeData,
} from './operations'
import { saveVehicle } from './officeActions'
import type { Vehicle } from './vehicles'

type Props = { data: OfficeData; onChange: (data: OfficeData) => void }

export default function VehiclesPage({ data, onChange }: Props) {
  const [editingId, setEditingId] = useState<number | null>(null)
  const [vehicleType, setVehicleType] = useState<Vehicle['type']>('MIXER')
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState('')
  const vehicle = data.vehicles.find((item) => item.id === editingId)
  const locked = vehicle ? assignmentLocked(data, vehicle.driverId, vehicle.id) : false
  const openFault = data.breakdowns.some(
    (item) => item.vehicleId === editingId && item.status !== 'CLOSED',
  )
  const shownVehicles = data.vehicles.filter(
    (item) =>
      item.plateNumber
        .toLocaleUpperCase('tr-TR')
        .includes(query.trim().toLocaleUpperCase('tr-TR')) &&
      (!typeFilter || item.type === typeFilter) &&
      (!status || vehicleStatus(data, item) === status),
  )
  const assignableDrivers = data.drivers.filter(
    (driver) => driver.active || driver.id === vehicle?.driverId,
  )

  return (
    <>
      <h1>Araçlar</h1>
      <p>Filo durumunu takip edin, araç ve şoför atamalarını yönetin.</p>
      <div className="orders-filters">
        <label className="order-field">
          Plaka Ara
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="order-field">
          Araç Tipi
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
            <option value="">Tüm tipler</option>
            <option value="MIXER">Mikser</option>
            <option value="PUMP">Pompa</option>
          </select>
        </label>
        <label className="order-field">
          Durum
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Tüm durumlar</option>
            {Object.entries(vehicleStatusLabels).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="orders-panel" aria-labelledby="vehicle-list-title">
        <h2 id="vehicle-list-title">Araç Listesi</h2>
        <div className="orders-table-scroll">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Plaka</th>
                <th>Araç Tipi</th>
                <th>Kapasite / Bom</th>
                <th>Şoför</th>
                <th>Durum</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {shownVehicles.map((item) => (
                <tr key={item.id}>
                  <th scope="row">{item.plateNumber}</th>
                  <td>{item.type === 'MIXER' ? 'Mikser' : 'Pompa'}</td>
                  <td>{item.type === 'MIXER' ? `${item.capacity} m³` : `${item.boomLength} m`}</td>
                  <td>{data.drivers.find((driver) => driver.id === item.driverId)?.name ?? '—'}</td>
                  <td>
                    <span className={`order-status state-${vehicleStatus(data, item)}`}>
                      {vehicleStatusLabels[vehicleStatus(data, item)]}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id)
                        setVehicleType(item.type)
                        setMessage('')
                        document
                          .getElementById('vehicle-editor')
                          ?.scrollIntoView({ block: 'start' })
                      }}
                    >
                      Düzenle
                    </button>
                  </td>
                </tr>
              ))}
              {!shownVehicles.length && (
                <tr>
                  <td colSpan={6}>Araç bulunamadı.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
      <form
        id="vehicle-editor"
        key={editingId ?? 'new'}
        className="order-form order-form-card"
        onSubmit={(event) => {
          event.preventDefault()
          const values = new FormData(event.currentTarget)
          const plateNumber = field(values, 'plate').toLocaleUpperCase('tr-TR').replace(/\s+/g, ' ')
          const size = Number(field(values, 'size'))
          const driverId = locked
            ? (vehicle?.driverId ?? null)
            : Number(field(values, 'driver')) || null
          const active = locked || openFault ? (vehicle?.active ?? true) : values.has('active')
          if (!plateNumber || !Number.isFinite(size) || size <= 0) {
            setMessage('Plaka ve sıfırdan büyük bir ölçü girin.')
            return
          }
          if (
            data.vehicles.some(
              (item) =>
                item.id !== editingId &&
                item.plateNumber.replace(/\s/g, '') === plateNumber.replace(/\s/g, ''),
            )
          ) {
            setMessage('Bu plaka zaten kayıtlı.')
            return
          }
          const base = { id: editingId ?? nextId(data.vehicles), plateNumber, driverId, active }
          const updated: Vehicle =
            vehicleType === 'MIXER'
              ? { ...base, type: 'MIXER', capacity: size }
              : { ...base, type: 'PUMP', boomLength: size }
          try {
            onChange(saveVehicle(data, updated))
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Araç kaydedilemedi.')
            return
          }
          if (!vehicle) event.currentTarget.reset()
          setEditingId(null)
          setVehicleType('MIXER')
          setMessage(`${plateNumber} kaydedildi.`)
        }}
      >
        <h2>{vehicle ? 'Aracı Düzenle' : 'Yeni Araç Ekle'}</h2>
        {locked && <p>Aktif görev varken şoför ve kullanım durumu kilitlidir.</p>}
        {openFault && !locked && <p>Açık arıza varken kullanım durumu değiştirilemez.</p>}
        <div className="order-form-grid">
          <label className="order-field">
            Plaka
            <input name="plate" defaultValue={vehicle?.plateNumber} required />
          </label>
          <label className="order-field">
            Araç Tipi
            <select
              value={vehicleType}
              disabled={Boolean(vehicle)}
              onChange={(event) => setVehicleType(event.target.value === 'PUMP' ? 'PUMP' : 'MIXER')}
            >
              <option value="MIXER">Mikser</option>
              <option value="PUMP">Pompa</option>
            </select>
          </label>
          <label className="order-field">
            {vehicleType === 'MIXER' ? 'Kapasite (m³)' : 'Bom Uzunluğu (m)'}
            <input
              name="size"
              type="number"
              min="0.01"
              step="any"
              defaultValue={vehicle?.type === 'MIXER' ? vehicle.capacity : vehicle?.boomLength}
              required
            />
          </label>
          <label className="order-field">
            Şoför
            <select name="driver" defaultValue={vehicle?.driverId ?? ''} disabled={locked}>
              <option value="">Şoförsüz</option>
              {assignableDrivers.map((driver) => {
                const assigned = driverVehicle(data, driver.id)
                const onDuty = assignmentLocked(data, driver.id, assigned?.id)
                return (
                  <option
                    key={driver.id}
                    value={driver.id}
                    disabled={driver.id !== vehicle?.driverId && onDuty}
                  >
                    {driver.name}
                    {onDuty ? ' · Aktif görev' : ''}
                    {assigned && assigned.id !== editingId
                      ? ` · ${assigned.plateNumber} aracından aktar`
                      : ''}
                  </option>
                )
              })}
            </select>
            {!assignableDrivers.length && (
              <small>Şoförler ekranından aktif bir şoför ekleyin.</small>
            )}
          </label>
        </div>
        <label>
          <input
            name="active"
            type="checkbox"
            defaultChecked={vehicle?.active ?? true}
            disabled={locked || openFault}
          />{' '}
          Kullanımda
        </label>
        <div className="inline-actions">
          <button className="order-submit" type="submit">
            Aracı Kaydet
          </button>
          {vehicle && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null)
                setVehicleType('MIXER')
                setMessage('')
              }}
            >
              Vazgeç
            </button>
          )}
          <p role="status">{message}</p>
        </div>
      </form>
    </>
  )
}
