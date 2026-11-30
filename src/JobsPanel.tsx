import { useState } from 'react'
import { Link } from 'react-router'
import {
  availableVehicles,
  event,
  field,
  isActive,
  jobStatusLabels,
  quantities,
  vehicleStatus,
  type Job,
  type OfficeData,
  type OrderRow,
} from './operations'
import { assignJob, reviseQuantity, saveJobs } from './officeActions'

type Props = { data: OfficeData; onChange: (data: OfficeData) => void }

function formatQuantity(value: number | undefined) {
  return value === undefined ? '—' : `${value.toLocaleString('tr-TR')} m³`
}

export function DispatchPage({ data }: { data: OfficeData }) {
  const [filter, setFilter] = useState('active')
  const jobs = data.jobs.filter(
    (job) => filter === 'all' || (filter === 'active' ? isActive(job) : job.status === filter),
  )
  return (
    <>
      <h1>Sevkiyat Takibi</h1>
      <p>Bu ekran görev kayıtlarının son durumunu gösterir.</p>
      <div className="orders-filters">
        <label className="order-field">
          Görev Durumu
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="active">Aktif görevler</option>
            <option value="all">Tüm görevler</option>
            {Object.entries(jobStatusLabels).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <section className="orders-panel">
        <h2>Sevkiyatlar ({jobs.length})</h2>
        <DispatchTable jobs={jobs} />
      </section>
    </>
  )
}

export function DispatchTable({ jobs }: { jobs: readonly Job[] }) {
  return (
    <div className="orders-table-scroll">
      <table className="orders-table">
        <thead>
          <tr>
            <th>Talep</th>
            <th>Tip</th>
            <th>Plaka</th>
            <th>Şoför</th>
            <th>Plan</th>
            <th>Yükleme</th>
            <th>Teslim</th>
            <th>Durum</th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((job) => (
            <tr key={job.id}>
              <th scope="row">
                <Link to={`/talepler/${job.orderNumber}`}>{job.orderNumber}</Link>
              </th>
              <td>{job.type === 'MIXER' ? 'Mikser' : 'Pompa'}</td>
              <td>{job.plateNumber}</td>
              <td>{job.driverName}</td>
              <td>{job.type === 'MIXER' ? formatQuantity(job.plannedQuantity) : '—'}</td>
              <td>{formatQuantity(job.loadedQuantity)}</td>
              <td>{formatQuantity(job.deliveredQuantity)}</td>
              <td>
                <span className={`order-status state-${job.status}`}>
                  {jobStatusLabels[job.status]}
                </span>
              </td>
            </tr>
          ))}
          {!jobs.length && (
            <tr>
              <td colSpan={8}>Görev bulunamadı.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export default function JobsPanel({ data, order, onChange }: Props & { order: OrderRow }) {
  const [message, setMessage] = useState('')
  const [mixerId, setMixerId] = useState('')
  const [tripQuantity, setTripQuantity] = useState('')
  const jobs = data.jobs.filter((job) => job.orderNumber === order.number)
  const amounts = quantities(order, jobs)
  const candidates = availableVehicles(data)
  const editable = order.status !== 'CANCELLED' && order.status !== 'COMPLETED'
  const mixers = candidates.filter((item) => item.type === 'MIXER')
  const selectedMixer = mixers.find((item) => item.id === Number(mixerId))
  const extraQuantity = Number((Number(tripQuantity) - amounts.unallocated).toFixed(9))
  const needsIncrease = extraQuantity > 0 && Number(tripQuantity) <= (selectedMixer?.capacity ?? 0)
  const pumps = candidates.filter((item) => item.type === 'PUMP')
  const canUsePump =
    order.details?.serviceType === 'MIXER_AND_PUMP' &&
    !jobs.some((item) => item.type === 'PUMP' && isActive(item))

  function apply(form: HTMLFormElement, operation: () => OfficeData, success: string) {
    try {
      onChange(operation())
      form.reset()
      setMessage(success)
      return true
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'İşlem tamamlanamadı.')
      return false
    }
  }

  function updateJob(job: Job, changes: Partial<Job>, text: string) {
    const updated = { ...job, ...changes, history: [...job.history, event(text)] }
    return saveJobs(
      data,
      data.jobs.map((item) => (item.id === job.id ? updated : item)),
      order.number,
      text,
    )
  }

  return (
    <>
      <dl className="stats-grid" aria-label="Miktar özeti">
        {[
          ['Sipariş', order.quantity],
          ['Teslim Edilen', amounts.delivered],
          ['Kalan', amounts.remaining],
          ['Atanabilir', amounts.unallocated],
        ].map(([label, amount]) => (
          <div className="stat-card" key={label}>
            <dt>{label}</dt>
            <dd>{formatQuantity(Number(amount))}</dd>
          </div>
        ))}
      </dl>
      <section className="orders-panel">
        <h2>Mikser Seferleri ve Pompa Görevleri</h2>
        <DispatchTable jobs={jobs} />
        <div className="panel-body">
          <p role="status">{message}</p>
          {editable && (
            <div className="operation-grid">
              <form
                className="order-form-card"
                onSubmit={(submission) => {
                  submission.preventDefault()
                  const form = submission.currentTarget
                  const values = new FormData(form)
                  const saved = apply(
                    form,
                    () => {
                      if (!selectedMixer) throw new Error('Müsait bir mikser seçin.')
                      const quantity = Number(tripQuantity)
                      if (!needsIncrease) return assignJob(data, order, selectedMixer.id, quantity)
                      if (!values.has('increaseOrder')) {
                        throw new Error('Talep miktarındaki artışı onaylayın.')
                      }
                      const revisedTotal = Number((order.quantity + extraQuantity).toFixed(9))
                      const updated = reviseQuantity(
                        data,
                        order,
                        revisedTotal,
                        field(values, 'increaseReason'),
                      )
                      const updatedOrder = updated.orders.find(
                        (item) => item.number === order.number,
                      )
                      if (!updatedOrder) throw new Error('Talep bulunamadı.')
                      return assignJob(updated, updatedOrder, selectedMixer.id, quantity)
                    },
                    needsIncrease
                      ? 'Talep miktarı güncellendi ve mikser seferi oluşturuldu.'
                      : 'Mikser seferi oluşturuldu.',
                  )
                  if (saved) {
                    setMixerId('')
                    setTripQuantity('')
                  }
                }}
              >
                <h3>Mikser Seferi Planla</h3>
                <label className="order-field">
                  Müsait Mikser
                  <select
                    name="vehicle"
                    value={selectedMixer ? mixerId : ''}
                    onChange={(event) => {
                      const id = event.currentTarget.value
                      const mixer = mixers.find((item) => item.id === Number(id))
                      setMixerId(id)
                      const suggested = mixer ? Math.min(mixer.capacity, amounts.unallocated) : 0
                      setTripQuantity(suggested > 0 ? String(suggested) : '')
                    }}
                    required
                  >
                    <option value="">Mikser seç</option>
                    {mixers.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.plateNumber} · {item.capacity} m³
                      </option>
                    ))}
                  </select>
                </label>
                <label className="order-field">
                  Sefer Miktarı (m³)
                  <input
                    name="quantity"
                    type="number"
                    step="any"
                    min="0"
                    max={selectedMixer?.capacity}
                    value={selectedMixer ? tripQuantity : ''}
                    onChange={(event) => setTripQuantity(event.currentTarget.value)}
                    disabled={!selectedMixer}
                    required
                  />
                  {selectedMixer && (
                    <small>
                      Mikser kapasitesi {formatQuantity(selectedMixer.capacity)} · Talepte
                      planlanmamış {formatQuantity(amounts.unallocated)}
                    </small>
                  )}
                </label>
                {needsIncrease && (
                  <>
                    <label className="order-field">
                      Miktar Artış Nedeni
                      <input name="increaseReason" required />
                    </label>
                    <label>
                      <input name="increaseOrder" type="checkbox" required /> Talep toplamını{' '}
                      {formatQuantity(order.quantity + extraQuantity)} olarak güncelle
                    </label>
                  </>
                )}
                <button className="order-submit" type="submit" disabled={!selectedMixer}>
                  Sefer Oluştur
                </button>
                {!mixers.length && <p>Müsait mikser yok.</p>}
              </form>
              {canUsePump && (
                <form
                  className="order-form-card"
                  onSubmit={(submission) => {
                    submission.preventDefault()
                    const form = submission.currentTarget
                    apply(
                      form,
                      () => assignJob(data, order, Number(field(new FormData(form), 'vehicle')), 0),
                      'Pompa görevi oluşturuldu.',
                    )
                  }}
                >
                  <h3>Pompa Ata</h3>
                  <label className="order-field">
                    Müsait Pompa
                    <select name="vehicle" required defaultValue="">
                      <option value="">Pompa seç</option>
                      {pumps.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.plateNumber} · {item.boomLength} m
                        </option>
                      ))}
                    </select>
                  </label>
                  <button className="order-submit" type="submit" disabled={!pumps.length}>
                    Pompayı Ata
                  </button>
                  {!pumps.length && <p>Müsait pompa yok.</p>}
                </form>
              )}
              <form
                className="order-form-card"
                onSubmit={(submission) => {
                  submission.preventDefault()
                  const form = submission.currentTarget
                  const values = new FormData(form)
                  apply(
                    form,
                    () =>
                      reviseQuantity(
                        data,
                        order,
                        Number(field(values, 'quantity')),
                        field(values, 'reason'),
                      ),
                    'Talep miktarı güncellendi.',
                  )
                }}
              >
                <h3>Talep Miktarını Güncelle</h3>
                <label className="order-field">
                  Yeni Miktar (m³)
                  <input
                    name="quantity"
                    type="number"
                    step="any"
                    defaultValue={order.quantity}
                    required
                  />
                </label>
                <label className="order-field">
                  Değişiklik Nedeni
                  <input name="reason" required />
                </label>
                <button className="order-submit" type="submit">
                  Miktarı Güncelle
                </button>
              </form>
            </div>
          )}
          {jobs.map((job) => {
            const vehicle = data.vehicles.find((item) => item.id === job.vehicleId)
            const status = vehicle && vehicleStatus(data, vehicle)
            const canResume =
              editable && job.status === 'INTERRUPTED' && job.previousStatus && status === 'BUSY'
            return (
              <details className="order-form-card vehicle-assignment" key={job.id}>
                <summary>
                  {job.plateNumber} · {jobStatusLabels[job.status]} · Görev İşlemleri ve Geçmiş
                </summary>
                {job.status === 'INTERRUPTED' && (
                  <p>
                    {canResume
                      ? 'Arıza kapatıldı. Araç göreve devam edebilir.'
                      : 'Görev kesintiye uğradı.'}
                  </p>
                )}
                {canResume && (
                  <form
                    onSubmit={(submission) => {
                      submission.preventDefault()
                      apply(
                        submission.currentTarget,
                        () =>
                          updateJob(
                            job,
                            { status: job.previousStatus, previousStatus: undefined },
                            `${job.plateNumber}: onarımdan sonra göreve devam edildi.`,
                          ),
                        'Görev devam ediyor.',
                      )
                    }}
                  >
                    <button type="submit">Göreve Devam Et</button>
                  </form>
                )}
                {editable && job.status === 'AT_PLANT' && job.type === 'MIXER' && (
                  <form
                    className="inline-actions"
                    onSubmit={(submission) => {
                      submission.preventDefault()
                      const form = submission.currentTarget
                      const amount = Number(field(new FormData(form), 'load'))
                      apply(
                        form,
                        () => {
                          if (
                            !Number.isFinite(amount) ||
                            amount <= 0 ||
                            amount > job.plannedQuantity
                          )
                            throw new Error('Yükleme pozitif olmalı ve planlanan miktarı aşamaz.')
                          return updateJob(
                            job,
                            { status: 'LOADED', loadedQuantity: amount },
                            `${job.plateNumber}: ${amount} m³ yüklendi.`,
                          )
                        },
                        'Dolum kaydedildi.',
                      )
                    }}
                  >
                    <label className="order-field">
                      Yüklenen Miktar (m³)
                      <input
                        name="load"
                        type="number"
                        step="any"
                        max={job.plannedQuantity}
                        required
                      />
                    </label>
                    <button className="order-submit" type="submit">
                      Dolumu Kaydet
                    </button>
                  </form>
                )}
                {editable && job.status === 'ASSIGNED' && (
                  <div className="operation-grid">
                    {job.type === 'MIXER' && (
                      <form
                        className="order-form-card"
                        onSubmit={(submission) => {
                          submission.preventDefault()
                          const form = submission.currentTarget
                          const amount = Number(field(new FormData(form), 'quantity'))
                          apply(
                            form,
                            () => {
                              const vehicle = data.vehicles.find(
                                (item) => item.id === job.vehicleId,
                              )
                              const limit = Math.min(
                                vehicle?.type === 'MIXER' ? vehicle.capacity : 0,
                                amounts.unallocated + job.plannedQuantity,
                              )
                              if (!Number.isFinite(amount) || amount <= 0 || amount > limit + 1e-9)
                                throw new Error(`Sefer miktarı en fazla ${limit} m³ olabilir.`)
                              return updateJob(
                                job,
                                { plannedQuantity: amount },
                                `${job.plateNumber}: sefer planı ${amount} m³ olarak güncellendi.`,
                              )
                            },
                            'Sefer planı güncellendi.',
                          )
                        }}
                      >
                        <label className="order-field">
                          Planlanan Miktar (m³)
                          <input
                            name="quantity"
                            type="number"
                            step="any"
                            defaultValue={job.plannedQuantity}
                            required
                          />
                        </label>
                        <button type="submit">Planı Güncelle</button>
                      </form>
                    )}
                    <form
                      className="order-form-card"
                      onSubmit={(submission) => {
                        submission.preventDefault()
                        const form = submission.currentTarget
                        const values = new FormData(form)
                        const reason = field(values, 'reason')
                        apply(
                          form,
                          () => {
                            if (!reason) throw new Error('Araç değişikliği için neden girin.')
                            const updated = assignJob(
                              data,
                              order,
                              Number(field(values, 'vehicle')),
                              job.plannedQuantity,
                              job.id,
                            )
                            return saveJobs(
                              updated,
                              updated.jobs,
                              order.number,
                              `Araç değişikliği nedeni: ${reason}`,
                            )
                          },
                          'Yeni araç atandı.',
                        )
                      }}
                    >
                      <label className="order-field">
                        Yeni Araç
                        <select name="vehicle" required defaultValue="">
                          <option value="">Araç seç</option>
                          {candidates
                            .filter((item) => item.type === job.type)
                            .map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.plateNumber}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label className="order-field">
                        Değişiklik Nedeni
                        <input name="reason" required />
                      </label>
                      <button type="submit">Aracı Değiştir</button>
                    </form>
                    <form
                      className="order-form-card"
                      onSubmit={(submission) => {
                        submission.preventDefault()
                        const form = submission.currentTarget
                        const reason = field(new FormData(form), 'reason')
                        apply(
                          form,
                          () => {
                            if (!reason) throw new Error('İptal nedeni girin.')
                            return updateJob(
                              job,
                              { status: 'CANCELLED' },
                              `${job.plateNumber}: görev iptal edildi. ${reason}`,
                            )
                          },
                          'Görev iptal edildi.',
                        )
                      }}
                    >
                      <label className="order-field">
                        İptal Nedeni
                        <input name="reason" required />
                      </label>
                      <button className="danger-button" type="submit">
                        Görevi İptal Et
                      </button>
                    </form>
                  </div>
                )}
                <ul className="history-list">
                  {job.history.map((item, index) => (
                    <li key={index}>{item.text}</li>
                  ))}
                </ul>
              </details>
            )
          })}
        </div>
      </section>
      <section className="orders-panel">
        <h2>Talep Geçmişi</h2>
        <ul className="history-list panel-body">
          {order.history?.map((item, index) => (
            <li key={index}>
              <time dateTime={item.at}>
                {new Date(item.at).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}
              </time>{' '}
              · {item.text}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
