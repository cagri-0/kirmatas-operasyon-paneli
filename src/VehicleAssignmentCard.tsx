import { useState } from 'react'
import { Link } from 'react-router'

import { vehicleStatusLabels } from './operations'
import type { Driver, Vehicle } from './vehicles'

export default function VehicleAssignmentCard({
  requestedQuantity,
  fleet,
  drivers,
}: {
  requestedQuantity: number
  fleet: readonly { vehicle: Vehicle; status: keyof typeof vehicleStatusLabels }[]
  drivers: readonly Driver[]
}) {
  const mixers = fleet.flatMap(({ vehicle, status }) =>
    vehicle.type === 'MIXER' ? [{ vehicle, status }] : [],
  )
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null)
  const [plannedQuantity, setPlannedQuantity] = useState('')
  const selectedVehicle = mixers.find(
    ({ vehicle, status }) => vehicle.id === selectedVehicleId && status === 'AVAILABLE',
  )?.vehicle
  const effectiveVehicleId = selectedVehicle?.id ?? null
  const maxQuantity = selectedVehicle ? Math.min(requestedQuantity, selectedVehicle.capacity) : 0

  return (
    <fieldset className="order-form-card vehicle-assignment">
      <legend>Araç Atama</legend>

      <label className="vehicle-option">
        <input
          type="radio"
          name="mixerVehicleId"
          value=""
          checked={effectiveVehicleId === null}
          onChange={() => {
            setSelectedVehicleId(null)
            setPlannedQuantity('')
          }}
        />
        <span>Şimdilik araç atama</span>
      </label>

      {!mixers.some(({ status }) => status === 'AVAILABLE') && (
        <p>
          Müsait mikser bulunamadı. Mikserin durumunu ve şoför atamasını{' '}
          <Link to="/araclar">Araçlar</Link> ekranından kontrol edin.
        </p>
      )}

      {mixers.map(({ vehicle, status }) => (
        <label className="vehicle-option" key={vehicle.id}>
          <input
            type="radio"
            name="mixerVehicleId"
            value={vehicle.id}
            data-plate={vehicle.plateNumber}
            checked={effectiveVehicleId === vehicle.id}
            disabled={status !== 'AVAILABLE'}
            onChange={() => {
              setSelectedVehicleId(vehicle.id)
              setPlannedQuantity(
                requestedQuantity > 0 ? String(Math.min(requestedQuantity, vehicle.capacity)) : '',
              )
            }}
          />

          <span>
            <strong>{vehicle.plateNumber}</strong>
            <small>
              Mikser · {vehicle.capacity} m³ ·{' '}
              {status === 'AVAILABLE'
                ? drivers.find((driver) => driver.id === vehicle.driverId)?.name
                : vehicleStatusLabels[status]}
            </small>
          </span>
        </label>
      ))}

      {selectedVehicle && (
        <label className="order-field">
          İlk Sefer Miktarı (m³)
          <input
            key={selectedVehicle.id}
            name="plannedQuantity"
            type="number"
            step="any"
            max={maxQuantity}
            disabled={maxQuantity <= 0}
            value={plannedQuantity}
            onChange={(event) => {
              const input = event.currentTarget
              setPlannedQuantity(input.value)
              input.setCustomValidity(
                input.valueAsNumber <= 0 ? 'Sefer miktarı sıfırdan büyük olmalı.' : '',
              )
            }}
            required
          />
          {maxQuantity > 0 && Number(plannedQuantity) > maxQuantity && (
            <small role="alert" style={{ color: '#b91c1c' }}>
              İlk sefer miktarı en fazla {maxQuantity.toLocaleString('tr-TR')} m³ olabilir.
            </small>
          )}
          <small>
            {maxQuantity > 0
              ? `Bu seferde en fazla ${maxQuantity.toLocaleString('tr-TR')} m³ taşınabilir.`
              : 'Önce sipariş miktarını girin.'}
          </small>
        </label>
      )}
    </fieldset>
  )
}
