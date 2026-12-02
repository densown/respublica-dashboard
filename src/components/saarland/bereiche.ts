import type { I18nKey } from '../../design-system/i18n'

/** Themen der Kennzahlen (Spalte kennzahlen.bereich), in der Reihenfolge des Steckbriefs. */
export const BEREICHE = ['arbeit', 'bevoelkerung', 'finanzen'] as const
export type Bereich = (typeof BEREICHE)[number]
export const BEREICH_KEY: Record<Bereich, I18nKey> = { arbeit: 'saBereichArbeit', bevoelkerung: 'saBereichBevoelkerung', finanzen: 'saBereichFinanzen' }
/** Kennzahl, deren Verlauf je Bereich als Grafik im Steckbrief steht */
export const LEITKENNZAHL: Record<Bereich, string> = { arbeit: 'beschaeftigte_ao', bevoelkerung: 'einwohner', finanzen: 'schulden_je_ew' }
