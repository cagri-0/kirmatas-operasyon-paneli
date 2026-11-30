import { useEffect, useState } from 'react'
import type { LatLngTuple } from 'leaflet'
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

function MapClick({ onPick }: { onPick: (latitude: number, longitude: number) => void }) {
  useMapEvents({
    click({ latlng }) {
      onPick(latlng.lat, latlng.lng)
    },
  })

  return null
}

const konya: LatLngTuple = [37.8746, 32.4932]
const addressSearchUrl = import.meta.env.VITE_ADDRESS_SEARCH_URL || 'https://photon.komoot.io/api/'

type AddressMatch = { label: string; point: LatLngTuple }
type PhotonResult = {
  features: {
    geometry: { coordinates: [number, number] }
    properties: {
      name?: string
      street?: string
      housenumber?: string
      district?: string
      locality?: string
      city?: string
      county?: string
      state?: string
    }
  }[]
}

async function searchAddresses(query: string, signal: AbortSignal) {
  const url = new URL(addressSearchUrl, window.location.origin)
  const [lat, lon] = konya
  for (const [key, value] of Object.entries({
    q: query,
    limit: '8',
    countrycode: 'TR',
    lat: String(lat),
    lon: String(lon),
    zoom: '10',
  })) {
    url.searchParams.set(key, value)
  }
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('Adres araması başarısız oldu.')
  const data: PhotonResult = await response.json()
  const matches = new Map<string, AddressMatch>()
  for (const feature of data.features) {
    const [longitude, latitude] = feature.geometry.coordinates
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue
    const { name, street, housenumber, district, locality, city, county, state } =
      feature.properties
    const road = [street || name, housenumber].filter(Boolean).join(' ')
    const label = [
      ...new Set([
        name === street || !street ? undefined : name,
        road,
        locality,
        district,
        city,
        county,
        state,
      ]),
    ]
      .filter(Boolean)
      .join(', ')
    if (label && !matches.has(label)) matches.set(label, { label, point: [latitude, longitude] })
  }
  return [...matches.values()]
}

function SearchMapCenter({ point }: { point: LatLngTuple | null }) {
  const map = useMap()
  useEffect(() => {
    if (point) map.setView(point, 16)
  }, [map, point])
  return null
}

export default function DeliveryLocationCard({
  initial,
}: {
  initial?: { address: string; latitude: number; longitude: number }
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [address, setAddress] = useState(initial?.address ?? '')
  const [search, setSearch] = useState('')
  const [result, setResult] = useState<{
    query: string
    matches: AddressMatch[]
    error: boolean
  } | null>(null)
  const [searchPoint, setSearchPoint] = useState<LatLngTuple | null>(null)
  const [latitude, setLatitude] = useState(initial ? String(initial.latitude) : '')
  const [longitude, setLongitude] = useState(initial ? String(initial.longitude) : '')

  const query = search.trim()
  const currentResult = result?.query === query ? result : null
  useEffect(() => {
    if (query.length < 3) return
    const controller = new AbortController()
    const delay = window.setTimeout(async () => {
      try {
        const matches = await searchAddresses(
          query,
          AbortSignal.any([controller.signal, AbortSignal.timeout(7000)]),
        )
        if (!controller.signal.aborted) setResult({ query, matches, error: false })
      } catch {
        if (!controller.signal.aborted) setResult({ query, matches: [], error: true })
      }
    }, 450)
    return () => {
      clearTimeout(delay)
      controller.abort()
    }
  }, [query])

  const lat = Number(latitude)
  const lng = Number(longitude)
  const hasValidPoint =
    latitude !== '' && longitude !== '' && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180

  const point: LatLngTuple | null = hasValidPoint ? [lat, lng] : null

  return (
    <section className="order-form-card" aria-labelledby="location-title">
      <h2 id="location-title">Teslimat Konumu</h2>

      <label className="order-field">
        Teslimat Adresi
        <input
          name="deliveryAddress"
          type="text"
          value={address}
          autoComplete="off"
          placeholder="Örn. Selçuklu, Konya"
          onChange={(event) => {
            const value = event.currentTarget.value
            setAddress(value)
            setSearch(value)
            if (value.trim() !== query) setResult(null)
            event.currentTarget.setCustomValidity(value.trim() ? '' : 'Teslimat adresini girin.')
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setSearch('')
          }}
          required
        />
      </label>
      {query.length >= 3 && (
        <>
          <p className="address-search-status" role="status">
            {currentResult?.error
              ? 'Adres aramasına ulaşılamadı. Adresi yazıp haritadan konumu seçebilirsiniz.'
              : currentResult
                ? currentResult.matches.length
                  ? 'Adres önerileri'
                  : 'Adres bulunamadı. İlçe veya şehir adı ekleyin.'
                : 'Adres aranıyor…'}
          </p>
          {currentResult && currentResult.matches.length > 0 && (
            <ul className="address-suggestions" aria-label="Adres önerileri">
              {currentResult.matches.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={() => {
                      setAddress(item.label)
                      setLatitude(item.point[0].toFixed(6))
                      setLongitude(item.point[1].toFixed(6))
                      setSearchPoint(item.point)
                      setSearch('')
                      setIsOpen(true)
                    }}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <details
        className="location-picker"
        open={isOpen}
        onToggle={(event) => setIsOpen(event.currentTarget.open)}
        onInvalid={(event) => {
          event.currentTarget.open = true
        }}
      >
        <summary>Konum Seç</summary>

        {isOpen && (
          <MapContainer
            className="delivery-map"
            center={point ?? konya}
            zoom={12}
            scrollWheelZoom={false}
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />

            <SearchMapCenter point={searchPoint} />
            <MapClick
              onPick={(pickedLatitude, pickedLongitude) => {
                setLatitude(pickedLatitude.toFixed(6))
                setLongitude(pickedLongitude.toFixed(6))
              }}
            />

            {point && <CircleMarker center={point} radius={8} color="#dc2626" />}
          </MapContainer>
        )}

        <label className="order-field">
          Enlem
          <input
            name="latitude"
            type="number"
            min={-90}
            max={90}
            step="any"
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
            required
          />
        </label>

        <label className="order-field">
          Boylam
          <input
            name="longitude"
            type="number"
            min={-180}
            max={180}
            step="any"
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
            required
          />
        </label>
      </details>
    </section>
  )
}
