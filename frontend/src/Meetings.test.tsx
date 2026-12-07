import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Root from './Root';
import { sources } from './meetingRecords';

afterEach(() => window.history.replaceState({}, '', '/'));

function openPublic(path: string) {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  window.history.replaceState({}, '', path);
  render(<Root/>);
  return fetcher;
}

test('anonymous visitors can filter public meetings and use official channels without an API call', async () => {
  const fetcher = openPublic('/meetings/');
  const actor = userEvent.setup();
  const body = screen.getByRole('combobox', {name: 'Public body'});
  expect(screen.getAllByRole('article')).toHaveLength(3);
  for (const [name, title] of [
    ['City Council', 'School budget goals for FY 2028'],
    ['School Board', 'School budget goals for FY 2028'],
    ['Planning Commission', 'Center Street apartments and parking garage'],
    ['Architectural Review Board', 'Exterior alterations on Main Street'],
  ]) {
    await actor.selectOptions(body, name);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(within(screen.getByRole('article')).getByRole('heading', {name: title})).toBeVisible();
  }
  expect(screen.getByRole('link', {name: /Community Development hearing notices/})).toHaveAttribute('href', sources.hearings);
  expect(fetcher).not.toHaveBeenCalled();
});

test('joint work session and archived cards report what their own agendas allow', async () => {
  openPublic('/meetings');
  const actor = userEvent.setup();
  const filter = screen.getByRole('combobox', {name: 'Public body'});
  for (const [body, route] of [['City Council', sources.council], ['School Board', sources.board]]) {
    await actor.selectOptions(filter, body);
    const card = screen.getByRole('article');
    expect(card).toHaveTextContent('Joint work session');
    expect(card).toHaveTextContent('no public-comment period or remote submission method');
    const remote = screen.getByRole('region', {name: 'Attend or comment remotely'});
    expect(within(remote).getByRole('heading', {name: body})).toBeVisible();
    expect(remote.querySelectorAll('a')[0]).toHaveAttribute('href', route);
    expect(document.querySelector('a[href="' + sources.hearings + '"]')).toBeNull();
  }
  await actor.selectOptions(filter, 'Architectural Review Board');
  expect(screen.getByRole('article')).toHaveTextContent('Archived board meeting');
  expect(screen.getByRole('article')).toHaveTextContent('The agenda included a public-comment period.');
  await actor.selectOptions(filter, 'Planning Commission');
  expect(screen.getByRole('article')).toHaveTextContent('Archived public hearing');
  expect(screen.getByRole('article')).toHaveTextContent('The hearing is closed.');
  expect(screen.getByRole('link', {name: /Community Development hearing notices/})).toHaveAttribute('href', sources.hearings);
});

test('the archived decision links directly to the Center Street discussion and official record', () => {
  const fetcher = openPublic('/meetings/center-street');
  expect(screen.getByText(/Hearing closed September 2/)).toBeVisible();
  expect(screen.getByRole('link', {name: 'Discuss Center Street in the forum'})).toHaveAttribute('href', '/forum#center-street');
  expect(screen.getByRole('link', {name: 'Read the Commission minutes'})).toHaveAttribute('href', sources.minutes);
  expect(screen.getByRole('link', {name: 'November 9 Council agenda'})).toHaveAttribute('href', sources.councilRezoningAgenda);
  expect(screen.getByRole('link', {name: 'Search Council minutes'})).toHaveAttribute('href', sources.city);
  expect(screen.getByRole('link', {name: /current official comment/})).toHaveAttribute('href', '/meetings#remote');
  expect(fetcher).not.toHaveBeenCalled();
});
