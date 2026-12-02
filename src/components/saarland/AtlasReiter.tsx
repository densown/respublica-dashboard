import { useNavigate } from 'react-router-dom'
import { useTheme, ViewToggle } from '../../design-system'
import { spacing } from '../../design-system/tokens'
import { ATLAS } from './pfade'

export type AtlasAnsicht = 'atlas' | 'wahl'

const PFAD: Record<AtlasAnsicht, string> = { atlas: ATLAS, wahl: `${ATLAS}/wahl` }

/**
 * Reiter oben auf den Saarland-Seiten: Gemeindeatlas (Karte, Suche, Liste)
 * und Landtagswahl 2027. Beide Ansichten sind eigene Adressen, der
 * Umschalter wechselt die Seite, damit die Wahlseite vom Saarland-Tab aus
 * sichtbar ist und nicht nur als Link neben der Karte.
 */
export function AtlasReiter({ ansicht }: { ansicht: AtlasAnsicht }) {
  const { t } = useTheme()
  const navigate = useNavigate()
  return (
    <ViewToggle<AtlasAnsicht>
      ariaLabel={t('saReiterLabel')}
      value={ansicht}
      onChange={(v) => {
        if (v !== ansicht) navigate(PFAD[v])
      }}
      options={[
        { value: 'atlas', label: t('saReiterAtlas') },
        { value: 'wahl', label: t('saReiterWahl') },
      ]}
      style={{ marginBottom: spacing.xl }}
    />
  )
}
