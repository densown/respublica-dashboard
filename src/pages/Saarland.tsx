import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyState, PageHeader, Piktogramm, Platzhalter, Section, Toolbar, useTheme, ViewToggle } from '../design-system'
import { fonts, fontSize, lineHeight, radius, spacing } from '../design-system/tokens'
import { useApi } from '../hooks/useApi'
import { useIsMobile } from '../hooks/useMediaQuery'
import { useSeo } from '../hooks/useSeo'
import { fuelle, zahl } from '../components/europa/format'
import { QuellenZeile } from '../components/europa/QuellenZeile'
import { GebietsKarte } from '../components/saarland/GebietsKarte'
import { Gebietssuche } from '../components/saarland/Gebietssuche'
import { ATLAS, gebietPfad } from '../components/saarland/pfade'
import type { Karte, Katalog, RegionenListe } from '../components/saarland/typen'
import { useGebietsKarte } from '../components/saarland/useGebietsKarte'
import { klasse, KLASSEN, klassenFarbe, klassenGrenzen, SAARLAND, wertText, wertZahl, zeitMarke } from '../components/saarland/werte'

type Ebene = 'gemeinde' | 'kreis'

/**
 * Einstieg in den Gemeindeatlas: die Karte des Saarlands, eingefaerbt nach
 * einer Kennzahl, darunter Suche und Liste aller Gebiete. Die Karte zeigt
 * Gemeinden; solange deren Grenzen noch nicht importiert sind, die Kreise.
 * Jede Zahl auf der Seite kommt aus /api/regional und traegt Quelle und Stand.
 */
export default function Saarland() {
  const { c, t, lang } = useTheme()
  const schmal = useIsMobile()
  const [params, setParams] = useSearchParams()
  useSeo({ titel: `${t('saTitel')} · ${t('saKicker')}`, beschreibung: t('saSeoBeschreibung'), pfad: ATLAS })

  const gewuenscht: Ebene = params.get('ebene') === 'kreis' ? 'kreis' : 'gemeinde'
  const gemeinden = useGebietsKarte(SAARLAND, 'gemeinde')
  const kreise = useGebietsKarte(SAARLAND, 'kreis')
  // Ohne Gemeindegrenzen (vor dem ersten VG250-Import) zeigt die Karte die Kreise
  const ebene: Ebene = gewuenscht === 'gemeinde' && gemeinden === null ? 'kreis' : gewuenscht
  const geometrie = ebene === 'gemeinde' ? gemeinden : kreise

  const { data: katalog } = useApi<Katalog>(`/api/regional/kennzahlen?land=${SAARLAND}&lang=${lang}`)
  const waehlbar = useMemo(
    () => (katalog?.kennzahlen ?? []).filter((k) => ebene === 'kreis' || k.ebene_min === 'gemeinde'),
    [katalog, ebene],
  )
  const kennzahlSlug = waehlbar.find((k) => k.slug === params.get('kennzahl'))?.slug ?? waehlbar.find((k) => k.slug === 'einwohner_je_km2')?.slug ?? waehlbar[0]?.slug ?? ''
  const zeitpunktParam = params.get('zeitpunkt') ?? ''
  const { data: karte } = useApi<Karte>(
    kennzahlSlug
      ? `/api/regional/karte?kennzahl=${kennzahlSlug}&land=${SAARLAND}&ebene=${ebene}${zeitpunktParam ? `&zeitpunkt=${zeitpunktParam}` : ''}&lang=${lang}`
      : '',
  )
  const { data: liste, loading: ladeListe } = useApi<RegionenListe>(`/api/regionen?land=${SAARLAND}&ebene=${ebene}`)

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  const werte = useMemo(() => new Map((karte?.gebiete ?? []).map((g) => [g.ags, g])), [karte])
  const kz = karte?.kennzahl
  const farbe = (ags: string) => {
    if (!karte || !kz) return null
    return klassenFarbe(klasse(werte.get(ags)?.wert, karte.skala), c)
  }
  const nameVon = (ags: string) => geometrie?.gebiete.find((g) => g.ags === ags)?.name ?? ags
  const ariaText = (ags: string) => {
    const w = werte.get(ags)
    return kz && w?.wert != null ? `${nameVon(ags)}: ${wertText(w.wert, kz, lang)}` : nameVon(ags)
  }

  const auswahlStil = {
    fontFamily: fonts.mono,
    fontSize: fontSize.sm,
    padding: `${spacing.sm}px ${spacing.md}px`,
    minHeight: 44,
    borderRadius: radius.md,
    border: `1px solid ${c.border}`,
    background: c.inputBg,
    color: c.ink,
    cursor: 'pointer',
    maxWidth: '100%',
  } as const

  const legende =
    karte?.skala && kz ? (
      <div style={{ display: 'grid', gap: spacing.xs }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2 }}>
          {Array.from({ length: KLASSEN }, (_, i) => (
            <span key={i} aria-hidden style={{ flex: 1, height: 10, background: klassenFarbe(i, c), border: `1px solid ${c.cardBorder}` }} />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: fonts.mono, fontSize: fontSize.micro, color: c.muted, fontVariantNumeric: 'tabular-nums' }}>
          {klassenGrenzen(karte.skala).map((g, i) => (
            <span key={i}>{wertZahl(g, kz, lang)}</span>
          ))}
        </div>
        <p style={{ margin: 0, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
          {fuelle(t('saLegendeKlassen'), { einheit: kz.einheit ?? '' })} · {t('saMittel')}: {wertText(karte.skala.mittel, kz, lang)} ·{' '}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.xs }}>
            <span aria-hidden style={{ width: 10, height: 10, background: klassenFarbe(null, c), border: `1px solid ${c.cardBorder}` }} /> {t('saLegendeOhne')}
          </span>
        </p>
      </div>
    ) : null

  return (
    <div style={{ paddingBottom: spacing.xxl }}>
      <PageHeader kicker={t('saKicker')} title={t('saTitel')} subtitle={t('saIntro')} />

      <Toolbar label={t('saEbene')}>
        <ViewToggle<Ebene>
          ariaLabel={t('saEbene')}
          value={ebene}
          onChange={(v) => setParam('ebene', v === 'gemeinde' ? null : v)}
          options={[
            { value: 'gemeinde', label: t('saEbeneGemeinden') },
            { value: 'kreis', label: t('saEbeneKreise') },
          ]}
        />
        {waehlbar.length > 0 && (
          <select value={kennzahlSlug} onChange={(e) => setParam('kennzahl', e.target.value)} aria-label={t('saKennzahl')} style={auswahlStil}>
            {waehlbar.map((k) => (
              <option key={k.slug} value={k.slug}>
                {k.name}
              </option>
            ))}
          </select>
        )}
        {karte && kz && karte.zeitpunkte.length > 1 && (
          <select value={karte.zeitpunkt} onChange={(e) => setParam('zeitpunkt', e.target.value)} aria-label={t('saZeitpunkt')} style={auswahlStil}>
            {[...karte.zeitpunkte].reverse().map((z) => (
              <option key={z} value={z}>
                {zeitMarke(z, kz.takt, lang)}
              </option>
            ))}
          </select>
        )}
      </Toolbar>

      <div
        style={
          schmal
            ? undefined
            : { display: 'grid', gridTemplateColumns: 'minmax(0, 620px) minmax(260px, 1fr)', columnGap: spacing.xxxl, alignItems: 'start' }
        }
      >
        <div style={{ marginBottom: spacing.xl }}>
          {gewuenscht === 'gemeinde' && gemeinden === null && (
            <p style={{ margin: `0 0 ${spacing.md}px`, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
              {t('saGemeindenFolgen')}
            </p>
          )}
          {geometrie ? (
            <GebietsKarte
              karte={geometrie}
              schmal={schmal}
              ariaLabel={fuelle(t('saKarteAria'), { n: geometrie.gebiete.length })}
              pfad={gebietPfad}
              farbe={farbe}
              ariaText={ariaText}
              beschriftung={(ags) => {
                const w = werte.get(ags)
                const wert = kz && w?.wert != null ? wertZahl(w.wert, kz, lang) : null
                if (ebene !== 'kreis') return wert
                // Kreise: Name dazu, wo Platz ist; auf dem Handy nur die Zahl, die Namen stehen in der Liste
                if (schmal) return wert
                const kurz = nameVon(ags).replace('Regionalverband ', '')
                return wert ? `${kurz} ${wert}` : kurz
              }}
              kopf={
                kz ? (
                  <>
                    <strong>{kz.name}</strong>
                    <br />
                    {kz.einheit ?? ''} {karte ? `· ${zeitMarke(karte.zeitpunkt, kz.takt, lang)}` : ''}
                  </>
                ) : undefined
              }
            />
          ) : (
            <Platzhalter zeilen={2} />
          )}
          <div style={{ marginTop: spacing.md, display: 'grid', gap: spacing.sm }}>
            {legende}
            {!kz && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {t('saKarteOhneDaten')}
              </p>
            )}
            {kz?.beschreibung && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {kz.beschreibung}
              </p>
            )}
            {karte?.quelle ? (
              <QuellenZeile quelle={karte.quelle} stand={karte.quelle.stand} />
            ) : (
              <p style={{ margin: 0, fontFamily: fonts.mono, fontSize: fontSize.xs, lineHeight: lineHeight.relaxed, color: c.muted }}>
                {t('saQuelleGrenzen')}
              </p>
            )}
          </div>
        </div>

        <div style={{ display: 'grid', gap: spacing.xl }}>
          <Gebietssuche land={SAARLAND} />
          <Section title={t('saWahlTitel')}>
            <p style={{ margin: `0 0 ${spacing.sm}px`, fontFamily: fonts.body, fontSize: fontSize.md, lineHeight: lineHeight.normal, color: c.inkSoft }}>
              {t('saWahlText')}
            </p>
            <Link
              to="/wahlen?wahl=ltw-saarland-2027"
              className="rp-zeile"
              style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm, minHeight: 44, fontFamily: fonts.mono, fontSize: fontSize.sm, fontWeight: 700, color: c.ink, textDecoration: 'none' }}
            >
              {t('saWahlLink')}
              <span className="rp-pfeil" style={{ display: 'flex', color: c.red }}>
                <Piktogramm name="pfeil" size={18} />
              </span>
            </Link>
          </Section>
        </div>
      </div>

      <Section
        title={t('saListeTitel')}
        aside={liste ? fuelle(t('saListeAside'), { n: liste.regionen.length }) : undefined}
        last
      >
        {ladeListe && !liste ? (
          <Platzhalter zeilen={4} form="zeile" />
        ) : !liste || liste.regionen.length === 0 ? (
          <EmptyState text={t('saListeLeer')} />
        ) : (
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: schmal ? '1fr' : 'repeat(auto-fill, minmax(260px, 1fr))',
              columnGap: spacing.xl,
            }}
          >
            {liste.regionen.map((r) => {
              const w = werte.get(r.ags)
              return (
                <li key={r.ags} style={{ borderTop: `1px solid ${c.border}` }}>
                  <Link
                    to={gebietPfad(r.ags)}
                    className="rp-zeile"
                    style={{ display: 'flex', alignItems: 'center', gap: spacing.md, minHeight: 44, padding: `${spacing.sm}px 0`, textDecoration: 'none', color: c.ink }}
                  >
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md }}>{r.name}</span>
                      <span style={{ display: 'block', fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
                        {[r.typ, r.einwohner != null ? fuelle(t('saEinwohnerKurz'), { n: zahl(r.einwohner, lang) }) : null].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {kz && (
                      <span style={{ fontFamily: fonts.mono, fontSize: fontSize.sm, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: w?.wert != null ? c.ink : c.subtle }}>
                        {w?.wert != null ? wertText(w.wert, kz, lang) : '–'}
                      </span>
                    )}
                    <span className="rp-pfeil" style={{ color: c.subtle, display: 'flex' }}>
                      <Piktogramm name="pfeil" size={18} />
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </div>
  )
}
