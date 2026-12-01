import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Root from './Root';
import { sources } from './meetings';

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
  expect(screen.getByRole('link', {name: /City hearing notices/})).toHaveAttribute('href', sources.hearings);
  expect(fetcher).not.toHaveBeenCalled();
});

test('archived decision separates the recorded outcome and invented replies', async () => {
  const fetcher = openPublic('/meetings/center-street');
  expect(screen.getByText(/This hearing is closed/)).toBeVisible();
  expect(screen.getByRole('link', {name: 'Read the Commission minutes'})).toHaveAttribute('href', sources.minutes);
  await userEvent.click(screen.getByText('Example of an opt-in official reply'));
  expect(screen.getByText(/Alex Reed · fictional council member/)).toBeVisible();
  expect(screen.getByRole('link', {name: /current official comment/})).toHaveAttribute('href', '/meetings#remote');
  expect(fetcher).not.toHaveBeenCalled();
});

test('residency examples use only preset cases and a local sample question', async () => {
  const fetcher = openPublic('/meetings/eligibility');
  const actor = userEvent.setup();
  for (const summary of document.querySelectorAll('summary')) {
    await actor.click(summary);
    expect(summary.parentElement).toHaveAttribute('open');
  }
  await actor.click(screen.getByRole('button', {name: 'Preview a question as Maple'}));
  expect(screen.getByRole('status')).toHaveTextContent(/eligible resident \(fictional\)/);
  await actor.click(screen.getByRole('button', {name: 'Hide sample question'}));
  expect(screen.queryByRole('status')).toBeNull();
  expect(document.querySelector('form,input,textarea')).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});
