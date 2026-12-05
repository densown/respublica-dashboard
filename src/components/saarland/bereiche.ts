import type { I18nKey } from '../../design-system/i18n'

/** Themen der Kennzahlen (Spalte kennzahlen.bereich), in der Reihenfolge des Steckbriefs. */
export const BEREICHE = ['arbeit', 'bevoelkerung', 'finanzen', 'energie', 'pendler'] as const
export type Bereich = (typeof BEREICHE)[number]
export const BEREICH_KEY: Record<Bereich, I18nKey> = { arbeit: 'saBereichArbeit', bevoelkerung: 'saBereichBevoelkerung', finanzen: 'saBereichFinanzen', energie: 'saBereichEnergie', pendler: 'saBereichPendler' }
/** Kennzahl, deren Verlauf je Bereich als Grafik im Steckbrief steht */
export const LEITKENNZAHL: Record<Bereich, string> = { arbeit: 'beschaeftigte_ao', bevoelkerung: 'einwohner', finanzen: 'schulden_je_ew', energie: 'solar_w_je_ew', pendler: 'auspendlerquote' }
