import { customers, type Customer } from './customers'
import { initialDrivers, vehicles, type Driver, type Vehicle } from './vehicles'

export type OrderStatus =
  'CREATED' | 'PLANNED' | 'IN_PROGRESS' | 'PARTIALLY_DELIVERED' | 'COMPLETED' | 'CANCELLED'

export type OrderPreview = {
  customerId: number
  concreteTypeId: number
  customer: string
  concrete: string
  quantity: number
  time: string
  date: string
  serviceType: 'MIXER_ONLY' | 'MIXER_AND_PUMP'
  service: string
  address: string
  latitude: number
  longitude: number
  coordinates: string
  contactName: string
  phone: string
  mixerId: number | null
  pumpId: number | null
  mixer: string
  plannedQuantity: string
  pump: string
  notes: string
}

export type OrderRow = Pick<OrderPreview, 'customer' | 'concrete' | 'quantity' | 'time'> & {
  number: string
  status: OrderStatus
  details?: OrderPreview
  cancelReason?: string
  history?: HistoryEntry[]
}

export type HistoryEntry = { at: string; text: string }
export type JobStatus =
  | 'ASSIGNED'
  | 'AT_PLANT'
  | 'LOADED'
  | 'ON_THE_WAY'
  | 'AT_SITE'
  | 'DELIVERED'
  | 'PUMPING'
  | 'SERVICE_FINISHED'
  | 'RETURNING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'INTERRUPTED'
export type Job = {
  id: string
  orderNumber: string
  type: Vehicle['type']
  vehicleId: number
  plateNumber: string
  driverId: number
  driverName: string
  status: JobStatus
  previousStatus?: JobStatus
  plannedQuantity: number
  loadedQuantity?: number
  deliveredQuantity?: number
  deliveredAt?: string
  history: HistoryEntry[]
}

export type Breakdown = {
  id: string
  vehicleId: number
  description: string
  reportedAt: string
  status: 'REPORTED' | 'REPAIR_REPORTED' | 'CLOSED'
  repairNotes?: string
  decision?: string
}

export type OfficeData = {
  orders: OrderRow[]
  customers: Customer[]
  vehicles: Vehicle[]
  drivers: Driver[]
  jobs: Job[]
  breakdowns: Breakdown[]
}

export const orderStatusLabels: Record<OrderStatus, string> = {
  CREATED: 'Yeni Talep',
  PLANNED: 'Planlandı',
  IN_PROGRESS: 'Devam Ediyor',
  PARTIALLY_DELIVERED: 'Kısmi Teslimat',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal Edildi',
}

export const jobStatusLabels: Record<JobStatus, string> = {
  ASSIGNED: 'Atandı',
  AT_PLANT: 'Tesiste',
  LOADED: 'Yüklendi',
  ON_THE_WAY: 'Yolda',
  AT_SITE: 'Şantiyede',
  DELIVERED: 'Teslim Edildi',
  PUMPING: 'Pompalama',
  SERVICE_FINISHED: 'Pompalama Bitti',
  RETURNING: 'Dönüyor',
  COMPLETED: 'Tamamlandı',
  CANCELLED: 'İptal Edildi',
  INTERRUPTED: 'Kesintiye Uğradı',
}

export const vehicleStatusLabels = {
  AVAILABLE: 'Müsait',
  RESERVED: 'Ayrıldı',
  BUSY: 'Görevde',
  BROKEN: 'Arızalı',
  REPAIR_PENDING_APPROVAL: 'Onarım Onayı Bekliyor',
  INACTIVE: 'Pasif',
  UNASSIGNED: 'Şoför Atanmamış',
}

export function isActive(job: Job) {
  return job.status !== 'COMPLETED' && job.status !== 'CANCELLED'
}

export function driverVehicle(data: OfficeData, driverId: number) {
  return data.vehicles.find((vehicle) => vehicle.driverId === driverId)
}

export function assignmentLocked(data: OfficeData, driverId: number | null, vehicleId?: number) {
  return data.jobs.some(
    (job) => isActive(job) && (job.driverId === driverId || job.vehicleId === vehicleId),
  )
}

export function vehicleStatus(
  data: OfficeData,
  vehicle: Vehicle,
): keyof typeof vehicleStatusLabels {
  if (!vehicle.active) return 'INACTIVE'
  const faults = data.breakdowns.filter((fault) => fault.vehicleId === vehicle.id)
  if (faults.some((fault) => fault.status === 'REPORTED')) return 'BROKEN'
  if (faults.some((fault) => fault.status === 'REPAIR_REPORTED')) return 'REPAIR_PENDING_APPROVAL'
  const job = data.jobs.find((item) => item.vehicleId === vehicle.id && isActive(item))
  if (job) return job.status === 'ASSIGNED' ? 'RESERVED' : 'BUSY'
  if (!data.drivers.some((driver) => driver.id === vehicle.driverId && driver.active))
    return 'UNASSIGNED'
  if (data.jobs.some((item) => item.driverId === vehicle.driverId && isActive(item))) return 'BUSY'
  return 'AVAILABLE'
}

export function availableVehicles(data: OfficeData) {
  return data.vehicles.filter((vehicle) => vehicleStatus(data, vehicle) === 'AVAILABLE')
}

export function quantities(order: OrderRow, jobs: readonly Job[]) {
  const mixers = jobs.filter((job) => job.type === 'MIXER' && job.status !== 'CANCELLED')
  const delivered = mixers.reduce((total, job) => total + (job.deliveredQuantity ?? 0), 0)
  const allocated = mixers
    .filter((job) => isActive(job) && job.deliveredQuantity === undefined)
    .reduce((total, job) => total + job.plannedQuantity, 0)
  const remaining = Math.max(0, order.quantity - delivered)
  return {
    delivered,
    allocated,
    remaining,
    unallocated: Math.max(0, Number((remaining - allocated).toFixed(9))),
  }
}

export function statusFor(order: OrderRow, jobs: readonly Job[]): OrderStatus {
  if (order.status === 'CANCELLED') return 'CANCELLED'
  const current = jobs.filter((job) => job.status !== 'CANCELLED')
  if (!current.length) return 'CREATED'
  const { remaining, delivered } = quantities(order, current)
  const pumpDone =
    order.details?.serviceType !== 'MIXER_AND_PUMP' ||
    current.some((job) => job.type === 'PUMP' && job.status === 'COMPLETED')
  if (remaining <= 1e-9 && !current.some(isActive) && pumpDone) return 'COMPLETED'
  if (delivered > 0 && remaining > 1e-9) return 'PARTIALLY_DELIVERED'
  return current.every((job) => job.status === 'ASSIGNED') ? 'PLANNED' : 'IN_PROGRESS'
}

export function event(text: string): HistoryEntry {
  return { at: new Date().toISOString(), text }
}

export function field(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim()
}

export function nextId(items: readonly { id: number }[]) {
  return items.reduce((highest, item) => Math.max(highest, item.id), 0) + 1
}

export function dateKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export function makeJob(
  data: OfficeData,
  orderNumber: string,
  vehicle: Vehicle,
  plannedQuantity: number,
): Job {
  const driver = data.drivers.find((item) => item.id === vehicle.driverId)
  if (!driver) throw new Error('Atama için aktif şoför gerekli.')
  return {
    id: crypto.randomUUID(),
    orderNumber,
    type: vehicle.type,
    vehicleId: vehicle.id,
    plateNumber: vehicle.plateNumber,
    driverId: driver.id,
    driverName: driver.name,
    status: 'ASSIGNED',
    plannedQuantity,
    history: [event(`${vehicle.plateNumber} aracı atandı.`)],
  }
}

export function initialOfficeData(): OfficeData {
  const date = dateKey().split('-').reverse().join('.')
  const orders: OrderRow[] = [
    {
      number: 'TR-2026-0412',
      customer: customers[0].name,
      concrete: 'C30/37',
      quantity: 8,
      time: '09:30',
      status: 'CREATED',
    },
    {
      number: 'TR-2026-0413',
      customer: customers[1].name,
      concrete: 'C25/30',
      quantity: 10,
      time: '11:00',
      status: 'PLANNED',
    },
    {
      number: 'TR-2026-0414',
      customer: customers[2].name,
      concrete: 'C35/45',
      quantity: 12,
      time: '13:30',
      status: 'IN_PROGRESS',
    },
  ]
  orders.forEach((order, index) => {
    order.details = {
      customerId: customers[index].id,
      concreteTypeId: [2, 1, 3][index],
      customer: order.customer,
      concrete: order.concrete,
      quantity: order.quantity,
      time: order.time,
      date,
      serviceType: 'MIXER_ONLY',
      service: 'Mikser',
      address: 'Konya / Selçuklu',
      latitude: 37.8746,
      longitude: 32.4932,
      coordinates: '37.8746 / 32.4932',
      contactName: '',
      phone: '',
      mixerId: null,
      pumpId: null,
      mixer: 'Daha sonra atanacak',
      plannedQuantity: '',
      pump: 'Daha sonra atanacak',
      notes: '',
    }
    order.history = [event('Talep oluşturuldu.')]
  })
  const data: OfficeData = {
    customers,
    vehicles,
    drivers: initialDrivers,
    orders,
    jobs: [],
    breakdowns: [
      {
        id: 'demo-repair-1',
        vehicleId: 202,
        description: 'Hidrolik bağlantıda sızıntı',
        reportedAt: new Date().toISOString(),
        status: 'REPAIR_REPORTED',
        repairNotes: 'Bağlantı ve conta değiştirildi.',
      },
    ],
  }
  data.jobs = [
    makeJob(data, orders[1].number, vehicles[1], 8),
    {
      ...makeJob(data, orders[2].number, vehicles[2], 10),
      status: 'AT_PLANT',
      history: [event('Araç tesiste, yükleme bekliyor.')],
    },
  ]
  return data
}
