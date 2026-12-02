import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { Piktogramm, useTheme } from '../../design-system'
import { fonts, fontSize, lineHeight, radius, spacing } from '../../design-system/tokens'
import { useApi } from '../../hooks/useApi'
import { fuelle, zahl } from '../europa/format'
import { gebietPfad } from './pfade'
import type { Suche } from './typen'

/**
 * Suche nach Gemeinde, Kreis oder Postleitzahl. Fragt /api/regionen/suche ab
 * zwei Zeichen, mit kurzer Verzoegerung beim Tippen. Treffer sind Links auf
 * den Steckbrief, als Liste statt Aufklappmenue: so funktioniert sie mit
 * Tastatur und Vorlesehilfe ohne eigene Logik.
 */
export function Gebietssuche({ land }: { land: string }) {
  const { c, t, lang } = useTheme()
  const id = useId()
  const [eingabe, setEingabe] = useState('')
  const [frage, setFrage] = useState('')
  useEffect(() => {
    const q = eingabe.trim()
    const h = setTimeout(() => setFrage(q.length >= 2 ? q : ''), 220)
    return () => clearTimeout(h)
  }, [eingabe])
  const { data, loading } = useApi<Suche>(frage ? `/api/regionen/suche?q=${encodeURIComponent(frage)}&land=${land}&limit=12` : '')
  const treffer = frage && data?.q === frage ? data.treffer : null

  return (
    <div>
      <label htmlFor={id} style={{ display: 'block', fontFamily: fonts.mono, fontSize: fontSize.xs, letterSpacing: '0.06em', textTransform: 'uppercase', color: c.muted, marginBottom: spacing.sm }}>
        {t('saSucheLabel')}
      </label>
      <div style={{ position: 'relative' }}>
        <span aria-hidden style={{ position: 'absolute', left: spacing.md, top: '50%', transform: 'translateY(-50%)', color: c.muted, display: 'flex' }}>
          <Piktogramm name="suche" size={18} />
        </span>
        <input
          id={id}
          type="search"
          inputMode="search"
          autoComplete="off"
          value={eingabe}
          onChange={(e) => setEingabe(e.target.value)}
          placeholder={t('saSuchePlatzhalter')}
          aria-describedby={`${id}-hinweis`}
          style={{
            width: '100%',
            boxSizing: 'border-box',
            minHeight: 44,
            padding: `${spacing.sm}px ${spacing.md}px ${spacing.sm}px ${spacing.xxl}px`,
            fontFamily: fonts.body,
            fontSize: fontSize.md,
            color: c.ink,
            background: c.inputBg,
            border: `1px solid ${c.inputBorder}`,
            borderRadius: radius.md,
          }}
        />
      </div>
      <p id={`${id}-hinweis`} style={{ margin: `${spacing.xs}px 0 0`, fontFamily: fonts.body, fontSize: fontSize.sm, color: c.muted, lineHeight: lineHeight.normal }}>
        {loading && frage ? t('saSucheLaedt') : treffer && treffer.length === 0 ? fuelle(t('saSucheNichts'), { q: frage }) : t('saSucheHinweis')}
      </p>
      {treffer && treffer.length > 0 && (
        <ul role="list" style={{ listStyle: 'none', margin: `${spacing.sm}px 0 0`, padding: 0, borderTop: `1px solid ${c.border}` }}>
          {treffer.map((x) => (
            <li key={`${x.ags}${x.plz ?? ''}`} style={{ borderBottom: `1px solid ${c.border}` }}>
              <Link
                to={gebietPfad(x.ags)}
                className="rp-zeile"
                style={{ display: 'flex', alignItems: 'center', gap: spacing.md, minHeight: 44, padding: `${spacing.sm}px 0`, textDecoration: 'none', color: c.ink }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md }}>{x.name}</span>
                  <span style={{ marginLeft: spacing.sm, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
                    {[x.plz, x.typ, x.einwohner != null ? fuelle(t('saEinwohnerKurz'), { n: zahl(x.einwohner, lang) }) : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className="rp-pfeil" style={{ color: c.subtle, display: 'flex' }}>
                  <Piktogramm name="pfeil" size={18} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
