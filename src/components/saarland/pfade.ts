/** Adressen des Gemeindeatlas. Eine Stelle, damit Karte, Suche und Liste dieselben Links bauen. */
export const ATLAS = '/saarland'

export function gebietPfad(ags: string): string {
  if (ags.length === 5) return `${ATLAS}/kreis/${ags}`
  if (ags.length === 8) return `${ATLAS}/gemeinde/${ags}`
  return ATLAS
}
