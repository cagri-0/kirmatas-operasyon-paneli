export type Driver = { id: number; name: string; phone: string; active: boolean }
export type Vehicle = {
  id: number
  plateNumber: string
  driverId: number | null
  active: boolean
} & ({ type: 'MIXER'; capacity: number } | { type: 'PUMP'; boomLength: number })

export const initialDrivers: Driver[] = [
  { id: 1, name: 'Ahmet Demir', phone: '', active: true },
  { id: 2, name: 'Mehmet Kaya', phone: '', active: true },
  { id: 3, name: 'İsmail Yılmaz', phone: '', active: true },
  { id: 4, name: 'Hasan Polat', phone: '', active: true },
  { id: 5, name: 'Ali Çetin', phone: '', active: true },
]

export const vehicles: Vehicle[] = [
  { id: 101, type: 'MIXER', plateNumber: '42 KRM 01', capacity: 8, driverId: 1, active: true },
  { id: 102, type: 'MIXER', plateNumber: '42 ABC 123', capacity: 8, driverId: 2, active: true },
  { id: 103, type: 'MIXER', plateNumber: '42 DEF 456', capacity: 10, driverId: 3, active: true },
  { id: 201, type: 'PUMP', plateNumber: '42 KRM 05', boomLength: 36, driverId: 4, active: true },
  { id: 202, type: 'PUMP', plateNumber: '42 KRM 06', boomLength: 42, driverId: 5, active: true },
]
