import { useState } from 'react'
import { field, type OfficeData } from './operations'
import { closeBreakdown, reportBreakdown } from './officeActions'

export default function BreakdownsPage({
  data,
  onChange,
}: {
  data: OfficeData
  onChange: (data: OfficeData) => void
}) {
  const [message, setMessage] = useState('')
  const waiting = data.breakdowns.filter((item) => item.status === 'REPAIR_REPORTED')
  const open = data.breakdowns.filter((item) => item.status !== 'CLOSED')
  return (
    <>
      <h1>Arızalar ve Onarımlar</h1>
      <p>
        Araç arızalarını kaydedin, onarılan arızaları kapatın ve onarım bildirimlerini inceleyin.
      </p>
      <form
        className="order-form order-form-card"
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          const values = new FormData(form)
          const vehicleId = Number(field(values, 'vehicle'))
          const description = field(values, 'description')
          if (!vehicleId || !description) {
            setMessage('Araç ve arıza açıklaması zorunludur.')
            return
          }
          onChange(reportBreakdown(data, vehicleId, description))
          form.reset()
          setMessage('Arıza kaydedildi. Araç yeni atamalara kapatıldı.')
        }}
      >
        <h2>Arıza Bildir</h2>
        <div className="order-form-grid">
          <label className="order-field">
            Araç
            <select name="vehicle" defaultValue="" required>
              <option value="">Araç seç</option>
              {data.vehicles
                .filter((item) => item.active)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.plateNumber}
                  </option>
                ))}
            </select>
          </label>
          <label className="order-field">
            Arıza Açıklaması
            <input name="description" required />
          </label>
        </div>
        <div className="inline-actions">
          <button className="order-submit" type="submit">
            Arızayı Kaydet
          </button>
          <p role="status">{message}</p>
        </div>
      </form>
      <section className="orders-panel">
        <h2>Onarım Onayı Bekleyenler ({waiting.length})</h2>
        {!waiting.length && <p className="panel-body">Onay bekleyen onarım bulunmuyor.</p>}
        {waiting.map((item) => (
          <form
            key={item.id}
            className="panel-body repair-card"
            onSubmit={(event) => {
              event.preventDefault()
              const submitter = (event.nativeEvent as SubmitEvent).submitter
              const approved = submitter?.getAttribute('value') === 'approve'
              const reason = field(new FormData(event.currentTarget), 'reason')
              if (!approved && !reason) {
                setMessage('Onarımı reddetmek için neden girin.')
                return
              }
              if (approved) {
                onChange(closeBreakdown(data, item.id, 'Onarım onaylandı'))
              } else {
                onChange({
                  ...data,
                  breakdowns: data.breakdowns.map((fault) =>
                    fault.id === item.id
                      ? { ...fault, status: 'REPORTED', decision: `Reddedildi: ${reason}` }
                      : fault,
                  ),
                })
              }
              setMessage(approved ? 'Onarım onaylandı.' : 'Onarım reddedildi. Araç blokeli kaldı.')
            }}
          >
            <strong>
              {data.vehicles.find((vehicle) => vehicle.id === item.vehicleId)?.plateNumber} ·{' '}
              {item.description}
            </strong>
            <p>{item.repairNotes || 'Onarım notu yok.'}</p>
            <label className="order-field">
              Ret Nedeni
              <input name="reason" />
            </label>
            <div className="inline-actions">
              <button className="order-submit" type="submit" value="approve">
                Onarımı Onayla
              </button>
              <button type="submit" value="reject">
                Reddet
              </button>
            </div>
          </form>
        ))}
      </section>
      <section className="orders-panel">
        <h2>Arıza Kayıtları ({open.length} açık)</h2>
        <div className="orders-table-scroll">
          <table className="orders-table">
            <thead>
              <tr>
                <th>Plaka</th>
                <th>Arıza</th>
                <th>Bildirim</th>
                <th>Durum</th>
                <th>Karar</th>
                <th>İşlem</th>
              </tr>
            </thead>
            <tbody>
              {[...open, ...data.breakdowns.filter((item) => item.status === 'CLOSED')].map(
                (item) => (
                  <tr key={item.id}>
                    <th scope="row">
                      {data.vehicles.find((vehicle) => vehicle.id === item.vehicleId)?.plateNumber}
                    </th>
                    <td>{item.description}</td>
                    <td>
                      {new Date(item.reportedAt).toLocaleString('tr-TR', {
                        timeZone: 'Europe/Istanbul',
                      })}
                    </td>
                    <td>
                      {item.status === 'CLOSED'
                        ? 'Kapatıldı'
                        : item.status === 'REPAIR_REPORTED'
                          ? 'Onay Bekliyor'
                          : 'Açık'}
                    </td>
                    <td>{item.decision ?? '—'}</td>
                    <td>
                      {item.status === 'REPORTED' && (
                        <button
                          type="button"
                          onClick={() => {
                            onChange(
                              closeBreakdown(
                                data,
                                item.id,
                                'Ofis tarafından onarıldı olarak kapatıldı',
                              ),
                            )
                            setMessage('Arıza kaydı kapatıldı.')
                          }}
                        >
                          Onarıldı · Arızayı Kapat
                        </button>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
