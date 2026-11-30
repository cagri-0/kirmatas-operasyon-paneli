import type { Driver, Vehicle } from './vehicles'

export default function PumpAssignmentCard({
  vehicles,
  drivers,
}: {
  vehicles: readonly Vehicle[]
  drivers: readonly Driver[]
}) {
  const availablePumps = vehicles.filter((vehicle) => vehicle.type === 'PUMP')
  return (
    <fieldset className="order-form-card vehicle-assignment">
      <legend>Pompa Atama</legend>

      <label className="vehicle-option">
        <input type="radio" name="pumpVehicleId" value="" defaultChecked />
        <span>Şimdilik pompa atama</span>
      </label>

      {availablePumps.length === 0 && <p>Müsait pompa bulunamadı. Atamayı sonra yapabilirsiniz.</p>}

      {availablePumps.map((pump) => (
        <label className="vehicle-option" key={pump.id}>
          <input type="radio" name="pumpVehicleId" value={pump.id} data-plate={pump.plateNumber} />

          <span>
            <strong>{pump.plateNumber}</strong>
            <small>
              Bom uzunluğu: {pump.boomLength} m ·{' '}
              {drivers.find((driver) => driver.id === pump.driverId)?.name}
            </small>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
