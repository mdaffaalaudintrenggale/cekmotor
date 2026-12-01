import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import type { LatLng } from '../lib/types'

const DEFAULT_CENTER: LatLng = [-6.2615, 106.8106]
const TILE_BASE =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'

export interface LivePosition {
  lat: number
  lng: number
  accuracy?: number | null
}

function liveIcon(recording: boolean): L.DivIcon {
  return L.divIcon({
    className: `live-marker${recording ? ' recording' : ''}`,
    html: '<span class="lm-pulse"></span><span class="lm-dot"></span>',
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
}

function pinIcon(kind: 'start' | 'end'): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<span class="${kind}-marker">${kind === 'start' ? 'A' : 'B'}</span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

export function MapView({
  position,
  route,
  recording = false,
  follow = false,
  fit = false,
  showControls = false,
  start,
  end,
  onUserMove,
}: {
  position?: LivePosition | null
  route?: LatLng[]
  recording?: boolean
  follow?: boolean
  fit?: boolean
  showControls?: boolean
  start?: LatLng | null
  end?: LatLng | null
  onUserMove?: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const accuracyRef = useRef<L.Circle | null>(null)
  const lineRef = useRef<L.Polyline | null>(null)
  const casingRef = useRef<L.Polyline | null>(null)
  const startRef = useRef<L.Marker | null>(null)
  const endRef = useRef<L.Marker | null>(null)
  const positionRef = useRef<LivePosition | null>(null)
  const userMoveRef = useRef(onUserMove)
  const centeredRef = useRef(false)

  positionRef.current = position ?? null
  userMoveRef.current = onUserMove

  useEffect(() => {
    const node = containerRef.current
    if (!node || mapRef.current) return

    const map = L.map(node, {
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
      minZoom: 3,
      maxZoom: 19,
    })

    L.tileLayer(TILE_BASE, {
      maxNativeZoom: 16,
      maxZoom: 19,
      attribution:
        'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, DeLorme, NAVTEQ',
    }).addTo(map)

    const initial = positionRef.current
    map.setView(initial ? [initial.lat, initial.lng] : DEFAULT_CENTER, initial ? 16 : 13)
    centeredRef.current = Boolean(initial)

    const handleMove = () => userMoveRef.current?.()
    map.on('dragstart', handleMove)

    const resize = new ResizeObserver(() => map.invalidateSize())
    resize.observe(node)
    const timer = window.setTimeout(() => map.invalidateSize(), 120)

    mapRef.current = map

    return () => {
      window.clearTimeout(timer)
      resize.disconnect()
      map.off('dragstart', handleMove)
      map.remove()
      mapRef.current = null
      markerRef.current = null
      accuracyRef.current = null
      lineRef.current = null
      casingRef.current = null
      startRef.current = null
      endRef.current = null
      centeredRef.current = false
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !position) return
    const latlng: LatLng = [position.lat, position.lng]

    if (!markerRef.current) {
      markerRef.current = L.marker(latlng, {
        icon: liveIcon(recording),
        zIndexOffset: 1000,
        interactive: false,
      }).addTo(map)
    } else {
      markerRef.current.setLatLng(latlng)
      markerRef.current.setIcon(liveIcon(recording))
    }

    if (position.accuracy && position.accuracy > 0) {
      if (!accuracyRef.current) {
        accuracyRef.current = L.circle(latlng, {
          radius: position.accuracy,
          color: '#c8f751',
          weight: 1,
          opacity: 0.3,
          fillColor: '#c8f751',
          fillOpacity: 0.06,
          interactive: false,
        }).addTo(map)
      } else {
        accuracyRef.current.setLatLng(latlng)
        accuracyRef.current.setRadius(position.accuracy)
      }
    }

    if (follow) {
      map.setView(latlng, Math.max(map.getZoom(), 16), { animate: true })
      centeredRef.current = true
    } else if (!centeredRef.current) {
      centeredRef.current = true
      map.setView(latlng, 16)
    }
  }, [position, recording, follow])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const coords = route ?? []

    if (!casingRef.current) {
      casingRef.current = L.polyline(coords, {
        color: '#060a10',
        weight: 9,
        opacity: 0.85,
        lineJoin: 'round',
        interactive: false,
      }).addTo(map)
    } else {
      casingRef.current.setLatLngs(coords)
    }

    if (!lineRef.current) {
      lineRef.current = L.polyline(coords, {
        color: '#c8f751',
        weight: 4.5,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false,
      }).addTo(map)
    } else {
      lineRef.current.setLatLngs(coords)
    }

    if (fit && coords.length > 1) {
      map.fitBounds(L.latLngBounds(coords), { padding: [38, 38], maxZoom: 16 })
    }
  }, [route, fit])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (start) {
      if (!startRef.current) {
        startRef.current = L.marker(start, { icon: pinIcon('start'), interactive: false }).addTo(map)
      } else {
        startRef.current.setLatLng(start)
      }
    } else if (startRef.current) {
      startRef.current.remove()
      startRef.current = null
    }

    if (end) {
      if (!endRef.current) {
        endRef.current = L.marker(end, { icon: pinIcon('end'), interactive: false }).addTo(map)
      } else {
        endRef.current.setLatLng(end)
      }
    } else if (endRef.current) {
      endRef.current.remove()
      endRef.current = null
    }
  }, [start, end])

  return (
    <>
      <div className="map-el" ref={containerRef} />
      {showControls && (
        <div className="map-controls">
          <button
            type="button"
            className="map-btn"
            aria-label="Perbesar peta"
            onClick={() => mapRef.current?.zoomIn()}
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            className="map-btn"
            aria-label="Perkecil peta"
            onClick={() => mapRef.current?.zoomOut()}
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            className="map-btn"
            aria-label="Fokus ke lokasi saya"
            onClick={() => {
              const current = positionRef.current
              if (current) {
                mapRef.current?.flyTo([current.lat, current.lng], 17, { duration: 0.6 })
              }
            }}
          >
            <LocateFixed size={16} />
          </button>
        </div>
      )}
    </>
  )
}
