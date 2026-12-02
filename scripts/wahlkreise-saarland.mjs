#!/usr/bin/env node
// Wahlkreise der Landtagswahl Saarland aus den Kreisgrenzen (public/data/kreise.json).
// Die drei Wahlkreise bestehen aus ganzen Kreisen (Landeswahlgesetz Saarland
// § 6): I Saarbruecken = Regionalverband, II Saarlouis = Saarlouis + Merzig-
// Wadern, III Neunkirchen = Neunkirchen + St. Wendel + Saarpfalz-Kreis. Die
// Kreise werden ueber eine Topologie verschmolzen, damit keine Innenlinien
// bleiben. Ergebnis: public/data/wahlkreise-ltw-saarland-2027.geojson mit
// nr und name wie die anderen Wahlkreisdateien (ElectionCandidates).
//
// Braucht einmalig, ohne Eintrag in package.json:
//   npm i --no-save topojson-server topojson-client
//   node scripts/wahlkreise-saarland.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { topology } from 'topojson-server'
import { merge } from 'topojson-client'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const kreise = JSON.parse(readFileSync(join(wurzel, 'public/data/kreise.json'), 'utf8'))
const saar = kreise.features.filter((f) => String(f.properties.ags).startsWith('10'))
// Landtagswahl Saarland: drei Wahlkreise aus ganzen Kreisen (Landeswahlgesetz § 6)
const WK = [
  { nr: 1, name: 'Saarbrücken', kreise: ['10041'] },
  { nr: 2, name: 'Saarlouis', kreise: ['10044', '10042'] },
  { nr: 3, name: 'Neunkirchen', kreise: ['10043', '10046', '10045'] },
]
const topo = topology({ k: { type: 'FeatureCollection', features: saar } }, 1e6)
const rund = (x) => Math.round(x * 1e5) / 1e5
const features = WK.map((w) => {
  const geoms = topo.objects.k.geometries.filter((g) => w.kreise.includes(String(g.properties.ags)))
  const m = merge(topo, geoms)
  m.coordinates = m.coordinates.map((poly) => poly.map((ring) => ring.map(([x, y]) => [rund(x), rund(y)])))
  return { type: 'Feature', properties: { nr: w.nr, name: w.name, kreise: w.kreise }, geometry: m }
})
const aus = { type: 'FeatureCollection', features }
writeFileSync(join(wurzel, 'public/data/wahlkreise-ltw-saarland-2027.geojson'), JSON.stringify(aus))
for (const f of features) console.log(f.properties.nr, f.properties.name, f.geometry.type, f.geometry.coordinates.length, 'Teile', f.geometry.coordinates.map((p) => p.length + ' Ringe').join(','))
