import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Forum from './Forum';

const topic = {slug: 'center-street', title: 'Center Street apartments and parking', question: 'What would you like to know about parking?', post_count: 0};
const entry = {id: 7, alias: 'Maple', created_at: '2026-12-07T10:00:00Z', body: 'Where are the plans?'};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

test('a visitor can follow a topic link and read a posted question without signing in', async () => {
  window.history.replaceState({}, '', '/forum#center-street');
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/forum/topics') return Response.json([topic]);
    if (url === '/api/forum/profile') return new Response(null, {status: 401});
    return Response.json({posts: [entry], next_before: null});
  });
  render(<Forum/>);
  expect(await screen.findByText(entry.body)).toBeVisible();
  expect(screen.getByText(entry.alias)).toBeVisible();
  expect(screen.getByRole('link', {name: /sign in to post/i})).toHaveAttribute('href', '/?next=%2Fforum%23center-street');
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a member can choose a public name and publish a message that appears in the thread', async () => {
  window.history.replaceState({}, '', '/forum#center-street');
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (url === '/api/forum/topics') return Response.json([topic]);
    if (url === '/api/forum/profile') return Response.json({id: 'member-1', alias: null, can_moderate: false});
    if (options?.method === 'POST') {
      const {alias, body, request_id} = JSON.parse(String(options.body));
      if (!request_id) return new Response(null,{status: 400});
      return Response.json({...entry, alias, body}, {status: 201});
    }
    return Response.json({posts: [], next_before: null});
  });
  const user = userEvent.setup();
  render(<Forum/>);
  await user.type(await screen.findByRole('textbox', {name: 'Public name'}), 'Oak');
  await user.type(screen.getByRole('textbox', {name: 'Your message'}), 'How do delivery trucks reach the shops?');
  await user.click(screen.getByRole('button', {name: 'Post message'}));
  expect(await screen.findByText('How do delivery trucks reach the shops?')).toBeVisible();
  expect(screen.getByRole('button', {name: 'Remove post'})).toBeVisible();
});

test.each([true, false])('expired drafts survive sign-in only for their original account (same account: %s)', async sameAccount => {
  window.history.replaceState({}, '', '/forum#center-street');
  let signedInAgain = false;
  const requests: {request_id: string; profile_id: string}[] = [];
  const firstId = '00000000-0000-4000-8000-000000000001';
  const secondId = '00000000-0000-4000-8000-000000000002';
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (url === '/api/forum/topics') return Response.json([topic]);
    if (url === '/api/forum/profile') return Response.json({alias: 'Oak', can_moderate: false, id: signedInAgain && !sameAccount ? secondId : firstId});
    if (url === '/api/auth/login') {
      signedInAgain = true;
      return Response.json({id: sameAccount ? firstId : secondId, username:'person', role:'user'});
    }
    if (options?.method === 'POST') {
      requests.push(JSON.parse(String(options.body)));
      return signedInAgain ? Response.json(entry) : new Response(null,{status:401});
    }
    return Response.json({posts: [], next_before: null});
  });
  const user = userEvent.setup();
  render(<Forum/>);
  await user.type(await screen.findByRole('textbox', {name:'Your message'}), 'What will the sidewalks look like?');
  await user.click(screen.getByRole('button', {name:'Post message'}));
  await user.type(await screen.findByLabelText('Username'), 'person');
  await user.type(screen.getByLabelText('Password'), 'long-enough-password');
  await user.click(screen.getByRole('button', {name:'Sign in'}));
  if (sameAccount) {
    expect(await screen.findByLabelText('Your message')).toHaveValue('What will the sidewalks look like?');
    await user.click(screen.getByRole('button', {name:'Post message'}));
    expect(await screen.findByText(entry.body)).toBeVisible();
    expect(requests[0].request_id).toEqual(requests[1].request_id);
    expect(requests[1].profile_id).toBe(firstId);
  } else {
    expect(await screen.findByLabelText('Your message')).toHaveValue('');
    expect(requests).toHaveLength(1);
  }
});
