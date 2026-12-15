import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Root from './Root';
import { meetings, sources } from './meetingRecords';

afterEach(() => {
  vi.unstubAllGlobals();
  window.getSelection()?.removeAllRanges();
  window.history.replaceState({}, '', '/');
});

function openPublic(path: string, quotes: Record<string, string[]> = {}) {
  const fetcher = vi.fn(async (url: string) => {
    if (url.endsWith('/passages')) return Response.json({quotes, counts: {general: 0, agenda: 0, recommendation: 2, council: 1, participation: 0}});
    if (url.endsWith('/profile')) return new Response(null, {status: 401});
    return Response.json({posts: [], next_before: null});
  });
  vi.stubGlobal('fetch', fetcher);
  window.history.replaceState({}, '', path);
  render(<Root/>);
  return fetcher;
}

test('filtering meetings exposes the matching record, official calendar and comment channel', async () => {
  const fetcher = openPublic('/meetings/');
  for (const meeting of meetings) {
    expect(screen.getByRole('link', {name: 'Read meeting record: ' + meeting.title}))
      .toHaveAttribute('href', '/meetings/' + meeting.id);
  }
  expect(screen.getByRole('link', {name: 'City meetings and minutes'})).toHaveAttribute('href', sources.city);
  const actor = userEvent.setup();
  const filter = screen.getByRole('combobox', {name: 'Public body'});
  for (const [body, title] of [
    ['City Council', 'School budget goals for FY 2028'],
    ['School Board', 'School budget goals for FY 2028'],
    ['Planning Commission', 'Center Street apartments and parking garage'],
    ['Architectural Review Board', 'Exterior alterations on Main Street'],
  ]) {
    await actor.selectOptions(filter, body);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(within(screen.getByRole('article')).getByRole('heading', {name: title})).toBeVisible();
  }
  expect(screen.getByRole('link', {name: /Community Development hearing notices/})).toHaveAttribute('href', sources.hearings);
  expect(fetcher).not.toHaveBeenCalled();
});

test.each(meetings)('the bookmarked participation section for $id identifies the document and thread', async meeting => {
  openPublic('/meetings/' + meeting.id + '#participation');
  expect(screen.getByRole('heading', {level: 1, name: meeting.title})).toBeVisible();
  expect(await screen.findByRole('button', {name: 'Public participation: 0 comments'})).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('complementary', {name: 'Comments on Public participation'})).toBeVisible();
  expect(screen.getByRole('link', {name: 'Official meeting agenda'})).toHaveAttribute('href', meeting.agenda);
  expect(screen.getByRole('link', {name: /current official comment/})).toHaveAttribute('href', '/meetings#remote');
});

test('section controls and text selection open the corresponding margin discussion', async () => {
  openPublic('/meetings/center-street');
  const actor = userEvent.setup();
  const recommendation = await screen.findByRole('button', {name: 'Commission recommendation: 2 comments'});
  recommendation.focus();
  await actor.keyboard('{Enter}');
  expect(window.location.hash).toBe('#recommendation');
  const panel = within(screen.getByRole('complementary', {name: 'Comments on Commission recommendation'}));
  expect(panel.getByText(/Anyone can read posts here.*does not send a comment to the City/)).toBeVisible();
  expect(panel.getByRole('link', {name: 'How to comment officially'})).toHaveAttribute('href', '/meetings#remote');
  const margin = screen.getByRole('complementary', {name: 'Comments on Commission recommendation'});
  expect(margin).toHaveFocus();
  expect(screen.getByRole('link', {name: 'Read the Commission minutes'})).toHaveAttribute('href', sources.minutes);
  expect(screen.getByRole('link', {name: 'November 9 Council agenda'})).toHaveAttribute('href', sources.councilRezoningAgenda);
  const paragraph = document.querySelector('[data-passage="council"]')!;
  const text = paragraph.firstChild!;
  const range = document.createRange();
  const repeated = 'Council';
  const last = text.textContent!.lastIndexOf(repeated);
  expect(last).toBeGreaterThan(text.textContent!.indexOf(repeated));
  range.setStart(text, last);
  range.setEnd(text, last + repeated.length);
  const native = window.getSelection()!;
  native.removeAllRanges();
  native.addRange(range);
  fireEvent(document, new Event('selectionchange'));
  const selected = range.toString();
  fireEvent.click(screen.getByRole('button', {name: 'Comment on selected text'}));
  expect(window.location.hash).toBe('#council');
  const marked = paragraph.querySelector('mark')!;
  expect(marked).toHaveTextContent(selected.trim());
  expect(marked.previousSibling?.textContent?.length).toBe(last);
  expect(screen.getByRole('complementary', {name: 'Comments on Council consideration'})).toHaveFocus();
});

test('persisted quotes survive reopening and overlapping comments are independently reachable', async () => {
  openPublic('/meetings/center-street', {recommendation: ['ten affordable units', 'affordable units and advance notice']});
  const paragraph = document.querySelector('[data-passage="recommendation"]')!;
  const overlap = await within(paragraph as HTMLElement).findByText('affordable units', {selector: 'mark'});
  expect(paragraph).toHaveTextContent('ten affordable units and advance notice');
  expect(document.querySelector('aside blockquote')).toBeNull();
  const native = window.getSelection()!;
  const range = document.createRange();
  range.selectNodeContents(overlap);
  native.removeAllRanges();
  native.addRange(range);
  fireEvent(document, new Event('selectionchange'));
  fireEvent.click(overlap);
  expect(window.location.hash).toBe('');
  expect(screen.getByRole('button', {name: 'Comment on selected text'})).toBeVisible();

  native.removeAllRanges();
  fireEvent(document, new Event('selectionchange'));
  await userEvent.click(overlap);
  const choices = screen.getByRole('group', {name: 'Which quote?'});
  await userEvent.click(within(choices).getByRole('button', {name: 'affordable units and advance notice'}));
  const margin = screen.getByRole('complementary', {name: 'Comments on Commission recommendation'});
  expect(margin).toHaveFocus();
  expect(margin.querySelector('.cg-current-quote')).toHaveTextContent('affordable units and advance notice');
  expect(window.location.hash).toBe('#recommendation');
});

test('each occurrence of an ambiguous stored quote is marked, and the clicked occurrence is selected', async () => {
  const repeatedQuote = 'Council';
  openPublic('/meetings/center-street', {council: [repeatedQuote]});
  const paragraph = document.querySelector<HTMLElement>('[data-passage="council"]')!;
  const matches = await within(paragraph).findAllByText('Council', {selector: 'mark'});
  expect(matches.length).toBeGreaterThan(1);
  await userEvent.click(matches[matches.length - 1]);
  expect(matches.map(mark => mark.dataset.selected)).toEqual(matches.map((_, i) => String(i === matches.length - 1)));
  expect(window.location.hash).toBe('#council');
  const disclosure = screen.getByText('Quoted passages (1)');
  disclosure.focus();
  await userEvent.keyboard('{Enter}');
  const choice = screen.getByRole('button', {name: repeatedQuote});
  choice.focus();
  await userEvent.keyboard('{Enter}');
  expect(matches.every(mark => mark.dataset.selected === 'true')).toBe(true);
  expect(screen.getByRole('complementary')).toHaveFocus();
});
