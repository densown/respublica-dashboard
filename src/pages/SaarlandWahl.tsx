import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader, Platzhalter, Section, useTheme } from '../design-system'
import { fonts, fontSize, lineHeight, spacing } from '../design-system/tokens'
import { useApi } from '../hooks/useApi'
import { useIsMobile } from '../hooks/useMediaQuery'
import { useSeo } from '../hooks/useSeo'
import { datumLang, fuelle, zahl } from '../components/europa/format'
import { QuellenZeile } from '../components/europa/QuellenZeile'
import { ATLAS, gebietPfad } from '../components/saarland/pfade'
import { Sitzrechner, type Vorlage } from '../components/saarland/Sitzrechner'
import { LTW_SAARLAND } from '../components/saarland/sitze'
import { GERDA, parteiName, prozent, WAHL_KENNZAHL, type WahlKartenZeile } from '../components/saarland/wahlen'
import { SAARLAND, wertZahl } from '../components/saarland/werte'
import { ConstituencyMap, type ConstituencyGeoJson } from './elections/ConstituencyMap'
import { MAIN_PARTIES, partyColorsForTheme } from './elections/partyColors'
import { OTHER, standing } from './elections/pollMath'
import { SourceNote } from './elections/SourceNote'
import { PollStanding } from './elections/PollStanding'
import type { PollsResponse } from './elections/pollTypes'

const WK_DATEI = '/data/wahlkreise-ltw-saarland-2027.geojson'
type Wahlkreis = ConstituencyGeoJson['features'][number] & { properties: { nr: number; name: string; kreise: string[] } }

function tageBis(iso: string): number {
  const heute = new Date()
  heute.setHours(0, 0, 0, 0)
  return Math.round((new Date(`${iso}T00:00:00`).getTime() - heute.getTime()) / 86400000)
}

/**
 * Landtagswahl 2027 im Atlas: Umfragestand, Sitzrechner, die drei Wahlkreise
 * mit dem Ergebnis 2022 je Kreis. Je Abschnitt eine Frage und eine Grafik;
 * den vollen Umfrageverlauf gibt es weiter unter /wahlen/umfragen.
 */
export default function SaarlandWahl() {
  const { c, t, lang, theme } = useTheme()
  const schmal = useIsMobile()
  const parteiFarben = partyColorsForTheme(theme === 'dark')
  useSeo({ titel: `${t('saWahlTitel')} · ${t('saKicker')} ${t('saTitel')}`, beschreibung: t('saWahlSeo'), pfad: `${ATLAS}/wahl` })

  const { data: umfragen, loading: ladeUmfragen } = useApi<PollsResponse>(`/api/wahltermine/${LTW_SAARLAND.slug}/umfragen`)
  const stand = useMemo(() => standing(umfragen?.umfragen ?? [], umfragen?.parteien ?? [], 3), [umfragen])
  const datum = umfragen?.wahl.datum ?? LTW_SAARLAND.datum
  const tage = tageBis(datum)

  // Vorbelegungen des Rechners: zuerst der Umfragestand, sonst das Ergebnis 2022
  const parteien = useMemo(() => {
    const aus = [...MAIN_PARTIES] as string[]
    for (const s of stand) if (s.partei !== OTHER && !aus.includes(s.partei)) aus.push(s.partei)
    // Reihenfolge wie im Umfragestand, sonst wie 2022
    const wert = (p: string) => stand.find((s) => s.partei === p)?.wert ?? LTW_SAARLAND.ergebnis2022[p] ?? 0
    return aus.sort((a, b) => wert(b) - wert(a))
  }, [stand])
  const vorlagen = useMemo<Vorlage[]>(() => {
    const v: Vorlage[] = []
    if (stand.length) {
      const werte: Record<string, number> = {}
      for (const s of stand) if (s.partei !== OTHER) werte[s.partei] = Math.round(s.wert * 2) / 2
      v.push({ schluessel: 'umfrage', label: t('saRechnerUmfrage'), werte })
    }
    v.push({ schluessel: '2022', label: t('saRechner2022'), werte: { ...LTW_SAARLAND.ergebnis2022 } })
    return v
  }, [stand, t])

  // Wahlkreise und das Ergebnis 2022 je Kreis
  const [geo, setGeo] = useState<ConstituencyGeoJson | null | undefined>(undefined)
  useEffect(() => {
    let weg = false
    fetch(WK_DATEI)
      .then((r) => (r.ok ? (r.json() as Promise<ConstituencyGeoJson>) : null))
      .catch(() => null)
      .then((g) => {
        if (!weg) setGeo(g)
      })
    return () => {
      weg = true
    }
  }, [])
  const [wahlkreis, setWahlkreis] = useState<number | null>(null)
  const { data: kreise2022 } = useApi<WahlKartenZeile[]>(`/api/wahlen/map?typ=state&year=2022&ebene=kreis&land=${SAARLAND}`)
  const kreisWerte = useMemo(() => new Map((kreise2022 ?? []).map((k) => [k.ags, k])), [kreise2022])
  const wahlkreise = useMemo(() => (geo?.features ?? []) as Wahlkreis[], [geo])
  // Farbe je Wahlkreis: staerkste Partei 2022, wenn alle Kreise darin dieselbe hatten
  const farbeJeNr = useMemo(() => {
    const aus: Record<number, string> = {}
    for (const w of wahlkreise) {
      const sieger = new Set(w.properties.kreise.map((a) => kreisWerte.get(a)?.winning_party).filter(Boolean))
      if (sieger.size === 1) aus[w.properties.nr] = parteiFarben[[...sieger][0] as string] ?? parteiFarben.other
    }
    return aus
  }, [wahlkreise, kreisWerte, parteiFarben])
  const gewaehlt = wahlkreise.find((w) => w.properties.nr === wahlkreis) ?? wahlkreise[0]

  const zeile = { margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' } as const

  return (
    <div style={{ paddingBottom: spacing.xxl }}>
      <Link to={ATLAS} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, textDecoration: 'none' }}>
        ← {t('saZurueck')}
      </Link>
      <PageHeader
        kicker={`${t('saKicker')} ${t('saTitel')}`}
        title={t('saWahlTitel')}
        meta={
          <>
            {datumLang(datum, lang)}
            {tage > 0 && (
              <span style={{ color: c.red, fontWeight: 700 }}>
                {' · '}
                {t('electionPollsDaysLeft').replace('{days}', String(tage))}
              </span>
            )}
          </>
        }
        subtitle={t('saWahlIntro')}
      />

      <div style={schmal ? { display: 'grid', gap: spacing.xl } : { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', columnGap: spacing.xxxl, alignItems: 'start' }}>
        <Section title={t('saWahlStandTitel')} aside={umfragen?.umfragen.length ? fuelle(t('saWahlStandAside'), { n: umfragen.umfragen.length }) : undefined}>
          {ladeUmfragen && !umfragen ? (
            <Platzhalter zeilen={3} />
          ) : stand.length ? (
            <>
              <PollStanding werte={stand} lang={lang} />
              <p style={{ ...zeile, marginTop: spacing.md }}>
                {t('saWahlStandText')}{' '}
                <Link to={`/wahlen/umfragen?wahl=${LTW_SAARLAND.slug}`} style={{ color: c.ink }}>
                  {t('saWahlStandLink')}
                </Link>
              </p>
              <SourceNote quelle={umfragen?.quelle} />
            </>
          ) : (
            <p style={zeile}>{t('saWahlStandLeer')}</p>
          )}
        </Section>

        <Section title={t('saWahlkreiseTitel')} aside={t('saWahlkreiseAside')}>
          {geo === undefined ? (
            <Platzhalter zeilen={2} />
          ) : geo === null ? (
            <p style={zeile}>{t('saWahlkreiseFehlen')}</p>
          ) : (
            <div style={{ display: 'grid', gap: spacing.md }}>
              <ConstituencyMap geo={geo} selected={gewaehlt?.properties.nr ?? null} onSelect={setWahlkreis} colorByNr={farbeJeNr} ariaLabel={t('saWahlkreiseAria')} maxWidth={schmal ? 320 : 300} />
              {gewaehlt && (
                <div>
                  <p style={{ margin: `0 0 ${spacing.xs}px`, fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md, color: c.ink }}>
                    {fuelle(t('saWahlkreisName'), { nr: gewaehlt.properties.nr, name: gewaehlt.properties.name })}
                  </p>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: spacing.xs }}>
                    {gewaehlt.properties.kreise.map((ags) => {
                      const k = kreisWerte.get(ags)
                      const b = prozent(k?.turnout)
                      return (
                        <li key={ags} style={{ display: 'flex', justifyContent: 'space-between', gap: spacing.md, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, borderTop: `1px solid ${c.border}`, padding: `${spacing.xs}px 0` }}>
                          <Link to={gebietPfad(ags)} style={{ color: c.ink }}>
                            {k?.ags_name ?? ags}
                          </Link>
                          <span style={{ textAlign: 'right' }}>
                            {k?.winning_party ? `2022: ${parteiName(k.winning_party, lang)}` : ''}
                            {b != null ? ` · ${fuelle(t('saWahlBeteiligung'), { wert: wertZahl(b, WAHL_KENNZAHL, lang) })}` : ''}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
              <p style={zeile}>{t('saWahlkreiseText')}</p>
              <p style={zeile}>
                <Link to={`${ATLAS}?kennzahl=wahl:winning_party&wahl=state&zeitpunkt=2022`} style={{ color: c.ink }}>
                  {t('saWahlGemeindekarteLink')}
                </Link>
              </p>
              <QuellenZeile quelle={GERDA} stand={null} />
            </div>
          )}
        </Section>
      </div>

      <Section title={t('saRechnerTitel')} aside={fuelle(t('saRechnerAside'), { sitze: LTW_SAARLAND.sitze, huerde: zahl(LTW_SAARLAND.huerde, lang) })} last>
        <div style={{ maxWidth: 640 }}>
          {ladeUmfragen && !umfragen ? <Platzhalter zeilen={4} /> : <Sitzrechner key={vorlagen.length} parteien={parteien} vorlagen={vorlagen} />}
        </div>
      </Section>
    </div>
  )
}
