import { useEffect, useState } from 'react'
import type { GebietsKarte } from './typen'

const puffer = new Map<string, Promise<GebietsKarte | null>>()

/**
 * Gebietsgrenzen eines Landes als fertige SVG-Pfade aus
 * /data/<ebene>-<land>.json (scripts/gemeinden-karte.mjs). Fehlt die Datei,
 * etwa die Gemeindeebene vor dem ersten VG250-Import, kommt null zurueck und
 * die Seite faellt auf die Kreise zurueck. `undefined` heisst: laedt noch.
 */
export function useGebietsKarte(land: string, ebene: 'kreis' | 'gemeinde'): GebietsKarte | null | undefined {
  const [karte, setKarte] = useState<GebietsKarte | null | undefined>(undefined)
  useEffect(() => {
    let weg = false
    const schluessel = `${ebene}-${land}`
    setKarte(undefined)
    let p = puffer.get(schluessel)
    if (!p) {
      p = fetch(`/data/${schluessel}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<GebietsKarte>) : null))
        .catch(() => null)
      puffer.set(schluessel, p)
    }
    p.then((k) => {
      if (weg) return
      if (k == null) puffer.delete(schluessel)
      setKarte(k)
    })
    return () => {
      weg = true
    }
  }, [land, ebene])
  return karte
}
