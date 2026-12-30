import { runBranches } from './branchEngine';
import { compare, courseText, describeEffects, recordText, statusText, usedEdges } from './comparisonEngine';
import { evaluateAll, judge, linkedEvidence, linkMeaning, type HypothesisStatus } from './evidenceEvaluator';
import { pick, settingLabel, valueLabel } from './text';
import type { CaseProgress, InlineSource, Lang, Scenario } from './types';

export interface Report {
  /** Goes up when a field changes meaning or disappears. */
  reportVersion: 1;
  generator: 'Shadow Dossier';
  language: Lang;
  fictional: true;
  case: { id: string; number: string; title: string; question: string };
  complete: boolean;
  evidence: { id: string; time: string; source: string; foundAt: string; title: string; observation: string }[];
  conclusion: { statement: string; status: HypothesisStatus; accepted: boolean; explanation: string; basedOn: string[]; supporting: string[]; contradicting: string[] } | null;
  note: string;
  hypotheses: { statement: string; status: HypothesisStatus; linked: string[]; decidedBy: string[] }[];
  uncertain: string[];
  originalTimeline: { time: string; title: string }[];
  originalPaths: { path: string; data: string[]; status: string }[];
  alternative: {
    from: string;
    settings: { name: string; from: string; to: string }[];
    effects: { text: string; why: string[] }[];
    /** Functions and lasting records found in both timelines. */
    unchanged: string[];
  } | null;
  sources: { title: string; url: string }[];
  limitations: string[];
}

export const statusLabel = (s: HypothesisStatus, lang: Lang): string =>
  ({
    unexamined: ['Not examined yet', 'Henüz incelenmedi'],
    insufficient: ['Not enough evidence', 'Yetersiz kanıt'],
    supported: ['Supported by evidence', 'Kanıtla destekleniyor'],
    contradicted: ['Contradicted by evidence', 'Kanıtla çelişiyor'],
  })[s][lang === 'tr' ? 1 : 0];

export function buildReport(scenario: Scenario, progress: CaseProgress, lang: Lang, resolve: (s: string | InlineSource) => InlineSource | undefined): Report {
  const tr = lang === 'tr';
  const { original, alternative } = runBranches(scenario, progress.decision);
  const evaluations = evaluateAll(scenario, progress.links);
  const statement = (id: string) => pick(scenario.hypotheses.find((h) => h.id === id)?.statement ?? id, lang);
  const verdict = progress.conclusion ? judge(scenario, progress.links, progress.conclusion) : null;
  const node = (id: string) => pick(scenario.nodes.find((n) => n.id === id)?.label ?? id, lang);
  const type = (id: string) => pick(scenario.dataTypes.find((d) => d.id === id)?.label ?? id, lang);

  const supported = evaluations.filter((e) => e.status === 'supported');
  const uncertain = evaluations
    .filter((e) => e.status === 'insufficient' || e.status === 'unexamined')
    .map((e) =>
      e.undecidable
        ? tr ? `“${statement(e.hypothesis)}”: bu vakada bunu doğrulayacak ya da eleyecek kanıt yok.` : `“${statement(e.hypothesis)}”: this case holds no evidence that could confirm or rule it out.`
        : tr ? `“${statement(e.hypothesis)}”: bağlanan kanıtlar karar vermeye yetmiyor.` : `“${statement(e.hypothesis)}”: the linked evidence does not settle it.`,
    );
  if (supported.length > 1)
    uncertain.unshift(tr ? `Kanıtlar aynı anda ${supported.length} açıklamayı destekliyor; hangisinin tek neden olduğu söylenemez.` : `The evidence supports ${supported.length} explanations at once; it cannot single one out.`);
  const unseen = scenario.evidence.length - progress.examined.length;
  if (unseen > 0) uncertain.push(tr ? `${unseen} kanıt kartı incelenmedi.` : `${unseen} evidence card(s) were not examined.`);

  const used = usedEdges(original);
  const comparison = alternative && compare(scenario, original, alternative);
  const effects = alternative ? describeEffects(scenario, original, alternative, lang) : [];
  const linkedTo = (id: string, meaning: string) => linkedEvidence(progress.links, id).filter((from) => linkMeaning(scenario, { from, to: id }).meaning === meaning);
  const fork = progress.decision.forkAfter < 0 ? undefined : scenario.events[progress.decision.forkAfter];
  return {
    reportVersion: 1,
    generator: 'Shadow Dossier',
    language: lang,
    fictional: true,
    case: { id: scenario.id, number: scenario.number, title: pick(scenario.title, lang), question: pick(scenario.question, lang) },
    complete: !!verdict?.accepted,
    evidence: scenario.evidence
      .filter((e) => progress.examined.includes(e.id))
      .map((e) => ({ id: e.id, time: e.time, source: pick(e.source, lang), foundAt: node(e.node), title: pick(e.title, lang), observation: pick(e.observation, lang) })),
    conclusion: verdict && {
      statement: statement(verdict.evaluation.hypothesis), status: verdict.evaluation.status, accepted: verdict.accepted,
      explanation: pick(verdict.explanation, lang), basedOn: linkedEvidence(progress.links, verdict.evaluation.hypothesis),
      supporting: linkedTo(verdict.evaluation.hypothesis, 'supports'), contradicting: linkedTo(verdict.evaluation.hypothesis, 'contradicts'),
    },
    note: progress.note,
    hypotheses: evaluations.map((e) => ({ statement: statement(e.hypothesis), status: e.status, linked: linkedEvidence(progress.links, e.hypothesis), decidedBy: e.decidedBy })),
    uncertain,
    originalTimeline: original.results.filter((r) => r.occurred).map((r) => ({ time: scenario.events[r.index].time, title: pick(scenario.events[r.index].title, lang) })),
    originalPaths: scenario.edges.flatMap((e) => {
      const state = used.get(e.id);
      if (!state) return [];
      return [{
        path: `${node(e.from)} → ${node(e.to)}`, status: statusText(state.status, lang),
        data: state.carries.map((c) => type(c.type) + (c.readable ? '' : tr ? ' (alıcı okuyamaz)' : ' (receiver cannot read)')),
      }];
    }),
    alternative: comparison && {
      from: fork ? `${fork.time} ${pick(fork.title, lang)}` : tr ? 'en baştan' : 'the very start',
      settings: comparison.changedSettings.map((s) => ({
        name: settingLabel(scenario, s.setting, lang), from: courseText(scenario, s.setting, s.from, lang), to: valueLabel(scenario, s.setting, s.to, lang),
      })),
      effects: effects.filter((e) => e.kind !== 'outcomeKept').map(({ text, why }) => ({ text, why })),
      unchanged: [
        ...effects.filter((e) => e.kind === 'outcomeKept').map((e) => e.text),
        ...comparison.keptTraces.map((x) => (tr ? `Kayıt yine duruyor: ${recordText(scenario, x, lang)}` : `Record still kept: ${recordText(scenario, x, lang)}`)),
      ],
    },
    sources: scenario.sources.flatMap((s) => {
      const source = resolve(s);
      return source ? [{ title: source.title, url: source.url }] : [];
    }),
    limitations: tr
      ? ['Kişiler, şirketler ve olaylar kurgusaldır.', 'Model gerçek sistemleri basitleştirir; yalnızca vakada tanımlı bağımlılıkları neden sayar.', 'Ayarlar her olayın gerçekleştiği anda okunur.', 'Bu rapor bir güvenlik denetimi değildir.']
      : ['People, companies and events are fictional.', 'The model simplifies real systems and counts only dependencies defined in the case as causes.', 'Settings are read at the moment each event happens.', 'This report is not a security audit.'],
  };
}

/** Keeps user-written text from turning into markup when the file is rendered elsewhere. */
const esc = (s: string) => s.replace(/[\\`*_[\]<>#|]/g, '\\$&').replace(/\s*\n\s*/g, ' ');

export function toMarkdown(r: Report): string {
  const t = (en: string, tr: string) => (r.language === 'tr' ? tr : en);
  const none = t('None.', 'Yok.');
  const bullets = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join('\n') : none);
  const sections: [string, string][] = [
    [t('Question', 'Soru'), esc(r.case.question)],
    [t('Conclusion', 'Sonuç'), r.conclusion
      ? `**${esc(r.conclusion.statement)}**\n\n${t('Status', 'Durum')}: ${statusLabel(r.conclusion.status, r.language)}\n\n${esc(r.conclusion.explanation)}\n\n${t('Linked evidence', 'Bağlanan kanıtlar')}: ${r.conclusion.basedOn.join(', ') || none}\n\n${t('Speaks for it', 'Destekleyen')}: ${r.conclusion.supporting.join(', ') || none}\n\n${t('Speaks against it', 'Çelişen')}: ${r.conclusion.contradicting.join(', ') || none}`
      : t('No conclusion was submitted.', 'Bir sonuç sunulmadı.')],
    ...(r.note.trim() ? [[t('Investigator’s note', 'Araştırmacının notu'), esc(r.note)] as [string, string]] : []),
    [t('Examined evidence', 'İncelenen kanıtlar'), bullets(r.evidence.map((e) => `**${e.id}** (${e.time}, ${esc(e.source)}, ${esc(e.foundAt)}) ${esc(e.title)}: ${esc(e.observation)}`))],
    [t('All hypotheses', 'Bütün hipotezler'), bullets(r.hypotheses.map((h) => `${esc(h.statement)}: ${statusLabel(h.status, r.language)}${h.linked.length ? ` (${h.linked.join(', ')})` : ''}`))],
    [t('What stays uncertain', 'Belirsiz kalan noktalar'), bullets(r.uncertain.map(esc))],
    [t('Original timeline', 'Özgün zaman çizelgesi'), bullets(r.originalTimeline.map((e) => `${e.time} ${esc(e.title)}`))],
    [t('Original data paths', 'Özgün veri yolları'), bullets(r.originalPaths.map((p) => `${esc(p.path)}: ${esc(p.data.join(', '))}; ${p.status}`))],
    [t('Alternative timeline', 'Alternatif zaman çizelgesi'), r.alternative
      ? `${t('Branches from', 'Ayrıldığı an')}: ${esc(r.alternative.from)}\n\n${bullets(r.alternative.settings.map((s) => `${esc(s.name)}: ${esc(s.from)} → ${esc(s.to)}`))}\n\n### ${t('What changed', 'Neler değişti')}\n\n${bullets(r.alternative.effects.map((e) => `${esc(e.text)}\n${e.why.map((w) => `  - ${esc(w)}`).join('\n')}`))}\n\n### ${t('What stayed the same', 'Neler aynı kaldı')}\n\n${bullets(r.alternative.unchanged.map(esc))}`
      : t('No alternative was tried.', 'Alternatif denenmedi.')],
    [t('Further reading', 'İlgili eğitim kaynakları'), bullets(r.sources.map((s) => `[${esc(s.title)}](${s.url.replace(/[()\s]/g, encodeURIComponent)})`))],
    [t('Limits of this model', 'Modelin sınırları'), bullets(r.limitations)],
  ];
  return [
    `# Shadow Dossier ${esc(r.case.number)}: ${esc(r.case.title)}`,
    `> ${t('Everything in this report is fictional. It describes a simplified model, not a security audit.', 'Bu rapordaki her şey kurgusaldır. Basitleştirilmiş bir modeli anlatır, güvenlik denetimi değildir.')}`,
    ...sections.map(([h, b]) => `## ${h}\n\n${b}`),
  ].join('\n\n') + '\n';
}
