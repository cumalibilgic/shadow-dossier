import { useApp } from '../../AppContext';
import { hasChanges, originalCourse, withChange, withFork, withoutChange } from '../../engine/branchEngine';
import { courseText } from '../../engine/comparisonEngine';
import type { Run } from '../../engine/eventEngine';
import { valueLabel } from '../../engine/text';
import type { Decision, Scenario, SettingValue } from '../../engine/types';

interface Props { scenario: Scenario; original: Run; decision: Decision; onChange: (d: Decision) => void }

export function SettingsPanel({ scenario, original, decision, onChange }: Props) {
  const { t, tx, lang } = useApp();
  const moments = original.results.filter((r) => r.occurred);
  return (
    <div className="settings">
      <label className="field">
        <span>{t('My decision takes effect', 'Kararım ne zaman geçerli olsun?')}</span>
        <select value={decision.forkAfter} onChange={(e) => onChange(withFork(decision, Number(e.target.value)))}>
          <option value={-1}>{t('From the very start', 'En baştan')}</option>
          {moments.map((r) => <option key={r.index} value={r.index}>{t('After', 'Şundan sonra:')} {scenario.events[r.index].time} {tx(scenario.events[r.index].title)}</option>)}
        </select>
      </label>
      <ul className="setting-list">
        {scenario.settings.map((s) => {
          // What the original does with this setting from the chosen moment on.
          const course = originalCourse(original, s.id, decision.forkAfter);
          const changed = Object.hasOwn(decision.changes, s.id);
          // A setting that changes later has no single original value, so following it is its own choice.
          const followable = changed || course.length > 1;
          const value = changed ? decision.changes[s.id] : followable ? undefined : course[0].value;
          const set = (v: SettingValue) => onChange(withChange(decision, original, s.id, v));
          const choices = s.options?.map((o) => o.value) ?? [true, false];
          return (
            <li key={s.id} className={changed ? 'changed' : ''}>
              <h3 id={`set-${s.id}`}>{tx(s.label)}</h3>
              <p>{tx(s.description)}</p>
              <div className="segmented" role="group" aria-labelledby={`set-${s.id}`}>
                {followable && <button aria-pressed={!changed} onClick={() => onChange(withoutChange(decision, s.id))}>{t('As it happened', 'Olduğu gibi')}</button>}
                {choices.map((v) => <button key={String(v)} aria-pressed={v === value} onClick={() => set(v)}>{capital(valueLabel(scenario, s.id, v, lang), lang)}</button>)}
              </div>
              {followable && <p className="was">{t('Original from this moment', 'Bu andan sonra özgün hâli')}: {courseText(scenario, s.id, course, lang)}</p>}
            </li>
          );
        })}
      </ul>
      {hasChanges(decision) && <button onClick={() => onChange({ forkAfter: -1, changes: {} })}>{t('Undo all changes', 'Bütün değişiklikleri geri al')}</button>}
    </div>
  );
}

const capital = (s: string, lang: string) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
