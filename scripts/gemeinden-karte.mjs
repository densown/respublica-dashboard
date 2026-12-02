#!/usr/bin/env node
// Erzeugt die Gebietskarte eines Bundeslands als fertige SVG-Pfade, Muster
// Europakarte (scripts/europa-karte.mjs):
//
//   node scripts/gemeinden-karte.mjs --land 10 --ebene kreis
//   node scripts/gemeinden-karte.mjs --land 10 --ebene gemeinde --quelle /pfad/gemeinden-10.geojson
//   ... --ziel dist/data/gemeinde-10.json      (anderer Zielpfad, etwa beim Deploy)
//
// Ebene kreis liest public/data/kreise.json (liegt im Repo). Ebene gemeinde
// braucht die Gemeindegrenzen aus VG250, die respublica-api mit
// scripts/import_regionen.py --karte 10 als gemeinden-10.geojson schreibt.
// Ergebnis: public/data/<ebene>-<land>.json mit Pfad, Mittelpunkt und
// Flaechenanteil je Gebiet, dazu die Kreisgrenzen als Rahmen. So braucht die
// Seite zur Laufzeit keine Kartenbibliothek. Koordinaten in WGS84 (lon, lat).
//
// Die Kreiskarten liegen im Repo. Die Gemeindekarten entstehen beim Deploy
// auf dem Server aus den GeoJSON-Dateien des Imports (deploy/autodeploy.sh,
// KARTEN_DIR), weil die Grenzen dort erzeugt werden und je Land gut 100 KB
// wiegen.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { geoArea, geoConicConformal, geoPath } from 'd3-geo'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const wert = (name, vorgabe) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : vorgabe
}
const land = wert('land', '10')
const ebene = wert('ebene', 'kreis')
if (!/^(0[1-9]|1[0-6])$/.test(land) || !['kreis', 'gemeinde'].includes(ebene)) {
  console.error('--land zweistellig (01 bis 16), --ebene kreis oder gemeinde')
  process.exit(1)
}
const kreiseDatei = join(wurzel, 'public/data/kreise.json')
const quelle = resolve(wert('quelle', ebene === 'kreis' ? kreiseDatei : join(wurzel, `../respublica-api/data/karten/gemeinden-${land}.geojson`)))
if (!existsSync(quelle)) {
  console.error(`Quelle fehlt: ${quelle}`)
  process.exit(1)
}

const BREITE = 1000

// Eigenschaften der beiden Quellformate auf einen Nenner bringen
function eigenschaften(f) {
  const p = f.properties ?? {}
  const ags = String(p.ags ?? p.AGS ?? '')
  return {
    ags,
    name: String(p.name ?? p.GEN ?? ''),
    typ: p.typ ?? p.districtType ?? p.BEZ ?? null,
    kreis: p.kreis ?? (ags.length >= 5 ? ags.slice(0, 5) : null),
  }
}

// Ringe, die falsch herum laufen, liest d3 als "alles ausser dem Gebiet"
function richten(geometrie) {
  const teile = geometrie.type === 'MultiPolygon' ? geometrie.coordinates : [geometrie.coordinates]
  const gut = teile.map((ringe) =>
    geoArea({ type: 'Polygon', coordinates: ringe }) > 2 * Math.PI ? ringe.map((r) => [...r].reverse()) : ringe,
  )
  return { type: 'MultiPolygon', coordinates: gut }
}

function lesen(pfad) {
  const daten = JSON.parse(readFileSync(pfad, 'utf8'))
  return (daten.features ?? [])
    .filter((f) => f.geometry && eigenschaften(f).ags.startsWith(land))
    .map((f) => ({ type: 'Feature', properties: eigenschaften(f), geometry: richten(f.geometry) }))
}

const gebiete = lesen(quelle)
if (!gebiete.length) {
  console.error(`Keine Gebiete fuer Land ${land} in ${quelle}`)
  process.exit(1)
}
const kreise = ebene === 'kreis' ? gebiete : lesen(kreiseDatei)
const sammlung = { type: 'FeatureCollection', features: gebiete }

// Kegelprojektion, auf das Land eingestellt: Mittelmeridian und Parallelen aus der Ausdehnung
const grenzen = geoPath().bounds(sammlung)
const mitteLon = (grenzen[0][0] + grenzen[1][0]) / 2
const [latS, latN] = [grenzen[0][1], grenzen[1][1]]
const projektion = geoConicConformal()
  .parallels([latS + (latN - latS) / 4, latN - (latN - latS) / 4])
  .rotate([-mitteLon, 0])
projektion.fitWidth(BREITE, sammlung)
const [[, y0], [, y1]] = geoPath(projektion).bounds(sammlung)
const HOEHE = Math.round(y1 - y0)
const pfad = geoPath(projektion).digits(1)

function eintrag(f) {
  const d = pfad(f)
  if (!d) return null
  // Mittelpunkt des groessten Teils, nicht einer Exklave
  let bester = null
  for (const t of f.geometry.coordinates) {
    const g = { type: 'Polygon', coordinates: t }
    const sichtbar = pfad.area(g)
    if (sichtbar > 0 && (!bester || sichtbar > bester.flaeche)) bester = { flaeche: sichtbar, g }
  }
  if (!bester) return null
  const [cx, cy] = pfad.centroid(bester.g)
  return {
    ...f.properties,
    d,
    x: +(cx / BREITE).toFixed(4),
    y: +(cy / HOEHE).toFixed(4),
    flaeche: +(pfad.area(f) / (BREITE * HOEHE)).toFixed(5),
  }
}

const aus = {
  land,
  ebene,
  breite: BREITE,
  hoehe: HOEHE,
  gebiete: gebiete.map(eintrag).filter(Boolean).sort((a, b) => a.ags.localeCompare(b.ags)),
  kreise: kreise
    .map((f) => ({ ags: f.properties.ags, name: f.properties.name, d: pfad(f) }))
    .filter((k) => k.d)
    .sort((a, b) => a.ags.localeCompare(b.ags)),
}
const ziel = resolve(wert('ziel', join(wurzel, `public/data/${ebene}-${land}.json`)))
mkdirSync(dirname(ziel), { recursive: true })
writeFileSync(ziel, JSON.stringify(aus))
console.log(`${aus.gebiete.length} Gebiete (${ebene}), ${aus.kreise.length} Kreise, ${BREITE} x ${HOEHE}, ${(readFileSync(ziel).length / 1024).toFixed(0)} KB -> ${ziel}`)
