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
import { AtlasReiter } from '../components/saarland/AtlasReiter'
import { BEREICH_KEY, BEREICHE, type Bereich } from '../components/saarland/bereiche'
import { Zeitschieber } from '../components/saarland/Zeitschieber'
import { ATLAS, gebietPfad } from '../components/saarland/pfade'
import type { Karte, Katalog, RegionenListe } from '../components/saarland/typen'
import { useGebietsKarte } from '../components/saarland/useGebietsKarte'
import { klasse, KLASSEN, klassenFarbe, klassenGrenzen, SAARLAND, wertText, wertZahl, zeitMarke } from '../components/saarland/werte'
import {
  GERDA,
  parteiName,
  prozent,
  skalaAus,
  WAHL_KENNZAHL,
  WAHL_METRIKEN,
  WAHL_PRAEFIX,
  WAHL_TYP_KEY,
  WAHL_TYPEN,
  wahlMetrikAus,
  wahlTypAus,
  type WahlKartenZeile,
} from '../components/saarland/wahlen'
import { partyColorsForTheme } from './elections/partyColors'

type Ebene = 'gemeinde' | 'kreis'

/**
 * Einstieg in den Gemeindeatlas: die Karte des Saarlands, eingefaerbt nach
 * einer Kennzahl, darunter Suche und Liste aller Gebiete. Die Karte zeigt
 * Gemeinden; solange deren Grenzen noch nicht importiert sind, die Kreise.
 * Jede Zahl auf der Seite kommt aus /api/regional und traegt Quelle und Stand.
 */
export default function Saarland() {
  const { c, t, lang, theme } = useTheme()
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
  // Einfaerbung: eine Kennzahl aus /api/regional oder eine Wahl aus /api/wahlen (?kennzahl=wahl:turnout)
  const wahlMetrik = wahlMetrikAus(params.get('kennzahl'))
  const wahlTyp = wahlTypAus(params.get('wahl'))
  const kennzahlSlug = wahlMetrik
    ? ''
    : waehlbar.find((k) => k.slug === params.get('kennzahl'))?.slug ?? waehlbar.find((k) => k.slug === 'einwohner_je_km2')?.slug ?? waehlbar[0]?.slug ?? ''
  const zeitpunktParam = params.get('zeitpunkt') ?? ''
  const { data: karte } = useApi<Karte>(
    kennzahlSlug
      ? `/api/regional/karte?kennzahl=${kennzahlSlug}&land=${SAARLAND}&ebene=${ebene}${zeitpunktParam ? `&zeitpunkt=${zeitpunktParam}` : ''}&lang=${lang}`
      : '',
  )
  const { data: wahlJahre } = useApi<number[]>(wahlMetrik ? `/api/wahlen/years?typ=${wahlTyp}&ebene=${ebene}&land=${SAARLAND}` : '')
  const wahlJahr = wahlJahre?.length ? (wahlJahre.includes(Number(zeitpunktParam)) ? Number(zeitpunktParam) : wahlJahre[wahlJahre.length - 1]) : null
  const { data: wahlKarte } = useApi<WahlKartenZeile[]>(
    wahlMetrik && wahlJahr ? `/api/wahlen/map?typ=${wahlTyp}&year=${wahlJahr}&metric=${wahlMetrik}&ebene=${ebene}&land=${SAARLAND}` : '',
  )
  const { data: liste, loading: ladeListe } = useApi<RegionenListe>(`/api/regionen?land=${SAARLAND}&ebene=${ebene}`)

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  // Kennzahlen nach Bereich gruppiert (Bevoelkerung, Arbeit, ...), Reihenfolge wie im Katalog
  const gruppen = useMemo(() => {
    const m = new Map<string, typeof waehlbar>()
    for (const k of waehlbar) {
      const b = k.bereich ?? 'sonstiges'
      m.set(b, [...(m.get(b) ?? []), k])
    }
    return [...m.entries()]
  }, [waehlbar])
  const bereichName = (b: string) => (BEREICHE.includes(b as Bereich) ? t(BEREICH_KEY[b as Bereich]) : t('saGruppeStatistik'))

  // Zeitschieber: Zeitpunkte der Kennzahl oder Jahre der Wahlart, ab zwei Staenden
  const zeitachse = wahlMetrik
    ? wahlJahre && wahlJahre.length > 1 && wahlJahr
      ? { werte: wahlJahre.map(String), wert: String(wahlJahr), beschriftung: (w: string) => w }
      : null
    : karte && karte.zeitpunkte.length > 1
      ? { werte: karte.zeitpunkte, wert: karte.zeitpunkt, beschriftung: (w: string) => zeitMarke(w, karte.kennzahl.takt, lang) }
      : null

  // Wahlwerte in dieselbe Form wie Kennzahlwerte bringen: je Gebiet ein Wert, dazu eine Skala
  const wahl = useMemo(() => {
    if (!wahlMetrik || !wahlKarte) return null
    const sieger = wahlMetrik === 'winning_party'
    const werte = new Map<string, { wert: number | null; partei: string | null }>()
    for (const z of wahlKarte) werte.set(z.ags, { wert: sieger ? null : prozent(typeof z.value === 'number' ? z.value : null), partei: z.winning_party })
    const anzahl = new Map<string, number>()
    if (sieger) for (const z of wahlKarte) if (z.winning_party) anzahl.set(z.winning_party, (anzahl.get(z.winning_party) ?? 0) + 1)
    return {
      sieger,
      werte,
      skala: sieger ? null : skalaAus([...werte.values()].map((w) => w.wert)),
      parteien: [...anzahl.entries()].sort((a, b) => b[1] - a[1]),
    }
  }, [wahlMetrik, wahlKarte])
  const parteiFarben = partyColorsForTheme(theme === 'dark')
  const wahlName = (m: string) => (m === 'winning_party' ? t('saWahlSieger') : m === 'turnout' ? t('saWahlBeteiligungKurz') : parteiName(m, lang))

  const werte = useMemo(() => new Map((karte?.gebiete ?? []).map((g) => [g.ags, g])), [karte])
  // kz: wie der aktuelle Wert geschrieben wird, aus dem Katalog oder fest fuer Wahlanteile
  const kz = wahlMetrik ? (wahl?.sieger ? null : { ...WAHL_KENNZAHL, name: wahlName(wahlMetrik) }) : karte?.kennzahl
  const skala = wahlMetrik ? wahl?.skala ?? null : karte?.skala ?? null
  const wertVon = (ags: string): number | null | undefined => (wahlMetrik ? wahl?.werte.get(ags)?.wert : werte.get(ags)?.wert)
  const farbe = (ags: string) => {
    if (wahl?.sieger) {
      const p = wahl.werte.get(ags)?.partei
      return p ? parteiFarben[p] ?? parteiFarben.other : null
    }
    if (!kz || (wahlMetrik ? !wahl : !karte)) return null
    return klassenFarbe(klasse(wertVon(ags), skala), c)
  }
  const nameVon = (ags: string) => geometrie?.gebiete.find((g) => g.ags === ags)?.name ?? ags
  const wertWort = (ags: string): string | null => {
    if (wahl?.sieger) return parteiName(wahl.werte.get(ags)?.partei, lang)
    const w = wertVon(ags)
    return kz && w != null ? wertText(w, kz, lang) : null
  }
  const ariaText = (ags: string) => {
    const w = wertWort(ags)
    return w ? `${nameVon(ags)}: ${w}` : nameVon(ags)
  }
  const hatDaten = wahlMetrik ? !!wahl : !!(karte && kz)
  const standText = wahlMetrik ? (wahlJahr ? String(wahlJahr) : '') : karte && kz ? zeitMarke(karte.zeitpunkt, kz.takt, lang) : ''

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

  const legende = wahl?.sieger ? (
    // Staerkste Partei: je Partei ein Farbfeld mit der Zahl der Gebiete
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: `${spacing.xs}px ${spacing.md}px`, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
      {wahl.parteien.map(([p, n]) => (
        <li key={p} style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.xs }}>
          <span aria-hidden style={{ width: 10, height: 10, background: parteiFarben[p] ?? parteiFarben.other, border: `1px solid ${c.cardBorder}` }} />
          {parteiName(p, lang)} <span style={{ fontVariantNumeric: 'tabular-nums' }}>{n}</span>
        </li>
      ))}
    </ul>
  ) : skala && kz ? (
    <div style={{ display: 'grid', gap: spacing.xs }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2 }}>
        {Array.from({ length: KLASSEN }, (_, i) => (
          <span key={i} aria-hidden style={{ flex: 1, height: 10, background: klassenFarbe(i, c), border: `1px solid ${c.cardBorder}` }} />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: fonts.mono, fontSize: fontSize.micro, color: c.muted, fontVariantNumeric: 'tabular-nums' }}>
        {klassenGrenzen(skala).map((g, i) => (
          <span key={i}>{wertZahl(g, kz, lang)}</span>
        ))}
      </div>
      <p style={{ margin: 0, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
        {fuelle(t('saLegendeKlassen'), { einheit: kz.einheit ?? '' })} · {t('saMittel')}: {wertText(skala.mittel, kz, lang)} ·{' '}
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.xs }}>
          <span aria-hidden style={{ width: 10, height: 10, background: klassenFarbe(null, c), border: `1px solid ${c.cardBorder}` }} /> {t('saLegendeOhne')}
        </span>
      </p>
    </div>
  ) : null

  return (
    <div style={{ paddingBottom: spacing.xxl }}>
      <PageHeader kicker={t('saKicker')} title={t('saTitel')} subtitle={t('saIntro')} />
      <AtlasReiter ansicht="atlas" />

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
        <select
          value={wahlMetrik ? `${WAHL_PRAEFIX}${wahlMetrik}` : kennzahlSlug}
          onChange={(e) => {
            // Kennzahl und Stand gehoeren zusammen: wechselt die Kennzahl, faellt der Stand auf den neuesten
            const next = new URLSearchParams(params)
            next.set('kennzahl', e.target.value)
            next.delete('zeitpunkt')
            setParams(next, { replace: true })
          }}
          aria-label={t('saKennzahl')}
          style={auswahlStil}
        >
          {gruppen.map(([bereich, ks]) => (
            <optgroup key={bereich} label={bereichName(bereich)}>
              {ks.map((k) => (
                <option key={k.slug} value={k.slug}>
                  {k.name}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label={t('saGruppeWahlen')}>
            {WAHL_METRIKEN.map((m) => (
              <option key={m} value={`${WAHL_PRAEFIX}${m}`}>
                {m === 'winning_party' || m === 'turnout' ? wahlName(m) : fuelle(t('saWahlAnteil'), { partei: parteiName(m, lang) })}
              </option>
            ))}
          </optgroup>
        </select>
        {wahlMetrik && (
          <select
            value={wahlTyp}
            onChange={(e) => {
              const next = new URLSearchParams(params)
              next.set('wahl', e.target.value)
              next.delete('zeitpunkt')
              setParams(next, { replace: true })
            }}
            aria-label={t('saWahlArt')}
            style={auswahlStil}
          >
            {WAHL_TYPEN.map((w) => (
              <option key={w} value={w}>
                {t(WAHL_TYP_KEY[w])}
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
          {zeitachse && (
            <Zeitschieber
              werte={zeitachse.werte}
              wert={zeitachse.wert}
              beschriftung={zeitachse.beschriftung}
              onChange={(w) => setParam('zeitpunkt', w)}
              ariaLabel={t('saZeitpunkt')}
            />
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
                const w = wertVon(ags)
                // Staerkste Partei: die Farbe sagt es; Schrift auf Parteischwarz liest niemand, Namen stehen in der Liste
                if (wahl?.sieger) return null
                const wert = kz && w != null ? wertZahl(w, kz, lang) : null
                if (ebene !== 'kreis') return wert
                // Kreise: Name dazu, wo Platz ist; auf dem Handy nur die Zahl, die Namen stehen in der Liste
                if (schmal) return wert
                const kurz = nameVon(ags).replace('Regionalverband ', '')
                return wert ? `${kurz} ${wert}` : kurz
              }}
              kopf={
                wahlMetrik ? (
                  <>
                    <strong>{wahlName(wahlMetrik)}</strong>
                    <br />
                    {t(WAHL_TYP_KEY[wahlTyp])} {standText ? `· ${standText}` : ''}
                  </>
                ) : kz ? (
                  <>
                    <strong>{kz.name}</strong>
                    <br />
                    {kz.einheit ?? ''} {standText ? `· ${standText}` : ''}
                  </>
                ) : undefined
              }
            />
          ) : (
            <Platzhalter zeilen={2} />
          )}
          <div style={{ marginTop: spacing.md, display: 'grid', gap: spacing.sm }}>
            {legende}
            {!hatDaten && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {wahlMetrik && wahlJahre && wahlJahre.length === 0 ? t('saWahlKeineDaten') : t('saKarteOhneDaten')}
              </p>
            )}
            {!wahlMetrik && karte?.kennzahl.beschreibung && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {karte.kennzahl.beschreibung}
              </p>
            )}
            {wahlMetrik && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {t('saWahlKarteHinweis')}
              </p>
            )}
            {wahlMetrik ? (
              <QuellenZeile quelle={GERDA} stand={null} />
            ) : karte?.quelle ? (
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
              to={`${ATLAS}/wahl`}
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
              const wort = wertWort(r.ags)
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
                    {hatDaten && (
                      <span style={{ fontFamily: fonts.mono, fontSize: fontSize.sm, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: wort ? c.ink : c.subtle }}>
                        {wort ?? '–'}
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
