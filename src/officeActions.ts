import {
  assignmentLocked,
  availableVehicles,
  driverVehicle,
  event,
  isActive,
  makeJob,
  nextId,
  quantities,
  statusFor,
  type Job,
  type OfficeData,
  type OrderRow,
} from './operations'
import type { Driver, Vehicle } from './vehicles'

export function saveJobs(
  data: OfficeData,
  jobs: Job[],
  orderNumber: string,
  text: string,
): OfficeData {
  return {
    ...data,
    jobs,
    orders: data.orders.map((order) =>
      order.number === orderNumber
        ? {
            ...order,
            status: statusFor(
              order,
              jobs.filter((job) => job.orderNumber === orderNumber),
            ),
            history: [...(order.history ?? []), event(text)],
          }
        : order,
    ),
  }
}

export function assignJob(
  data: OfficeData,
  order: OrderRow,
  vehicleId: number,
  quantity: number,
  replaceId?: string,
): OfficeData {
  if (order.status === 'CANCELLED' || order.status === 'COMPLETED')
    throw new Error('Kapalı talebe araç atanamaz.')
  const vehicle = availableVehicles(data).find((item) => item.id === vehicleId)
  if (!vehicle) throw new Error('Araç veya şoför artık müsait değil.')
  const existing = data.jobs.find((job) => job.id === replaceId && job.orderNumber === order.number)
  if (
    replaceId &&
    (!existing || existing.status !== 'ASSIGNED' || existing.type !== vehicle.type)
  ) {
    throw new Error('Yalnızca başlamamış görev aynı tipte bir araca aktarılabilir.')
  }
  const orderJobs = data.jobs.filter(
    (job) => job.orderNumber === order.number && job.id !== replaceId,
  )
  if (vehicle.type === 'MIXER') {
    const limit = Math.min(vehicle.capacity, quantities(order, orderJobs).unallocated)
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > limit) {
      throw new Error(`Sefer miktarı sıfırdan büyük ve en fazla ${limit} m³ olmalı.`)
    }
  } else if (
    order.details?.serviceType !== 'MIXER_AND_PUMP' ||
    orderJobs.some((job) => job.type === 'PUMP' && isActive(job))
  ) {
    throw new Error('Bu talebe yeni pompa görevi atanamaz.')
  }

  const job = makeJob(data, order.number, vehicle, vehicle.type === 'MIXER' ? quantity : 0)
  const jobs = existing
    ? data.jobs.map((item) =>
        item.id === existing.id
          ? {
              ...item,
              status: 'CANCELLED' as const,
              history: [...item.history, event(`Görev ${vehicle.plateNumber} aracına aktarıldı.`)],
            }
          : item,
      )
    : data.jobs
  return saveJobs(
    data,
    [...jobs, job],
    order.number,
    `${vehicle.plateNumber} aracı ${existing ? 'yeniden atandı' : 'atandı'}.`,
  )
}

export function createOrder(data: OfficeData, order: OrderRow): OfficeData {
  let next: OfficeData = {
    ...data,
    orders: [{ ...order, history: [event('Talep oluşturuldu.')] }, ...data.orders],
  }
  if (order.details?.mixerId)
    next = assignJob(next, order, order.details.mixerId, Number(order.details.plannedQuantity))
  if (order.details?.pumpId) next = assignJob(next, order, order.details.pumpId, 0)
  return next
}

export function cancelOrder(data: OfficeData, orderNumber: string, reason: string): OfficeData {
  const order = data.orders.find((item) => item.number === orderNumber)
  if (!reason.trim() || !order || order.status === 'CANCELLED' || order.status === 'COMPLETED')
    return data
  return {
    ...data,
    orders: data.orders.map((item) =>
      item.number === orderNumber
        ? {
            ...item,
            status: 'CANCELLED',
            cancelReason: reason,
            history: [...(item.history ?? []), event(`Talep iptal edildi. ${reason}`)],
          }
        : item,
    ),
    jobs: data.jobs.map((job) =>
      job.orderNumber === orderNumber &&
      (job.status === 'ASSIGNED' ||
        (job.status === 'INTERRUPTED' && job.previousStatus === 'ASSIGNED'))
        ? {
            ...job,
            status: 'CANCELLED',
            history: [...job.history, event('Talep iptal edildiği için görev iptal edildi.')],
          }
        : job,
    ),
  }
}

export function reviseQuantity(
  data: OfficeData,
  order: OrderRow,
  quantity: number,
  reason: string,
): OfficeData {
  const jobs = data.jobs.filter((job) => job.orderNumber === order.number)
  const { delivered, allocated } = quantities(order, jobs)
  if (
    !Number.isFinite(quantity) ||
    quantity <= 0 ||
    quantity + 1e-9 < delivered + allocated ||
    !reason.trim()
  ) {
    throw new Error(
      'Yeni miktar pozitif olmalı ve teslim edilen ile açık planların toplamından az olamaz. Neden zorunludur.',
    )
  }
  const updated = { ...order, quantity, details: order.details && { ...order.details, quantity } }
  return {
    ...data,
    orders: data.orders.map((item) =>
      item.number === order.number
        ? {
            ...updated,
            status: statusFor(updated, jobs),
            history: [
              ...(order.history ?? []),
              event(`Miktar ${order.quantity} → ${quantity} m³. ${reason}`),
            ],
          }
        : item,
    ),
  }
}

export function reportBreakdown(
  data: OfficeData,
  vehicleId: number,
  description: string,
): OfficeData {
  const affectedOrders = new Set<string>()
  const jobs = data.jobs.map<Job>((job) => {
    if (job.vehicleId !== vehicleId || !isActive(job) || job.status === 'INTERRUPTED') return job
    affectedOrders.add(job.orderNumber)
    return {
      ...job,
      status: 'INTERRUPTED',
      previousStatus: job.status,
      history: [...job.history, event(`Araç arızası: ${description}`)],
    }
  })
  let next: OfficeData = {
    ...data,
    jobs,
    breakdowns: [
      {
        id: crypto.randomUUID(),
        vehicleId,
        description,
        status: 'REPORTED',
        reportedAt: new Date().toISOString(),
      },
      ...data.breakdowns,
    ],
  }
  for (const orderNumber of affectedOrders) {
    next = saveJobs(
      next,
      jobs,
      orderNumber,
      `Araç arızası nedeniyle görev kesintiye uğradı. ${description}`,
    )
  }
  return next
}

export function setVehicleDriver(
  data: OfficeData,
  vehicleId: number,
  driverId: number | null,
): OfficeData {
  const target = data.vehicles.find((vehicle) => vehicle.id === vehicleId)
  if (!target) throw new Error('Araç bulunamadı.')
  if (target.driverId === driverId) return data
  const previousVehicle = driverId === null ? undefined : driverVehicle(data, driverId)
  if (
    driverId !== null &&
    !data.drivers.some((driver) => driver.id === driverId && driver.active)
  ) {
    throw new Error('Aktif bir şoför seçin.')
  }
  if (
    assignmentLocked(data, target.driverId, vehicleId) ||
    assignmentLocked(data, driverId, previousVehicle?.id)
  ) {
    throw new Error('Aktif görevi olan araç veya şoförün ataması değiştirilemez.')
  }
  return {
    ...data,
    vehicles: data.vehicles.map((vehicle) => {
      if (vehicle.id === vehicleId) return { ...vehicle, driverId }
      if (driverId !== null && vehicle.driverId === driverId) return { ...vehicle, driverId: null }
      return vehicle
    }),
  }
}

export function saveVehicle(data: OfficeData, vehicle: Vehicle): OfficeData {
  const existing = data.vehicles.find((item) => item.id === vehicle.id)
  if (
    vehicle.type === 'MIXER' &&
    data.jobs.some(
      (job) =>
        job.vehicleId === vehicle.id && isActive(job) && job.plannedQuantity > vehicle.capacity,
    )
  ) {
    throw new Error('Kapasite aktif seferin planlanan miktarından az olamaz.')
  }
  const updated = { ...vehicle, driverId: existing?.driverId ?? null }
  return setVehicleDriver(
    {
      ...data,
      vehicles: existing
        ? data.vehicles.map((item) => (item.id === vehicle.id ? updated : item))
        : [...data.vehicles, updated],
    },
    vehicle.id,
    vehicle.driverId,
  )
}

export function saveDriver(
  data: OfficeData,
  driver: Omit<Driver, 'id'>,
  driverId: number | null,
  vehicleId: number | null,
): OfficeData {
  const id =
    driverId ?? nextId([...data.drivers, ...data.jobs.map((job) => ({ id: job.driverId }))])
  const previousVehicle = driverVehicle(data, id)
  if (
    assignmentLocked(data, id, previousVehicle?.id) &&
    (!driver.active || (previousVehicle?.id ?? null) !== vehicleId)
  ) {
    throw new Error('Aktif görev bitene kadar şoförün aracı veya aktif durumu değiştirilemez.')
  }
  if (vehicleId !== null && !driver.active) {
    throw new Error('Araç atamak için şoförü aktif olarak kaydedin.')
  }
  const updated = { ...driver, id }
  const next = {
    ...data,
    drivers:
      driverId === null
        ? [...data.drivers, updated]
        : data.drivers.map((item) => (item.id === id ? updated : item)),
  }
  if (vehicleId !== null) return setVehicleDriver(next, vehicleId, id)
  return previousVehicle ? setVehicleDriver(next, previousVehicle.id, null) : next
}

export function deleteDriver(data: OfficeData, driverId: number): OfficeData {
  if (assignmentLocked(data, driverId, driverVehicle(data, driverId)?.id)) {
    throw new Error('Aktif görevi olan şoför silinemez.')
  }
  return {
    ...data,
    drivers: data.drivers.filter((driver) => driver.id !== driverId),
    vehicles: data.vehicles.map((vehicle) =>
      vehicle.driverId === driverId ? { ...vehicle, driverId: null } : vehicle,
    ),
  }
}

export function closeBreakdown(
  data: OfficeData,
  breakdownId: string,
  decision: string,
): OfficeData {
  return {
    ...data,
    breakdowns: data.breakdowns.map((fault) =>
      fault.id === breakdownId && fault.status !== 'CLOSED'
        ? { ...fault, status: 'CLOSED', decision }
        : fault,
    ),
  }
}
