import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { EmptyState, PageHeader, Piktogramm, Platzhalter, Section, useTheme, ViewToggle } from '../design-system'
import { fonts, fontSize, lineHeight, spacing } from '../design-system/tokens'
import { useApi } from '../hooks/useApi'
import { useIsMobile } from '../hooks/useMediaQuery'
import { useSeo } from '../hooks/useSeo'
import { datumKurz, fuelle, zahl } from '../components/europa/format'
import { QuellenZeile } from '../components/europa/QuellenZeile'
import { GebietsKarte } from '../components/saarland/GebietsKarte'
import { ATLAS, gebietPfad } from '../components/saarland/pfade'
import type { RegionenListe, Steckbrief, SteckbriefKennzahl } from '../components/saarland/typen'
import { useGebietsKarte } from '../components/saarland/useGebietsKarte'
import { BEREICH_KEY, BEREICHE, LEITKENNZAHL, type Bereich } from '../components/saarland/bereiche'
import { Verlauf, type Reihe } from '../components/saarland/Verlauf'
import { SAARLAND, wertText, zeitMarke } from '../components/saarland/werte'
import { GERDA, WAHL_TYP_KEY, WAHL_TYPEN, wahlTypAus, type WahlRegion, type WahlTyp } from '../components/saarland/wahlen'
import { WahlBalken } from '../components/saarland/WahlBalken'

const AGS_RE = /^10(\d{3}|\d{6})$/

/**
 * Steckbrief einer Gemeinde oder eines Kreises: Lage, Stammdaten, jede
 * Kennzahl mit letztem Wert, Vorwert und Rang im Land, dazu die Nachbarn im
 * Kreis. Eine Adresse je Gebiet, die sich teilen laesst: /saarland/gemeinde/<AGS>.
 */
export default function SaarlandGebiet() {
  const { ags = '' } = useParams()
  const { c, t, lang } = useTheme()
  const schmal = useIsMobile()
  const gueltig = AGS_RE.test(ags)
  const { data, error, loading } = useApi<Steckbrief>(gueltig ? `/api/regionen/${ags}?lang=${lang}` : '')
  const region = data?.region
  const istKreis = ags.length === 5

  useSeo({
    titel: region ? `${region.name} · ${t('saKicker')} ${t('saTitel')}` : t('saTitel'),
    beschreibung: region ? fuelle(t('saSteckbriefSeo'), { name: region.name }) : undefined,
    pfad: gebietPfad(ags),
    nichtIndexieren: !region,
  })

  const gemeinden = useGebietsKarte(SAARLAND, 'gemeinde')
  const kreise = useGebietsKarte(SAARLAND, 'kreis')
  // Lagekarte: Gemeinde auf der Gemeindekarte; fehlt die, der Kreis auf der Kreiskarte
  const lage = !istKreis && gemeinden ? { karte: gemeinden, hervor: ags } : kreise ? { karte: kreise, hervor: istKreis ? ags : ags.slice(0, 5) } : null

  const { data: imKreis } = useApi<RegionenListe>(istKreis && gueltig ? `/api/regionen?land=${SAARLAND}&ebene=gemeinde` : '')

  // Wahlen: alle Wahlen dieses Gebiets, eine Wahlart auf einmal (?wahl=state), neueste als Grafik
  const [params, setParams] = useSearchParams()
  const { data: wahlen } = useApi<WahlRegion>(gueltig ? `/api/wahlen/region/${ags}` : '')
  const wahlArten = useMemo(() => WAHL_TYPEN.filter((w) => wahlen?.elections.some((e) => e.typ === w)), [wahlen])
  const wahlTyp: WahlTyp = wahlArten.includes(wahlTypAus(params.get('wahl'))) ? wahlTypAus(params.get('wahl')) : wahlArten[0] ?? 'state'
  const wahlReihe = useMemo(
    () => (wahlen?.elections ?? []).filter((e) => e.typ === wahlTyp).sort((a, b) => b.year - a.year),
    [wahlen, wahlTyp],
  )
  const gemeindenImKreis = useMemo(() => (imKreis?.regionen ?? []).filter((r) => r.kreis === ags), [imKreis, ags])

  // Verlauf je Bereich, immer im Vergleich: Gemeinde mit Kreis und Saarland, Kreis mit Saarland.
  // Bevoelkerung und Beschaeftigte als Index (verschieden grosse Gebiete), die Arbeitslosenquote
  // der Kreise direkt in Prozent.
  const hat = (slug: string) => !!data?.kennzahlen.some((k) => k.slug === slug && k.wert != null)
  const vergleich = (istKreis ? [ags, SAARLAND] : [ags, ags.slice(0, 5), SAARLAND]).join(',')
  const arbeitSlug = hat('arbeitslosenquote') ? 'arbeitslosenquote' : hat(LEITKENNZAHL.arbeit) ? LEITKENNZAHL.arbeit : null
  const { data: reiheBev } = useApi<Reihe>(gueltig && hat(LEITKENNZAHL.bevoelkerung) ? `/api/regional/reihe?kennzahl=${LEITKENNZAHL.bevoelkerung}&ags=${vergleich}&lang=${lang}` : '')
  const { data: reiheArb } = useApi<Reihe>(gueltig && arbeitSlug ? `/api/regional/reihe?kennzahl=${arbeitSlug}&ags=${vergleich}&lang=${lang}` : '')
  const { data: reiheEne } = useApi<Reihe>(gueltig && hat(LEITKENNZAHL.energie) ? `/api/regional/reihe?kennzahl=${LEITKENNZAHL.energie}&ags=${vergleich}&lang=${lang}` : '')
  const { data: reiheFin } = useApi<Reihe>(gueltig && hat(LEITKENNZAHL.finanzen) ? `/api/regional/reihe?kennzahl=${LEITKENNZAHL.finanzen}&ags=${vergleich}&lang=${lang}` : '')
  const { data: reihePen } = useApi<Reihe>(gueltig && hat(LEITKENNZAHL.pendler) ? `/api/regional/reihe?kennzahl=${LEITKENNZAHL.pendler}&ags=${vergleich}&lang=${lang}` : '')
  const reihen: Partial<Record<Bereich, Reihe>> = { bevoelkerung: reiheBev ?? undefined, arbeit: reiheArb ?? undefined, finanzen: reiheFin ?? undefined, energie: reiheEne ?? undefined, pendler: reihePen ?? undefined }

  const zurueck = (
    <Link
      to={ATLAS}
      style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, textDecoration: 'none' }}
    >
      ← {t('saZurueck')}
    </Link>
  )

  if (!gueltig || (error && !loading)) {
    return (
      <div>
        {zurueck}
        <EmptyState text={t('saNichtGefunden')} />
      </div>
    )
  }
  if (!region) {
    return (
      <div>
        {zurueck}
        <Platzhalter zeilen={3} />
      </div>
    )
  }

  const kreis = data?.uebergeordnet.find((u) => u.ebene === 'kreis')
  const dichte = region.einwohner != null && region.flaeche_km2 ? region.einwohner / region.flaeche_km2 : null
  const stamm: [string, string][] = [
    [t('saEinwohner'), region.einwohner != null ? zahl(region.einwohner, lang) : '–'],
    [t('saFlaeche'), region.flaeche_km2 != null ? `${zahl(region.flaeche_km2, lang, 1)} km²` : '–'],
    [t('saDichte'), dichte != null ? zahl(Math.round(dichte), lang) : '–'],
  ]
  if (data?.plz.length) stamm.push([t('saPlz'), data.plz.join(', ')])

  const rangWort = (k: SteckbriefKennzahl) => (k.vergleich ? `${fuelle(t('saRang'), { rang: k.vergleich.rang, von: k.vergleich.von })} ${t(istKreis ? 'saRangKreise' : 'saRangGemeinden')}` : '')

  return (
    <div style={{ paddingBottom: spacing.xxl }}>
      {zurueck}
      <PageHeader
        kicker={[region.typ, kreis && !istKreis ? kreis.name : t('saTitel')].filter(Boolean).join(' · ')}
        title={region.name}
        meta={region.einwohner_stand ? fuelle(t('saStandEinwohner'), { datum: datumKurz(region.einwohner_stand, lang) }) : undefined}
      />

      <div
        style={
          schmal
            ? { display: 'grid', gap: spacing.xl }
            : { display: 'grid', gridTemplateColumns: 'minmax(220px, 320px) minmax(0, 1fr)', columnGap: spacing.xxxl, alignItems: 'start' }
        }
      >
        <div>
          {lage ? (
            <GebietsKarte karte={lage.karte} still hervor={lage.hervor} ariaLabel={fuelle(t('saLageAria'), { name: region.name })} />
          ) : (
            <Platzhalter zeilen={1} />
          )}
          {kreis && !istKreis && (
            <p style={{ margin: `${spacing.sm}px 0 0`, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
              {t('saKreisWort')}:{' '}
              <Link to={gebietPfad(kreis.ags)} style={{ color: c.ink }}>
                {kreis.name}
              </Link>
            </p>
          )}
        </div>

        <Section title={t('saStammdaten')}>
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: spacing.xl, rowGap: spacing.sm }}>
            {stamm.map(([name, wert]) => (
              <div key={name} style={{ display: 'contents' }}>
                <dt style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, alignSelf: 'baseline' }}>{name}</dt>
                <dd style={{ margin: 0, fontFamily: fonts.mono, fontSize: fontSize.md, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: c.ink }}>{wert}</dd>
              </div>
            ))}
          </dl>
          <div style={{ marginTop: spacing.md }}>
            <QuellenZeile quelle={data?.quelle_stammdaten} stand={data?.quelle_stammdaten?.stand} />
          </div>
        </Section>
      </div>

      <Section title={t('saWahlenTitel')} aside={wahlReihe.length > 1 ? fuelle(t('saWahlenAside'), { von: wahlReihe[wahlReihe.length - 1].year, bis: wahlReihe[0].year, n: wahlReihe.length }) : undefined}>
        {!wahlen ? (
          <Platzhalter zeilen={3} />
        ) : wahlReihe.length === 0 ? (
          <EmptyState text={t('saWahlenLeer')} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: spacing.lg, maxWidth: 560 }}>
            {wahlArten.length > 1 && (
              <ViewToggle<WahlTyp>
                ariaLabel={t('saWahlArt')}
                value={wahlTyp}
                onChange={(v) => {
                  const next = new URLSearchParams(params)
                  if (v === wahlArten[0]) next.delete('wahl')
                  else next.set('wahl', v)
                  setParams(next, { replace: true })
                }}
                options={wahlArten.map((w) => ({ value: w, label: t(WAHL_TYP_KEY[w]) }))}
              />
            )}
            <WahlBalken wahl={wahlReihe[0]} davor={wahlReihe[1] ?? null} titel={`${t(WAHL_TYP_KEY[wahlTyp])} ${wahlReihe[0].year}`} />
            {!istKreis && (
              <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>
                {t('saWahlenVergleich')}{' '}
                <Link to={`${ATLAS}?kennzahl=wahl:winning_party&wahl=${wahlTyp}`} style={{ color: c.ink }}>
                  {t('saWahlenKarteLink')}
                </Link>
              </p>
            )}
            <QuellenZeile quelle={GERDA} stand={null} />
          </div>
        )}
      </Section>

      {BEREICHE.map((b) => {
        const ks = (data?.kennzahlen ?? []).filter((k) => k.bereich === b)
        if (!ks.length) return null
        const reihe = reihen[b]
        const qs = [...new Map(ks.filter((k) => k.quelle).map((k) => [k.quelle!.slug, k.quelle!])).values()]
        return (
          <Section key={b} title={t(BEREICH_KEY[b])} aside={t('saBereichAside')}>
            {reihe && <Verlauf reihe={reihe} index={reihe.kennzahl.einheit === 'Personen'} />}
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {ks.map((k) => (
                  <li
                    key={k.slug}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: schmal ? '1fr auto' : 'minmax(0, 1fr) auto auto',
                      columnGap: spacing.xl,
                      rowGap: spacing.xs,
                      alignItems: 'baseline',
                      padding: `${spacing.md}px 0`,
                      borderTop: `1px solid ${c.border}`,
                    }}
                  >
                    <span>
                      <span style={{ display: 'block', fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md, color: c.ink }}>{k.name}</span>
                      <span style={{ display: 'block', fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
                        {[zeitMarke(k.zeitpunkt, k.takt, lang), rangWort(k), k.vergleich?.mittel != null ? `${t('saMittel')} ${wertText(k.vergleich.mittel, k, lang)}` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <span style={{ fontFamily: fonts.mono, fontSize: fontSize.lg, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: k.wert != null ? c.ink : c.subtle, textAlign: 'right' }}>
                      {k.wert != null ? wertText(k.wert, k, lang) : t('saGeheim')}
                    </span>
                    {k.vorwert && (
                      <span style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, textAlign: 'right', gridColumn: schmal ? '1 / -1' : undefined }}>
                        {t('saVorwert')} {zeitMarke(k.vorwert.zeitpunkt, k.takt, lang)}: {wertText(k.vorwert.wert, k, lang)}
                      </span>
                    )}
                  </li>
              ))}
            </ul>
            {qs.length > 0 && (
              <div style={{ marginTop: spacing.md, display: 'grid', gap: spacing.sm }}>
                {qs.map((q) => (
                  <QuellenZeile key={q.slug} quelle={q} stand={q.stand} />
                ))}
              </div>
            )}
          </Section>
        )
      })}

      {(istKreis ? gemeindenImKreis.length > 0 : (data?.nachbarn_im_kreis.length ?? 0) > 0) && (
        <Section title={t(istKreis ? 'saGemeindenImKreis' : 'saNachbarnTitel')} last>
          <ul
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: schmal ? '1fr' : 'repeat(auto-fill, minmax(240px, 1fr))',
              columnGap: spacing.xl,
            }}
          >
            {(istKreis ? gemeindenImKreis : data!.nachbarn_im_kreis).map((n) => (
              <li key={n.ags} style={{ borderTop: `1px solid ${c.border}` }}>
                <Link
                  to={gebietPfad(n.ags)}
                  className="rp-zeile"
                  style={{ display: 'flex', alignItems: 'center', gap: spacing.md, minHeight: 44, padding: `${spacing.sm}px 0`, textDecoration: 'none', color: c.ink }}
                >
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md }}>{n.name}</span>
                    <span style={{ display: 'block', fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, lineHeight: lineHeight.normal }}>
                      {[n.typ, n.einwohner != null ? fuelle(t('saEinwohnerKurz'), { n: zahl(n.einwohner, lang) }) : null].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="rp-pfeil" style={{ color: c.subtle, display: 'flex' }}>
                    <Piktogramm name="pfeil" size={18} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
