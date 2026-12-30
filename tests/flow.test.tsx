// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { App } from '../src/App';
import { AppProvider } from '../src/AppContext';
import { STORAGE_KEY } from '../src/data/progress';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root;

const text = () => document.body.textContent!;
const button = (label: string, within: ParentNode = document) =>
  [...within.querySelectorAll<HTMLElement>('button, a')].find((b) => (b.getAttribute('aria-label') ?? b.textContent)!.trim().startsWith(label))!;
const click = (label: string, within?: ParentNode) => act(async () => button(label, within).click());
const card = (id: string) => document.querySelector(`[data-card="${id}"]`)!;
const go = (hash: string) => act(async () => {
  location.hash = hash;
  dispatchEvent(new Event('hashchange'));
});
const connect = async (from: string, to: string) => {
  await click('Connect', card(from));
  await click('Connect here', card(to));
};

beforeEach(async () => {
  localStorage.clear();
  location.hash = '';
  window.scrollTo = () => {};
  // The wide layout, where the board measures cards and draws threads.
  window.matchMedia = ((query: string) => ({ matches: query.includes('min-width'), addEventListener() {}, removeEventListener() {} })) as any;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  await act(async () => root.render(<AppProvider><App /></AppProvider>));
});
afterEach(() => act(async () => root.unmount()));

it('solves case 001, tries an alternative and reaches the report', async () => {
  expect(text()).toContain('How did the app know the region');
  await go('#/case/invisible-trace/board');
  for (let i = 0; i < 6; i++) await click('Examine');
  // The pressed button is gone, so focus must have moved to the opened card.
  expect(document.activeElement?.closest('.evidence')).toBeTruthy();
  await connect('E5', 'H3');
  await click('This is my conclusion', card('H3'));
  expect(text()).toContain('Not proven yet');
  await connect('E2', 'H3');
  await connect('E6', 'H3');
  await connect('E5', 'E6');
  expect(document.querySelectorAll('.threads .thread')).toHaveLength(4);
  await click('This is my conclusion', card('H3'));
  expect(text()).toContain('Your evidence holds up');

  await go('#/case/invisible-trace/universe');
  await click('Decisions');
  await click('Off', document.querySelectorAll('.setting-list > li')[2]);
  await click('See the ripples');
  expect(text()).toContain('Did not happen: “Near Mavikent?” appears');
  await go('#/case/invisible-trace/compare');
  expect(text()).toContain('Still works: Seeing a forecast');
  await go('#/case/invisible-trace/report');
  expect(text()).toContain('The case is solved. The report is ready.');
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).cases['invisible-trace'].conclusion).toBe('H3');
});

it('switches the whole interface to Turkish and remembers it', async () => {
  await click('TR, Türkçe');
  expect(text()).toContain('Dijital İz Araştırma Laboratuvarı');
  expect(document.documentElement.lang).toBe('tr');
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).lang).toBe('tr');
});

it('saves a studio case that can then be played', async () => {
  await go('#/studio');
  await click('Save');
  await go('#/case/my-case/universe');
  expect(text()).toContain('How could this have happened?');
});

it('switching location off from the very start is a real alternative', async () => {
  await go('#/case/invisible-trace/universe');
  await click('Decisions');
  const location = () => document.querySelectorAll('.setting-list > li')[0];
  expect(button('As it happened', location()).getAttribute('aria-pressed')).toBe('true');
  await click('Off', location());
  expect(button('Off', location()).getAttribute('aria-pressed')).toBe('true');
  expect(location().textContent).toContain('Approximate, then Off (09:01)');
  await go('#/case/invisible-trace/compare');
  expect(text()).toContain('Did not happen: Location permission switched off');
  await go('#/case/invisible-trace/universe');
  await click('As it happened', location());
  expect(document.querySelector('.lane.alternative')).toBeNull();
});

const type = (value: string) => act(async () => {
  const input = document.querySelector<HTMLInputElement>('.studio .fields input')!;
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const typed = () => document.querySelector<HTMLInputElement>('.studio .fields input')!.value;

it('keeps an unsaved studio draft when leaving the page', async () => {
  await go('#/studio');
  await type('My draft');
  await go('#/network');
  await go('#/studio');
  expect(typed()).toBe('My draft');
});

it('imports a case with a taken id as a copy', async () => {
  await go('#/studio');
  await type('Mine');
  await click('Save');
  const own = JSON.parse(localStorage.getItem(STORAGE_KEY)!).custom[0];
  const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [new File([JSON.stringify({ ...own, title: 'Theirs' })], 'x.json')] });
  await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 20)); });
  expect(typed()).toBe('Theirs');
  await click('Save');
  const { custom } = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
  expect(custom.map((c: any) => [c.id, c.title])).toEqual([['my-case', 'Mine'], ['my-case-2', 'Theirs']]);
});

it('guides the investigation, and stops when asked to', async () => {
  await go('#/case/invisible-trace/universe');
  const guide = () => document.querySelector('.guide');
  expect(guide()!.textContent).toContain('Numbered tags on the map mark evidence');
  await go('#/case/invisible-trace/board');
  for (let i = 0; i < 6; i++) await click('Examine');
  expect(guide()!.textContent).toContain('connect each one');
  await connect('E2', 'H3');
  expect(guide()!.textContent).toContain('choose it as your conclusion');
  await click('This is my conclusion', card('H3'));
  expect(guide()!.textContent).toContain('does not carry this conclusion');
  await connect('E6', 'H3');
  await click('This is my conclusion', card('H3'));
  expect(guide()!.textContent).toContain('Solved');
  await click('Hide tips');
  expect(guide()).toBeNull();
  expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).hints).toBe(false);
});

it('never drops keyboard focus while connecting cards', async () => {
  await go('#/case/invisible-trace/board');
  for (let i = 0; i < 6; i++) await click('Examine');
  const press = async (label: string, within: ParentNode) => {
    button(label, within).focus();
    await click(label, within);
    expect(document.activeElement, label).not.toBe(document.body);
  };
  await press('Connect', card('E2'));
  await press('Stop connecting', card('E2'));
  await press('Connect', card('E2'));
  await press('Connect here', card('H3'));
  await press('Remove link', card('H3'));
  expect(document.activeElement).toBe(card('H3').querySelector('h3'));
  await connect('E2', 'H3');
  await press('This is my conclusion', card('H3'));
  expect(document.activeElement!.textContent).toBe('Not proven yet');
});

it('clears all progress but keeps cases built in the studio', async () => {
  await go('#/studio');
  await click('Save');
  await go('#/case/invisible-trace/board');
  await click('Examine');
  await go('#/');
  expect(text()).toContain('Continue investigation');
  window.confirm = () => true;
  await click('Clear all progress');
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
  expect([saved.cases, saved.custom.length]).toEqual([{}, 1]);
  expect(text()).toContain('Start investigation');
});

it('names the part of the draft that needs fixing', async () => {
  await go('#/studio');
  await type('');
  expect(document.querySelector('.errors')!.textContent).toContain('Case name.');
  expect(button('Save').hasAttribute('disabled')).toBe(true);
});

it('handles an unknown case address', async () => {
  await go('#/case/%E0%A4%A/universe');
  expect(text()).toContain('No such case');
});
