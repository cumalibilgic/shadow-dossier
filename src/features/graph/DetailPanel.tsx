import { useApp } from '../../AppContext';
import { InlineGlyph, InlineStatus, kindLabel } from '../../components/icons';
import { SourceList } from '../../components/SourceList';
import { statusText } from '../../engine/comparisonEngine';
import { nodeHistory, type EventResult, type Moment, type Run } from '../../engine/eventEngine';
import { edgeSettings, nodeView, type CarriedData } from '../../engine/scenarioEngine';
import { settingLabel, valueLabel } from '../../engine/text';
import type { Edge, Scenario } from '../../engine/types';
import { EvidenceCard } from '../evidence/EvidenceCard';
import type { Selection } from './Graph';
import { DataList } from './GraphExtras';

interface Props { scenario: Scenario; run: Run; moment: Moment; selected: Selection; onSelect: (s: Selection | null) => void; onJump: (cursor: number) => void; onSettings: () => void }

export function DetailPanel({ scenario, run, moment, selected, onSelect, onJump, onSettings }: Props) {
  const { t, tx, lang } = useApp();
  const label = (id: string) => tx(scenario.nodes.find((n) => n.id === id)!.label);
  const eventsBlock = (title: string, results: EventResult[]) => results.length > 0 && (
    <section>
      <h3>{title}</h3>
      <ul className="plain">{results.map((r) => <li key={r.eventId}><button className="linklike" aria-current={r.index === moment.cursor ? 'step' : undefined} onClick={() => onJump(r.index)}><time>{scenario.events[r.index].time}</time> {tx(scenario.events[r.index].title)}</button></li>)}</ul>
    </section>
  );
  const settingsBlock = (ids: string[]) => (
    <section>
      <h3>{t('Related settings', 'İlgili ayarlar')}</h3>
      {ids.length ? (
        <>
          <ul className="plain">{ids.map((id) => <li key={id}>{settingLabel(scenario, id, lang)}: <b>{valueLabel(scenario, id, moment.settings[id], lang)}</b></li>)}</ul>
          <button className="linklike" onClick={onSettings}>{t('Change a setting', 'Bir ayarı değiştir')}</button>
        </>
      ) : <p className="muted">{t('No setting affects this.', 'Bunu etkileyen bir ayar yok.')}</p>}
    </section>
  );

  /** Who can read what arrived. Protection on the way is a separate question, answered by the status above. */
  const reading = (edge: Edge, items: CarriedData[]) => {
    const sealed = items.filter((c) => !c.readable).length;
    const to = label(edge.to);
    return !items.length ? '' : !sealed ? t(`${to} can read everything that arrived.`, `${to} gelenlerin hepsini okuyabilir.`)
      : sealed === items.length ? t(`${to} received this but cannot read any of it.`, `${to} bunu aldı ama hiçbirini okuyamaz.`)
      : t(`${to} can read the filled shapes. The hollow ones only pass through or arrive sealed.`, `${to} içi dolu şekilleri okuyabilir. İçi boş olanlar yalnızca geçer ya da kapalı gelir.`);
  };

  if (selected.kind === 'edge') {
    const edge = scenario.edges.find((e) => e.id === selected.id);
    if (!edge) return null;
    const state = moment.edges[edge.id];
    return (
      <div className="detail">
        <p className="kicker">{t('Connection', 'Bağlantı')}</p>
        <h2>{tx(edge.label)}</h2>
        <p>
          <button className="linklike" onClick={() => onSelect({ kind: 'node', id: edge.from })}>{label(edge.from)}</button> → <button className="linklike" onClick={() => onSelect({ kind: 'node', id: edge.to })}>{label(edge.to)}</button>
        </p>
        <p><InlineStatus status={state.status} /> {statusText(state.status, lang)}</p>
        {edge.note && <p>{tx(edge.note)}</p>}
        <section>
          <h3>{t('What it has carried', 'Taşıdığı veriler')}</h3>
          {state.uses ? <><DataList scenario={scenario} items={state.moved} /><p className="reading">{reading(edge, state.moved)}</p></> : <p className="muted">{t('Not used up to this moment.', 'Bu ana kadar kullanılmadı.')}</p>}
        </section>
        {eventsBlock(t('Used by', 'Kullanan olaylar'), run.results.filter((r) => r.edge?.id === edge.id && r.index <= moment.cursor))}
        <section>
          <h3>{t('What it would carry under the current settings', 'Geçerli ayarlarla taşıyacağı veriler')}</h3>
          {state.open ? <DataList scenario={scenario} items={state.carries} /> : <p className="muted">{t('Nothing. The path is closed.', 'Hiçbir şey. Yol kapalı.')}</p>}
        </section>
        {settingsBlock(edgeSettings(edge))}
      </div>
    );
  }

  const node = scenario.nodes.find((n) => n.id === selected.id);
  if (!node) return null;
  const view = nodeView(scenario, node.id, moment.settings);
  const history = nodeHistory(scenario, run, moment.cursor, node.id);
  const can = (readable: boolean) => view.access.filter((a) => a.readable === readable);
  const keeps = moment.persistent.filter((x) => x.node === node.id);
  const handles = moment.transient.filter((x) => x.node === node.id);
  const evidence = scenario.evidence.filter((e) => e.node === node.id);
  const connections = (edges: Edge[], other: 'from' | 'to') =>
    edges.length ? (
      <ul className="plain">
        {edges.map((e) => <li key={e.id}><InlineStatus status={moment.edges[e.id].status} /> <button className="linklike" onClick={() => onSelect({ kind: 'edge', id: e.id })}>{label(e[other])}: {tx(e.label)}</button></li>)}
      </ul>
    ) : <p className="muted">{t('None', 'Yok')}</p>;
  const typed = (x: { type: string; readable: boolean }) => {
    const type = scenario.dataTypes.find((d) => d.id === x.type)!;
    return <><InlineGlyph glyph={type.glyph} readable={x.readable} /> {tx(type.label)}{!x.readable && <span className="muted"> · {t('unreadable copy', 'okunamayan kopya')}</span>}</>;
  };

  return (
    <div className="detail">
      <p className="kicker">{kindLabel(node.kind, lang)}</p>
      <h2>{tx(node.label)}</h2>
      <p>{tx(node.role)}</p>
      {evidence.length > 0 && <section><h3>{t('Evidence here', 'Buradaki kanıtlar')}</h3><div className="stack">{evidence.map((e) => <EvidenceCard key={e.id} scenario={scenario} evidence={e} />)}</div></section>}
      <section>
        <h3>{t('Received so far', 'Şimdiye kadar aldığı')}</h3><DataList scenario={scenario} items={history.received} />
        <h3>{t('Sent so far', 'Şimdiye kadar gönderdiği')}</h3><DataList scenario={scenario} items={history.sent} />
      </section>
      <section>
        <h3>{t('Keeps after this moment', 'Bu andan sonra da sakladığı')}</h3>
        {keeps.length ? <ul className="data-list">{keeps.map((k, i) => <li key={i}>{typed(k)}</li>)}</ul> : <p className="muted">{t('Nothing so far', 'Şimdilik hiçbir şey')}</p>}
        {handles.length > 0 && <><h3>{t('Handles only for this moment', 'Yalnızca şu an işlediği')}</h3><ul className="data-list">{handles.map((k, i) => <li key={i}>{typed(k)}</li>)}</ul></>}
      </section>
      <section>
        <h3>{t('Could read under the current settings', 'Geçerli ayarlarla okuyabileceği')}</h3><DataList scenario={scenario} items={can(true)} />
        {can(false).length > 0 && <><h3>{t('Could receive but not read', 'Alabileceği ama okuyamayacağı')}</h3><DataList scenario={scenario} items={can(false)} /></>}
        <p className="small muted">{t('This is what its connections allow, not proof that it happened.', 'Bu, bağlantılarının izin verdiğidir; gerçekleştiğinin kanıtı değildir.')}</p>
      </section>
      {eventsBlock(t('Events here so far', 'Buradaki olaylar'), history.events)}
      <section><h3>{t('Incoming', 'Gelen bağlantılar')}</h3>{connections(view.incoming, 'from')}</section>
      <section><h3>{t('Outgoing', 'Giden bağlantılar')}</h3>{connections(view.outgoing, 'to')}</section>
      {settingsBlock(view.settings)}
      <section><h3>{t('Sources', 'Kaynaklar')}</h3><SourceList refs={node.sources?.length ? node.sources : scenario.sources} /></section>
    </div>
  );
}
