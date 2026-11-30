import './App.css'
import { BrowserRouter, Link, NavLink, Route, Routes, useParams } from 'react-router'
import { useState } from 'react'
import NewOrderPage from './NewOrderPage'
import OrderEditForm, { type OrderEdits } from './OrderEditForm'
import CustomersPage from './CustomersPage'
import type { CustomerFields } from './customers'
import VehiclesPage from './VehiclesPage'

import DriversPage from './DriversPage'
import BreakdownsPage from './BreakdownsPage'
import JobsPanel, { DispatchPage, DispatchTable } from './JobsPanel'
import {
  availableVehicles,
  dateKey,
  event,
  initialOfficeData,
  isActive,
  nextId,
  orderStatusLabels,
  vehicleStatus,
  type OfficeData,
  type OrderRow,
} from './operations'
import { cancelOrder, createOrder } from './officeActions'

const numberFormat = new Intl.NumberFormat('tr-TR')
const storageKey = 'kirmatas-office-v1'

function loadOfficeData(): OfficeData {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) {
      const data = JSON.parse(saved) as OfficeData
      if (
        [data.orders, data.customers, data.vehicles, data.drivers, data.jobs, data.breakdowns].every(
          Array.isArray,
        )
      )
        return data
    }
  } catch {
    // Unavailable or invalid browser storage falls back to the demo dataset.
  }
  return initialOfficeData()
}

export default function App() {
  const [data, setData] = useState(loadOfficeData)
  const [storageError, setStorageError] = useState(false)
  const { orders, customers, drivers } = data
  const available = availableVehicles(data)
  const activeJobs = data.jobs.filter(isActive)
  const today = dateKey()
  const todayOrders = orders.filter(
    (order) => order.details?.date.split('.').reverse().join('-') === today,
  )
  const officeStats = [
    { label: 'Bugünkü Siparişler', value: todayOrders.length },
    {
      label: 'Aktif Siparişler',
      value: orders.filter((order) => order.status !== 'CANCELLED' && order.status !== 'COMPLETED')
        .length,
    },
    {
      label: 'Bugün Teslim Edilen',
      value: data.jobs
        .filter((job) => job.deliveredAt && dateKey(new Date(job.deliveredAt)) === today)
        .reduce((total, job) => total + (job.deliveredQuantity ?? 0), 0),
      unit: 'm³',
    },
    { label: 'Müsait Araçlar', value: available.length },
    {
      label: 'Görevdeki Araçlar',
      value: data.vehicles.filter((vehicle) => activeJobs.some((job) => job.vehicleId === vehicle.id))
        .length,
    },
    {
      label: 'Onarım Onayı Bekleyen',
      value: data.vehicles.filter(
        (vehicle) => vehicleStatus(data, vehicle) === 'REPAIR_PENDING_APPROVAL',
      ).length,
    },
  ]

  function commit(next: OfficeData) {
    setData(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  function addCustomer(customer: CustomerFields) {
    commit({ ...data, customers: [...customers, { id: nextId(customers), ...customer }] })
  }

  function updateCustomer(id: number, changes: CustomerFields) {
    commit({
      ...data,
      customers: customers.map((customer) =>
        customer.id === id ? { ...customer, ...changes } : customer,
      ),
    })
  }

  function updateOrder(orderNumber: string, edits: OrderEdits) {
    commit({
      ...data,
      orders: orders.map((order) =>
        order.number === orderNumber &&
        order.details &&
        order.status !== 'CANCELLED' &&
        order.status !== 'COMPLETED'
          ? {
              ...order,
              time: edits.time,
              details: { ...order.details, ...edits },
              history: [...(order.history ?? []), event('Talep bilgileri güncellendi.')],
            }
          : order,
      ),
    })
  }

  return (
    <BrowserRouter>
      <div className="office-layout">
        <aside className="sidebar">
          <div className="brand">
            <strong>KIRMATAŞ</strong>
            <span>HAZIR BETON</span>
          </div>

          <nav className="sidebar-nav" aria-label="Ofis menüsü">
            <NavLink className="nav-link" to="/" end>
              Genel Bakış
            </NavLink>
            <NavLink className="nav-link" to="/talepler" end>
              Talepler
            </NavLink>
            <NavLink className="nav-link" to="/talepler/yeni">
              Yeni Talep
            </NavLink>
            <NavLink className="nav-link" to="/musteriler">
              Müşteriler
            </NavLink>
            <NavLink className="nav-link" to="/araclar">
              Araçlar
            </NavLink>
            <NavLink className="nav-link" to="/soforler">
              Şoförler
            </NavLink>
            <NavLink className="nav-link" to="/sevkiyat">
              Sevkiyat Takibi
            </NavLink>
            <NavLink className="nav-link" to="/arizalar">
              Arızalar
            </NavLink>
          </nav>
        </aside>

        <div className="office-content">
          <header className="topbar">
            <span>Operasyon Sorumlusu</span>
            <span className="demo-tag">Deneme Verisi</span>
          </header>

          <main className="dashboard">
            {storageError && (
              <p role="alert">
                Tarayıcı kaydı yapılamadı. Bu değişiklikler yalnızca açık sayfada tutuluyor.
              </p>
            )}
            <Routes>
              <Route
                path="/"
                element={
                  <>
                    <div className="page-heading">
                      <div>
                        <h1>Operasyon Paneli</h1>
                        <p>Günlük talepler, araçlar ve sevkiyatlar.</p>
                      </div>
                      <Link className="order-submit action-link" to="/talepler/yeni">
                        + Yeni Talep
                      </Link>
                    </div>
                    <dl className="stats-grid" aria-label="Operasyon özeti">
                      {officeStats.map((stat) => (
                        <div className="stat-card" key={stat.label}>
                          <dt>{stat.label}</dt>
                          <dd>
                            {numberFormat.format(stat.value)}{' '}
                            {stat.unit && <span className="stat-unit">{stat.unit}</span>}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <section className="orders-panel">
                      <div className="panel-heading">
                        <h2>Aktif Sevkiyatlar</h2>
                        <Link to="/sevkiyat">Tümünü Gör</Link>
                      </div>
                      <DispatchTable jobs={activeJobs.slice(0, 5)} />
                    </section>
                    <OrdersPanel orders={todayOrders} />
                  </>
                }
              />
              <Route path="/talepler" element={<OrdersListPage data={data} />} />
              <Route
                path="/talepler/yeni"
                element={
                  <NewOrderPage
                    customers={customers.filter((customer) => customer.active !== false)}
                    vehicles={available}
                    drivers={drivers}
                    fleet={data.vehicles
                      .filter((vehicle) => vehicle.active)
                      .map((vehicle) => ({ vehicle, status: vehicleStatus(data, vehicle) }))}
                    onCreateOrder={(order) => commit(createOrder(data, order))}
                  />
                }
              />
              <Route
                path="/talepler/:orderNumber"
                element={
                  <OrderDetailsPage
                    data={data}
                    onChange={commit}
                    onCancelOrder={(number, reason) => commit(cancelOrder(data, number, reason))}
                    onUpdateOrder={updateOrder}
                  />
                }
              />
              <Route
                path="/musteriler"
                element={
                  <CustomersPage
                    customers={customers}
                    onAddCustomer={addCustomer}
                    onUpdateCustomer={updateCustomer}
                  />
                }
              />
              <Route path="/araclar" element={<VehiclesPage data={data} onChange={commit} />} />
              <Route path="/soforler" element={<DriversPage data={data} onChange={commit} />} />
              <Route path="/arizalar" element={<BreakdownsPage data={data} onChange={commit} />} />
              <Route path="/sevkiyat" element={<DispatchPage data={data} />} />
              <Route
                path="*"
                element={
                  <>
                    <h1>Sayfa bulunamadı</h1>
                    <Link to="/">Genel Bakış’a dön</Link>
                  </>
                }
              />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  )
}
function OrdersListPage({ data }: { data: OfficeData }) {
  const { orders } = data
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const searchText = query.trim().toLocaleLowerCase('tr-TR')

  const filteredOrders = orders.filter((order) => {
    const searchableFields = [order.number, order.customer, order.concrete]

    if ('details' in order && order.details) {
      searchableFields.push(order.details.mixer, order.details.pump)
    }

    searchableFields.push(
      ...data.jobs.filter((job) => job.orderNumber === order.number).map((job) => job.plateNumber),
    )

    const matchesSearch = searchableFields.some((field) =>
      field.toLocaleLowerCase('tr-TR').includes(searchText),
    )
    const matchesStatus = status === '' || order.status === status

    return matchesSearch && matchesStatus
  })

  const pageSize = 5
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const startIndex = (currentPage - 1) * pageSize
  const visibleOrders = filteredOrders.slice(startIndex, startIndex + pageSize)

  return (
    <>
      <div className="page-heading">
        <h1>Sevkiyat Talepleri</h1>
        <Link className="order-submit action-link" to="/talepler/yeni">
          + Yeni Talep
        </Link>
      </div>

      <div className="orders-filters">
        <label className="order-field">
          Talep Ara
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder="Talep no, müşteri, beton sınıfı veya plaka"
          />
        </label>

        <label className="order-field">
          Durum
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setPage(1)
            }}
          >
            {' '}
            <option value="">Tüm Durumlar</option>
            {Object.entries(orderStatusLabels).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filteredOrders.length > 0 ? (
        <>
          <OrdersPanel orders={visibleOrders} title="Talep Listesi" />

          <div className="order-form-actions" aria-label="Talep sayfaları">
            <p role="status">
              {filteredOrders.length} talep · Sayfa {currentPage} / {pageCount}
            </p>

            <div>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Önceki
              </button>{' '}
              <button
                type="button"
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                Sonraki
              </button>
            </div>
          </div>
        </>
      ) : (
        <p role="status">Aramana uyan talep bulunamadı.</p>
      )}
    </>
  )
}

function OrdersPanel({
  orders,
  title = 'Bugünkü Talepler',
}: {
  orders: readonly OrderRow[]
  title?: string
}) {
  return (
    <section className="orders-panel" aria-labelledby="today-orders-title">
      <h2 id="today-orders-title">{title}</h2>

      <div className="orders-table-scroll">
        <table className="orders-table">
          <thead>
            <tr>
              <th scope="col">Talep No</th>
              <th scope="col">Müşteri</th>
              <th scope="col">Beton Sınıfı</th>
              <th scope="col">Miktar</th>
              <th scope="col">Teslim Saati</th>
              <th scope="col">Durum</th>
            </tr>
          </thead>

          <tbody>
            {!orders.length && (
              <tr>
                <td colSpan={6}>Gösterilecek talep yok.</td>
              </tr>
            )}
            {orders.map((order) => (
              <tr key={order.number}>
                <th scope="row">
                  <Link to={`/talepler/${order.number}`}>{order.number}</Link>
                </th>
                <td>{order.customer}</td>
                <td>{order.concrete}</td>
                <td>{numberFormat.format(order.quantity)} m³</td>
                <td>{order.time}</td>
                <td>
                  <span className={`order-status order-status--${order.status}`}>
                    {orderStatusLabels[order.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
function OrderDetailsPage({
  data,
  onChange,
  onCancelOrder,
  onUpdateOrder,
}: {
  data: OfficeData
  onChange: (data: OfficeData) => void
  onCancelOrder: (orderNumber: string, reason: string) => void
  onUpdateOrder: (orderNumber: string, edits: OrderEdits) => void
}) {
  const [reason, setReason] = useState('')
  const { orderNumber } = useParams()
  const order = data.orders.find((item) => item.number === orderNumber)

  if (!order) {
    return (
      <>
        <h1>Talep bulunamadı</h1>
        <Link to="/talepler">Taleplere Dön</Link>
      </>
    )
  }

  const details = order.details
  const editable = order.status !== 'CANCELLED' && order.status !== 'COMPLETED'

  return (
    <>
      <Link to="/talepler">← Taleplere Dön</Link>
      <h1>Talep Detayı</h1>
      <p className="detail-status">
        {order.number}{' '}
        <span className={`order-status state-${order.status}`}>{orderStatusLabels[order.status]}</span>
      </p>

      <dl className="order-preview-details">
        <dt>Müşteri</dt>
        <dd>{order.customer}</dd>

        <dt>Beton sınıfı</dt>
        <dd>{order.concrete}</dd>

        <dt>Sipariş miktarı</dt>
        <dd>{numberFormat.format(order.quantity)} m³</dd>

        <dt>Teslim zamanı</dt>
        <dd>{details ? `${details.date} · ${order.time}` : order.time}</dd>

        {details && (
          <>
            <dt>Teslimat adresi</dt>
            <dd>{details.address}</dd>

            <dt>Enlem / Boylam</dt>
            <dd>{details.coordinates}</dd>

            <dt>Yetkili kişi</dt>
            <dd>{details.contactName || 'Belirtilmedi'}</dd>

            <dt>Telefon</dt>
            <dd>{details.phone || 'Belirtilmedi'}</dd>

            <dt>Hizmet tipi</dt>
            <dd>{details.service}</dd>

            <dt>Açıklama</dt>
            <dd>{details.notes || 'Belirtilmedi'}</dd>
          </>
        )}
      </dl>
      {details && editable && (
        <OrderEditForm
          key={`edit-${order.number}`}
          details={details}
          onSave={(edits) => onUpdateOrder(order.number, edits)}
        />
      )}
      {'cancelReason' in order && order.cancelReason && <p>İptal nedeni: {order.cancelReason}</p>}

      {details && editable && (
        <details className="order-form-card vehicle-assignment">
          <summary>Talebi İptal Et</summary>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              const trimmedReason = reason.trim()
              if (trimmedReason) {
                onCancelOrder(order.number, trimmedReason)
                setReason('')
              }
            }}
          >
            <label className="order-field">
              İptal nedeni
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                rows={3}
                required
              />
            </label>

            <div className="order-form-actions">
              <button className="danger-button" type="submit" disabled={!reason.trim()}>
                İptali Onayla
              </button>
            </div>
          </form>
        </details>
      )}
      <JobsPanel key={`jobs-${order.number}`} data={data} order={order} onChange={onChange} />
    </>
  )
}
