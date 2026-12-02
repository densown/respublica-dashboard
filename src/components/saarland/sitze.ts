/**
 * Sitzverteilung fuer den saarlaendischen Landtag nach dem Hoechstzahlverfahren
 * d'Hondt (§ 39 Landeswahlgesetz Saarland): 51 Sitze, Sperrklausel 5 Prozent
 * der gueltigen Landesstimmen. Die 41 Wahlkreis- und 10 Landeslistensitze
 * aendern an der Gesamtzahl je Partei nichts, deshalb rechnet der Rechner nur
 * die Gesamtsitze.
 *
 * Rechenprobe Landtagswahl 2022 (Landeswahlleitung): SPD 43,5 %, CDU 28,5 %,
 * AfD 5,7 %, Gruene 4,995 %, FDP 4,8 %, Linke 2,6 % ergibt SPD 29, CDU 19,
 * AfD 3. Genau das liefert dhondt() mit diesen Werten.
 */

export const LTW_SAARLAND = {
  slug: 'ltw-saarland-2027',
  sitze: 51,
  huerde: 5,
  datum: '2027-04-18',
  /** Amtliches Endergebnis 2022 in Prozent der Landesstimmen, fuer Vorbelegung und Rechenprobe. */
  ergebnis2022: { spd: 43.5, cdu_csu: 28.5, afd: 5.7, gruene: 4.995, fdp: 4.8, linke_pds: 2.6 } as Record<string, number>,
  sitze2022: { spd: 29, cdu_csu: 19, afd: 3 } as Record<string, number>,
} as const

export type Sitzverteilung = {
  /** Sitze je Partei, nur Parteien ueber der Huerde, absteigend. */
  sitze: { partei: string; sitze: number; anteil: number }[]
  /** Parteien unter der Huerde mit ihrem Anteil. */
  draussen: { partei: string; anteil: number }[]
  /** Summe der Anteile ueber der Huerde, also der Teil der Stimmen, der Sitze bekommt. */
  vertreten: number
  mehrheit: number
  gesamt: number
}

/**
 * d'Hondt: der Reihe nach bekommt den naechsten Sitz die Partei mit der
 * groessten Hoechstzahl Stimmen / (bisherige Sitze + 1). Bei gleicher
 * Hoechstzahl entscheidet im Gesetz das Los; hier gewinnt die groessere
 * Partei, damit das Ergebnis stabil bleibt.
 */
export function dhondt(anteile: Record<string, number>, gesamt = LTW_SAARLAND.sitze, huerde = LTW_SAARLAND.huerde): Sitzverteilung {
  const drin = Object.entries(anteile)
    .filter(([p, v]) => p !== 'other' && Number.isFinite(v) && v >= huerde)
    .sort((a, b) => b[1] - a[1])
  const draussen = Object.entries(anteile)
    .filter(([p, v]) => p !== 'other' && Number.isFinite(v) && v > 0 && v < huerde)
    .sort((a, b) => b[1] - a[1])
    .map(([partei, anteil]) => ({ partei, anteil }))
  const sitze = new Map<string, number>(drin.map(([p]) => [p, 0]))
  if (drin.length) {
    for (let s = 0; s < gesamt; s += 1) {
      let beste: string | null = null
      let hoechst = -1
      for (const [p, v] of drin) {
        const q = v / ((sitze.get(p) ?? 0) + 1)
        if (q > hoechst) {
          hoechst = q
          beste = p
        }
      }
      if (beste) sitze.set(beste, (sitze.get(beste) ?? 0) + 1)
    }
  }
  return {
    sitze: drin.map(([partei, anteil]) => ({ partei, sitze: sitze.get(partei) ?? 0, anteil })),
    draussen,
    vertreten: drin.reduce((a, [, v]) => a + v, 0),
    mehrheit: Math.floor(gesamt / 2) + 1,
    gesamt,
  }
}

/** Summe aller eingegebenen Anteile; ueber 100 ist eine Eingabe, die der Rechner anzeigt, aber nicht verbietet. */
export function summe(anteile: Record<string, number>): number {
  return Object.values(anteile).reduce((a, v) => a + (Number.isFinite(v) ? v : 0), 0)
}
