export type Customer = {
  id: number
  name: string
  phone?: string
  contactName?: string
  address?: string
  notes?: string
  active?: boolean
}
export type CustomerFields = Omit<Customer, 'id'>

export const customers: Customer[] = [
  { id: 1, name: 'Demir İnşaat A.Ş.' },
  { id: 2, name: 'Kaya Yapı' },
  { id: 3, name: 'Balkan Yapı' },
]
