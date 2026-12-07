import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Forum, {meetingDiscussionPath} from './Forum';
import MeetingComments from './MeetingComments';

const topic = {slug: 'city-services', title: 'City services', question: 'What would you like to know about parking?', post_count: 0};
const entry = {id: 7, alias: 'Maple', created_at: '2026-12-07T10:00:00Z', body: 'Where are the plans?'};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
});

test('a visitor can follow a topic link and read a posted question without signing in', async () => {
  window.history.replaceState({}, '', '/forum#city-services');
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/forum/topics') return Response.json([topic]);
    if (url === '/api/forum/profile') return new Response(null, {status: 401});
    return Response.json({posts: [entry], next_before: null});
  });
  render(<Forum/>);
  expect(await screen.findByText(entry.body)).toBeVisible();
  expect(screen.getByText(entry.alias)).toBeVisible();
  expect(screen.getByRole('link', {name: /sign in to post/i})).toHaveAttribute('href', '/?next=%2Fforum%23city-services');
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a member can choose a public name and publish a message that appears in the thread', async () => {
  window.history.replaceState({}, '', '/forum#city-services');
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
  window.history.replaceState({}, '', '/forum#city-services');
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

test('meeting topics open their readers and other discussions remain in the forum', async () => {
  const slugs = ['center-street', 'main-street', 'budget', 'public-meetings'];
  vi.stubGlobal('fetch', async () => Response.json(slugs.map(slug => ({...topic, slug, title:slug}))));
  render(<Forum/>);
  for (const slug of slugs.slice(0, 3)) {
    const href = '/meetings/' + slug + '#general';
    expect(await screen.findByRole('link', {name:slug})).toHaveAttribute('href', href);
    expect(meetingDiscussionPath(slug)).toBe(href);
  }
  expect(screen.getByRole('link', {name:'public-meetings'})).toHaveAttribute('href', '#public-meetings');
});

test('off-page ancestors group replies, paginate without duplicates, and retain tombstones for removed roots', async () => {
  const root = {...entry, id:1, quote:'Parking', parent_id:null};
  const reply = {...entry, id:30, alias:'Oak', body:'What about deliveries?', parent_id:1};
  const second = {...root, id:2, alias:'', body:'', deleted:true};
  const excerpt = vi.fn();
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/forum/profile') return new Response(null, {status:401});
    if (url.endsWith('?passage=agenda')) return Response.json({posts:[reply], parents:[root], next_before:30});
    if (url.endsWith('?passage=agenda&before=30')) return Response.json({posts:[
      {...reply, id:20, parent_id:2, body:'Earlier reply'}, second, root,
    ], next_before:null});
    throw new Error(url);
  });
  const user = userEvent.setup();
  render(<MeetingComments slug="center-street" passage="agenda" returnPath="/meetings/center-street#agenda" onSelectQuote={excerpt}/>);
  const thread = await screen.findByRole('article', {name:'Post by Maple'});
  expect(within(thread).getByText(reply.body)).toBeVisible();
  await user.click(within(thread).getByRole('button', {name:'Show quoted passage: Parking'}));
  expect(excerpt).toHaveBeenCalledWith('Parking');
  await user.click(screen.getByRole('button', {name:'Show earlier messages'}));
  expect(await screen.findByText('Original post removed.')).toBeVisible();
  expect(screen.getByText('Earlier reply')).toBeVisible();
  expect(screen.getAllByText(root.body)).toHaveLength(1);
  expect(screen.getByRole('link', {name:'Sign in to post'})).toHaveAttribute('href','/?next=%2Fmeetings%2Fcenter-street%23agenda');
});

test('a selected passage survives guest sign-in before creating a thread', async () => {
  let signedIn = false;
  const requests: Record<string,unknown>[] = [];
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (url === '/api/forum/profile') return signedIn ? Response.json({id:'member', alias:'Oak', can_moderate:false}) : new Response(null, {status:401});
    if (url === '/api/auth/login') { signedIn = true; return Response.json({id:'member',username:'person',role:'user'}); }
    if (options?.method === 'POST') {
      const data = JSON.parse(String(options.body));
      requests.push(data);
      return Response.json({...entry, ...data});
    }
    return Response.json({posts:[],next_before:null});
  });
  const change = vi.fn();
  const user = userEvent.setup();
  const props = {slug:'center-street', passage:'agenda', quote:'Parking', returnPath:'/meetings/center-street#agenda', onChange:change};
  const view = render(<MeetingComments {...props}/>);
  await user.click(await screen.findByRole('button', {name:'Sign in to post'}));
  await user.type(screen.getByLabelText('Username'), 'person');
  await user.type(screen.getByLabelText('Password'), 'long-enough-password');
  await user.click(screen.getByRole('button', {name:'Sign in'}));
  await user.type(await screen.findByLabelText('Your message'), 'Can we see the plan?');
  view.rerender(<MeetingComments {...props} passage="participation" quote={undefined}/>);
  expect(await screen.findByLabelText('Your message')).toHaveValue('');
  view.rerender(<MeetingComments {...props} quote={undefined}/>);
  expect(await screen.findByLabelText('Your message')).toHaveValue('Can we see the plan?');
  await user.click(screen.getByRole('button',{name:'Post message'}));
  expect(await screen.findByText('Message posted.')).toBeVisible();
  expect(requests[0]).toMatchObject({body:'Can we see the plan?', passage:'agenda', quote:'Parking'});
  expect(change).toHaveBeenCalledTimes(1);
});

test('posts one level of replies, resolves and reopens threads, and keeps replies after deleting their root', async () => {
  const root = {...entry,id:60,alias:'Oak',passage:'agenda',quote:'Parking',parent_id:null};
  const changes: unknown[] = [];
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (url === '/api/forum/profile') return Response.json({id:'member', alias:'Oak', can_moderate:false});
    if (options?.method === 'PATCH') {
      changes.push(JSON.parse(String(options.body)));
      return Response.json(changes[changes.length-1]);
    }
    if (options?.method === 'DELETE') return new Response(null,{status:204});
    if (options?.method === 'POST') {
      const data = JSON.parse(String(options.body)); changes.push(data);
      return Response.json({...entry,id:61,alias:'Oak',body:data.body,parent_id:data.parent_id});
    }
    return Response.json({posts:[root],next_before:null});
  });
  const user = userEvent.setup();
  render(<MeetingComments slug="center-street" passage="agenda" returnPath="/meetings/center-street#agenda"/>);
  const first = await screen.findByRole('article',{name:'Post by Oak'});
  await user.click(within(first).getByRole('button',{name:'Reply'}));
  await user.type(screen.getByLabelText('Your reply'),'Here are the plans.');
  await user.click(screen.getByRole('button',{name:'Post reply'}));
  expect(await within(first).findByText('Here are the plans.')).toBeVisible();
  expect(changes[0]).toMatchObject({parent_id:60});
  expect(screen.getAllByRole('button',{name:'Reply'})).toHaveLength(1);
  await user.click(within(first).getByRole('button',{name:'Resolve thread'}));
  expect(await screen.findByText('Resolved',{exact:true})).toBeVisible();
  await user.click(within(first).getByRole('button',{name:'Reopen thread'}));
  expect(await within(first).findByRole('button',{name:'Resolve thread'})).toBeVisible();
  expect(changes.slice(1)).toEqual([{resolved:true},{resolved:false}]);
  await user.click(within(first).getAllByRole('button',{name:'Remove post'})[0]);
  await user.click(within(first).getByRole('button',{name:'Confirm removal'}));
  expect(await screen.findByText('Original post removed.')).toBeVisible();
  expect(screen.getByText('Here are the plans.')).toBeVisible();
});

test('a stored quote opens its older thread independently of the section’s first page', async () => {
  const root = {...entry, id:1, quote:'Plans & maps', parent_id:null};
  const recent = {...entry, id:99, body:'Unrelated recent post'};
  const props = {slug:'center-street', passage:'agenda', returnPath:'/meetings/center-street#agenda'};
  vi.stubGlobal('fetch', async (url: string) => {
    if (url === '/api/forum/profile') return new Response(null, {status:401});
    const params = new URL(url, 'http://localhost').searchParams;
    expect(params.get('passage')).toBe('agenda');
    if (params.get('quote') === root.quote) return Response.json({posts:[root], next_before:null});
    return Response.json({posts:[recent], next_before:99});
  });
  const view = render(<MeetingComments {...props}/>);
  expect(await screen.findByText(recent.body)).toBeVisible();
  view.rerender(<MeetingComments {...props} focusedQuote={root.quote}/>);
  expect(await screen.findByText(root.body)).toBeVisible();
  expect(screen.queryByText(recent.body)).not.toBeInTheDocument();
  view.rerender(<MeetingComments {...props}/>);
  expect(await screen.findByText(recent.body)).toBeVisible();
});
