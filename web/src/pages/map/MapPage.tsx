import Button, { IconButton, LinkButton } from '@atlaskit/button/new';
import EmptyState from '@atlaskit/empty-state';
import CrossIcon from '@atlaskit/icon/core/cross';
import Select from '@atlaskit/select';
import Textfield from '@atlaskit/textfield';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { GeoJSONSource, Marker } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorNotice, Loading, PageHeader } from '../../components/common';
import Lozenge from '../../components/Lozenge';
import { MapCanvas, tokenColour, type MapReady } from '../../components/MapCanvas';
import { SetPlace } from '../../components/MapPlace';
import { PersonSelect } from '../../components/People';
import { api } from '../../lib/api';
import { formatDateTime, leadNumber } from '../../lib/leads';
import { circle, directionsTo, distanceKm, findMe, keepCentre, keyOf, recordPath, type MapData, type MapItem, type MapKind, type Point } from '../../lib/map';
import { MAP_FONT } from '../../lib/map-style';
import { usePeople } from '../../lib/people';
import { visitNumber } from '../../lib/visits';
import { labels } from '../../labels';
import { useSession } from '../../session/SessionProvider';

const t = labels.map;
const KINDS: MapKind[] = ['lead', 'visit', 'project'];
const colour: Record<MapKind, string> = { lead: '--ds-background-accent-teal-bolder', visit: '--ds-background-accent-orange-bolder', project: '--ds-background-accent-blue-bolder' };
const ROWS = 100;
const RADII = [5, 10, 20, 50];

const numberOf = (x: MapItem) => (x.kind === 'lead' ? leadNumber(x.number) : x.kind === 'visit' ? visitNumber(x.number) : `P-${String(x.number).padStart(4, '0')}`);
const statusOf = (x: MapItem) => (x.kind === 'lead' ? x.statusLabel : x.kind === 'visit' ? labels.visits.status[x.status as 'scheduled'] : labels.projects.status[x.status as 'planning']) ?? x.status;
const samePlace = (a: Point, b: Point) => Math.abs(a.lat - b.lat) < 0.00005 && Math.abs(a.lng - b.lng) < 0.00005;
type Placed = MapItem & { position: NonNullable<MapItem['position']> };
type Bounds = { w: number; s: number; e: number; n: number };
const inside = (p: Point, b: Bounds) => p.lng >= b.w && p.lng <= b.e && p.lat >= b.s && p.lat <= b.n;
const collection = (features: object[]) => ({ type: 'FeatureCollection', features }) as unknown as Parameters<GeoJSONSource['setData']>[0];

/** The records of the chosen kinds whose name, address or number has every word typed. */
function matching(items: MapItem[] | undefined, kinds: string | null, text: string) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return (items ?? []).filter((x) => {
    const all = `${x.name} ${x.address ?? ''} ${numberOf(x)}`.toLowerCase();
    return (!kinds || kinds.split(',').includes(x.kind)) && words.every((w) => all.includes(w));
  });
}

/** Leads, site visits and projects on one map, with the list of what is in view beside it (Zoho, HubSpot map views). */
export function MapPage() {
  const [params, setParams] = useSearchParams();
  const { can } = useSession();
  const { sees } = usePeople();
  const seesOthers = !sees || sees.length > 1;
  const may = KINDS.filter((k) => can({ lead: 'leads.view', visit: 'site_visits.view', project: 'projects.view' }[k]));
  const chosen = params.get('kinds');
  const kinds = may.filter((k) => !chosen || chosen.split(',').includes(k));
  const show = params.get('show') === 'all' ? 'all' : 'open';
  const visits = (['today', 'week'] as const).find((x) => x === params.get('visits')) ?? 'all';
  const person = params.get('person');
  const at = params.get('at');
  const set = (patch: Record<string, string | null>) =>
    setParams(
      (old) => {
        const n = new URLSearchParams(old);
        for (const [k, v] of Object.entries(patch)) if (v) n.set(k, v);
        else n.delete(k);
        return n;
      },
      { replace: true },
    );
  const query = `kinds=${kinds.join(',')}&show=${show}&visits=${visits}${person ? `&person=${encodeURIComponent(person)}` : ''}`;
  const q = useQuery({
    queryKey: ['map', query],
    enabled: kinds.length > 0,
    queryFn: () => api<MapData>(`/api/map?${query}`),
    placeholderData: keepPreviousData,
    // Google's short links are read in the background; look again a few times.
    refetchInterval: (s) => (s.state.data?.reading && s.state.dataUpdateCount < 6 ? 4000 : false),
  });

  const [text, setText] = useState('');
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [me, setMe] = useState<Point | null>(null);
  const [km, setKm] = useState(10);
  const [locating, setLocating] = useState<'busy' | 'failed' | null>(null);
  const [group, setGroup] = useState<string[] | null>(null);
  const [setting, setSetting] = useState<MapItem | null>(null);

  const items = q.data?.items;
  const found = useMemo(() => matching(items, params.get('kinds'), text), [items, params, text]);
  const placed = useMemo(() => found.filter((x): x is Placed => x.position !== null && (!me || distanceKm(me, x.position) <= km)), [found, me, km]);
  const missing = found.filter((x) => !x.position);
  const byKey = useMemo(() => new Map(placed.map((x) => [keyOf(x), x])), [placed]);
  const selected = at ? (byKey.get(at) ?? null) : null;

  // A link to a closed record or a finished visit: widen the filter once so it can be shown.
  const settled = q.isSuccess && !q.isPlaceholderData;
  const wanted = at && settled && !q.data.items.some((x) => keyOf(x) === at);
  useEffect(() => {
    if (wanted && show === 'open') set({ show: 'all', kinds: null, visits: null, person: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, show]);

  // ---------- The picture ----------
  const live = useRef<MapReady | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(0);
  const current = useRef({ placed, at });
  useEffect(() => {
    current.current = { placed, at };
  });
  const open = (x: MapItem) => {
    setGroup(null);
    set({ at: keyOf(x) });
    // On a phone the list is under the map, so bring the map back into view.
    stage.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  const onReady = (m: MapReady) => {
    const { map } = m;
    live.current = m;
    const ink = tokenColour('--ds-text-inverse');
    map.addSource('near', { type: 'geojson', data: collection([]) });
    map.addLayer({ id: 'near-fill', type: 'fill', source: 'near', paint: { 'fill-color': tokenColour('--ds-background-brand-bold'), 'fill-opacity': 0.08 } });
    map.addLayer({ id: 'near-line', type: 'line', source: 'near', paint: { 'line-color': tokenColour('--ds-border-brand'), 'line-width': 1.5 } });
    map.addSource('records', { type: 'geojson', data: collection([]), cluster: true, clusterRadius: 44, clusterMaxZoom: 15 });
    map.addLayer({ id: 'groups', type: 'circle', source: 'records', filter: ['has', 'point_count'], paint: { 'circle-color': tokenColour('--ds-background-neutral-bold'), 'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 100, 25], 'circle-stroke-width': 2, 'circle-stroke-color': ink } });
    map.addLayer({ id: 'group-count', type: 'symbol', source: 'records', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': MAP_FONT, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': ink } });
    map.addLayer({
      id: 'pins',
      type: 'circle',
      source: 'records',
      filter: ['!', ['has', 'point_count']],
      paint: { 'circle-color': ['match', ['get', 'kind'], 'lead', tokenColour(colour.lead), 'visit', tokenColour(colour.visit), tokenColour(colour.project)], 'circle-radius': 13, 'circle-stroke-width': 2, 'circle-stroke-color': ink },
    });
    map.addLayer({ id: 'pin-letter', type: 'symbol', source: 'records', filter: ['!', ['has', 'point_count']], layout: { 'text-field': ['get', 'letter'], 'text-font': MAP_FONT, 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': ink } });
    const look = () => {
      const b = map.getBounds();
      setBounds({ w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() });
      const c = map.getCenter();
      if (map.getZoom() > 8) keepCentre({ lat: c.lat, lng: c.lng });
    };
    map.on('moveend', look);
    look();
    map.on('click', 'pins', (e) => {
      const keys = [...new Set((e.features ?? []).map((f) => String(f.properties.key)))];
      if (keys.length > 1) {
        setGroup(keys);
        set({ at: null });
      } else if (keys[0]) {
        setGroup(null);
        set({ at: keys[0] });
      }
    });
    map.on('click', 'groups', (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const source = map.getSource<GeoJSONSource>('records')!;
      const id = Number(f.properties.cluster_id);
      const centre = (f.geometry as unknown as { coordinates: [number, number] }).coordinates;
      void (async () => {
        const leaves = await source.getClusterLeaves(id, Infinity, 0);
        const items = leaves.map((l) => current.current.placed.find((x) => keyOf(x) === l.properties?.key)).filter((x): x is Placed => Boolean(x));
        // Records at one site never come apart, however far you zoom in.
        if (items.length && items.every((x) => samePlace(x.position, items[0]!.position))) {
          setGroup(items.map(keyOf));
          set({ at: null });
        } else map.easeTo({ center: centre, zoom: await source.getClusterExpansionZoom(id) });
      })().catch(() => undefined);
    });
    for (const layer of ['pins', 'groups']) {
      map.on('mouseenter', layer, () => map.getCanvas().classList.add('map-pointer'));
      map.on('mouseleave', layer, () => map.getCanvas().classList.remove('map-pointer'));
    }
    setDrawn((n) => n + 1);
    return () => {
      live.current = null;
    };
  };

  useEffect(() => {
    live.current?.map.getSource<GeoJSONSource>('records')?.setData(collection(placed.map((x) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [x.position.lng, x.position.lat] }, properties: { key: keyOf(x), kind: x.kind, letter: t.letter[x.kind] } }))));
  }, [placed, drawn]);

  // The circle around the person, and a mark where they are.
  useEffect(() => {
    const m = live.current;
    if (!m) return;
    m.map.getSource<GeoJSONSource>('near')?.setData(collection(me ? [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [circle(me, km)] }, properties: {} }] : []));
    if (!me) return;
    const dot = document.createElement('span');
    dot.className = 'map-me';
    dot.title = t.you;
    const mark: Marker = new m.lib.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(m.map);
    return () => {
      mark.remove();
    };
  }, [me, km, drawn]);

  // Fit to what the filters show; new data for the same filters does not move the map under someone's finger.
  const fitFor = me ? `me:${me.lat},${me.lng},${km}` : settled ? query : null;
  const fitted = useRef<string | null>(null);
  useEffect(() => {
    const map = live.current?.map;
    if (!map || !fitFor || fitted.current === fitFor) return;
    const picked = !me && current.current.at && current.current.placed.find((x) => keyOf(x) === current.current.at);
    if (!me && !picked && current.current.at && show === 'open') return;
    fitted.current = fitFor;
    if (picked) return;
    const points: Array<[number, number]> = me ? circle(me, km) : current.current.placed.map((x) => [x.position.lng, x.position.lat]);
    if (!points.length) return;
    const lng = points.map((p) => p[0]);
    const lat = points.map((p) => p[1]);
    map.fitBounds([Math.min(...lng), Math.min(...lat), Math.max(...lng), Math.max(...lat)], { padding: 48, maxZoom: 14, duration: 0 });
  }, [fitFor, drawn, me, km, show]);

  // The chosen record: a ring around its pin, brought into view.
  const picked = selected ? keyOf(selected) : null;
  useEffect(() => {
    const m = live.current;
    const x = current.current.placed.find((p) => keyOf(p) === picked);
    if (!m || !x) return;
    const ring = document.createElement('span');
    ring.className = 'map-ring';
    ring.textContent = t.letter[x.kind];
    ring.dataset.kind = x.kind;
    const mark = new m.lib.Marker({ element: ring }).setLngLat([x.position.lng, x.position.lat]).addTo(m.map);
    m.map.easeTo({ center: [x.position.lng, x.position.lat], zoom: Math.max(13, m.map.getZoom()) });
    return () => {
      mark.remove();
    };
  }, [picked, drawn]);

  const near = async () => {
    setLocating('busy');
    const p = await findMe();
    setLocating(p ? null : 'failed');
    if (!p) return;
    setGroup(null);
    set({ at: null });
    setMe(p);
  };

  const together = group?.map((k) => byKey.get(k)).filter((x): x is Placed => Boolean(x)) ?? [];
  const inView = placed.filter((x) => !bounds || inside(x.position, bounds));
  const listed = me ? [...inView].sort((a, b) => distanceKm(me, a.position) - distanceKm(me, b.position)) : inView;
  const choices = <T extends string>(o: Record<T, string>) => (Object.entries(o) as Array<[T, string]>).map(([value, label]) => ({ value, label }));
  const which = choices({ open: t.open, all: t.all });
  const dates = choices(t.visitDates);
  if (!may.length) return <EmptyState header={t.title} />;

  return (
    <>
      <PageHeader title={t.title} />
      <div className="toolbar map-toolbar">
        {may.length > 1 && (
          <div className="map-kinds" role="group" aria-label={t.show}>
            {may.map((k) => (
              <button key={k} type="button" className="map-kind" aria-pressed={kinds.includes(k)} onClick={() => set({ kinds: may.filter((x) => (x === k ? !kinds.includes(k) : kinds.includes(x))).join(',') || 'none', at: null })}>
                <span className="map-letter" data-kind={k} aria-hidden="true">
                  {t.letter[k]}
                </span>
                {t.kinds[k]}
              </button>
            ))}
          </div>
        )}
        <div className="toolbar-search">
          <Textfield isCompact aria-label={t.search} placeholder={t.search} value={text} onChange={(e) => setText(e.currentTarget.value)} />
        </div>
        {seesOthers && (
          <div className="toolbar-select">
            <PersonSelect label={t.person} teams only={sees ?? undefined} clearable placeholder={t.everyone} value={person} onChange={(v) => set({ person: v, at: null })} />
          </div>
        )}
        <div className="toolbar-select">
          <Select aria-label={t.which} spacing="compact" options={which} value={which.find((o) => o.value === show)} onChange={(o) => set({ show: o?.value === 'all' ? 'all' : null, at: null })} />
        </div>
        {kinds.includes('visit') && (
          <div className="toolbar-select">
            <Select aria-label={t.dates} spacing="compact" options={dates} value={dates.find((o) => o.value === visits)} onChange={(o) => set({ visits: o && o.value !== 'all' ? o.value : null, at: null })} />
          </div>
        )}
        {me ? (
          <>
            <div className="map-radius">
              <Select aria-label={t.within} spacing="compact" options={RADII.map((n) => ({ value: n, label: `${t.within} ${t.km(n)}` }))} value={{ value: km, label: `${t.within} ${t.km(km)}` }} onChange={(o) => o && setKm(o.value)} />
            </div>
            <Button onClick={() => setMe(null)}>{t.nearOff}</Button>
          </>
        ) : (
          <Button isLoading={locating === 'busy'} onClick={() => void near()}>
            {t.near}
          </Button>
        )}
      </div>
      {locating === 'failed' && <ErrorNotice error={new Error(t.noLocation)} />}
      <ErrorNotice error={q.error} />
      {q.data?.cut && <p className="muted">{t.cut}</p>}
      <div className="map-layout">
        <div ref={stage} className="map-stage">
          <MapCanvas label={t.canvas} onReady={onReady} />
          {(selected || together.length > 0) && (
            <section className="map-card" aria-label={selected?.name ?? t.onePlace(together.length)}>
              <span className="map-card-close">
                <IconButton
                  icon={CrossIcon}
                  label={t.close}
                  appearance="subtle"
                  spacing="compact"
                  onClick={() => {
                    setGroup(null);
                    set({ at: null });
                  }}
                />
              </span>
              {selected ? (
                <Card x={selected} me={me} onChange={q.data?.mayEdit.includes(selected.kind) ? () => setSetting(selected) : undefined} />
              ) : (
                <>
                  <strong>{t.onePlace(together.length)}</strong>
                  <ul className="map-rows">
                    {together.map((x) => (
                      <Row key={keyOf(x)} x={x} onOpen={() => open(x)} />
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
        </div>
        <div className="map-list">
          {q.isPending && kinds.length > 0 ? (
            <Loading />
          ) : (
            <>
              <p className="map-list-head" role="status">
                {placed.length ? t.inView(listed.length) : t.nothing}
              </p>
              {placed.length > 0 && !listed.length && <p className="muted">{t.nothingHere}</p>}
              <ul className="map-rows">
                {listed.slice(0, ROWS).map((x) => (
                  <Row key={keyOf(x)} x={x} on={picked === keyOf(x)} away={me ? distanceKm(me, x.position) : null} onOpen={() => open(x)} />
                ))}
              </ul>
              {listed.length > ROWS && <p className="muted">{t.more(ROWS)}</p>}
              {missing.length > 0 && !me && (
                <details className="map-missing">
                  <summary>{t.missing(missing.length)}</summary>
                  <p className="muted">{t.missingHint}</p>
                  <ul className="map-rows">
                    {missing.slice(0, ROWS).map((x) => (
                      <li key={keyOf(x)} className="map-row">
                        <span className="map-letter" data-kind={x.kind} title={t.kind[x.kind]}>
                          {t.letter[x.kind]}
                        </span>
                        <span className="map-row-text">
                          <Link to={`${recordPath[x.kind]}/${x.id}`}>{x.name}</Link>
                          <span className="muted">{x.address ?? numberOf(x)}</span>
                        </span>
                        {q.data?.mayEdit.includes(x.kind) && (
                          <Button spacing="compact" onClick={() => setSetting(x)}>
                            {t.set}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {missing.length > ROWS && <p className="muted">{t.more(ROWS)}</p>}
                </details>
              )}
            </>
          )}
        </div>
      </div>
      {setting && <SetPlace kind={setting.kind} id={setting.id} name={setting.name} address={setting.address} position={setting.position} onClose={() => setSetting(null)} />}
    </>
  );
}

function Row({ x, on, away, onOpen }: { x: MapItem; on?: boolean; away?: number | null; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="map-row" aria-pressed={on} onClick={onOpen}>
        <span className="map-letter" data-kind={x.kind} title={t.kind[x.kind]}>
          {t.letter[x.kind]}
        </span>
        <span className="map-row-text">
          <span className="map-row-name">{x.name}</span>
          <span className="muted">{[away != null && t.away(away), x.when && formatDateTime(x.when), statusOf(x), x.address].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
    </li>
  );
}

function Card({ x, me, onChange }: { x: Placed; me: Point | null; onChange?: () => void }) {
  return (
    <>
      <span className="map-card-title">
        <span className="map-letter" data-kind={x.kind} title={t.kind[x.kind]}>
          {t.letter[x.kind]}
        </span>
        <strong>{x.name}</strong>
        <Lozenge>{statusOf(x)}</Lozenge>
      </span>
      <span className="muted">{[numberOf(x), x.when && formatDateTime(x.when), x.person].filter(Boolean).join(' · ')}</span>
      {x.address && <span>{x.address}</span>}
      <span className="muted">{[me && t.away(distanceKm(me, x.position)), t.from[x.position.from]].filter(Boolean).join(' · ')}</span>
      <span className="quick-actions">
        <LinkButton appearance="primary" href={`${recordPath[x.kind]}/${x.id}`}>
          {t.openRecord}
        </LinkButton>
        <LinkButton href={directionsTo(x.position)} target="_blank">
          {t.directions}
        </LinkButton>
        {x.phone && <LinkButton href={`tel:${x.phone}`}>{labels.leads.call}</LinkButton>}
        {onChange && (
          <Button appearance="subtle" onClick={onChange}>
            {t.change}
          </Button>
        )}
      </span>
    </>
  );
}
