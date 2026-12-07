import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { SignInForm } from './Login';
import './forum.css';

interface Post {
  id: number;
  alias: string;
  body: string;
  created_at: string;
  passage?: string | null;
  quote?: string | null;
  parent_id?: number | null;
  deleted?: boolean;
  resolved?: boolean;
}
interface Page { posts: Post[]; parents?: Post[]; next_before: number | null }
interface Profile { id: string; alias: string | null; can_moderate: boolean }
type Member = Profile | 'guest' | 'loading' | 'unavailable';
interface DiscussionProps {
  slug: string;
  passage?: string;
  quote?: string;
  returnPath: string;
  onChange?: () => void;
  onSelectQuote?: (quote: string) => void;
  focusedQuote?: string;
}

interface Draft {
  alias: string;
  body: string;
  quote?: string;
  submission?: {payload: string; id: string};
}
type DraftStore = Map<string, Draft>;

const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York',
});

function useMembership() {
  const [member, setMember] = useState<Member>('loading');
  const [attempt, setAttempt] = useState(0);
  function refresh() {
    setMember('loading');
    setAttempt(value => value + 1);
  }
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch('/api/forum/profile', {signal: controller.signal, cache: 'no-store'});
        if (!response.ok && response.status !== 401) throw new Error();
        const result: Member = response.status === 401 ? 'guest' : await response.json();
        if (!controller.signal.aborted) setMember(result);
      } catch {
        if (!controller.signal.aborted) setMember('unavailable');
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);
  return {member, setMember, refresh};
}

function Composer({slug, passage, quote, parent, profile, drafts, draftKey, onPost, onDiscard, checkProfile}: {
  slug: string; passage?: string; quote?: string; parent?: Post;
  profile: Profile; drafts: DraftStore; draftKey: string; onPost: (post: Post) => void;
  onDiscard: () => void; checkProfile: () => void;
}) {
  const formId = useId();
  const [draft, setDraft] = useState<Draft>(() => drafts.get(draftKey) ?? {alias: '', body: ''});
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [expired, setExpired] = useState(false);
  function remember(next: Draft) {
    if (!next.body && !next.alias) drafts.delete(draftKey);
    else drafts.set(draftKey, next);
    setDraft(next);
  }
  const anchoredQuote = draft.body ? draft.quote : quote;
  async function publish(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const body = draft.body.trim();
    if (!body) { setError('Enter a message to post.'); return; }
    const payload = {
      profile_id: profile.id, alias: profile.alias || draft.alias.trim(), body,
      ...(parent ? {parent_id: parent.id} : passage ? {passage, quote: anchoredQuote || null} : {}),
    };
    const fingerprint = JSON.stringify(payload);
    const submission = draft.submission?.payload === fingerprint
      ? draft.submission : {payload: fingerprint, id: crypto.randomUUID()};
    remember({...draft, submission});
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/forum/topics/' + slug + '/posts', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({...payload, request_id: submission.id}),
      });
      if (response.status === 401) { setExpired(true); return; }
      if (!response.ok) {
        const details = await response.json().catch(() => null);
        setError(details?.error || 'Could not publish your message. Please try again.');
        return;
      }
      const post: Post = await response.json();
      remember({alias: '', body: ''});
      onPost(post);
    } catch { setError('Could not confirm your post. Try sending it again.'); }
    finally { setSending(false); }
  }
  if (expired) return <section className="forum-composer" aria-labelledby={formId + '-resume'}>
    <h3 id={formId + '-resume'}>Sign in to continue your draft</h3>
    <p>Your message is still in this tab. Sign in with the same account to return to it.</p>
    <SignInForm onSignedIn={account => {
      if (account.id !== profile.id) {
        drafts.clear();
        checkProfile();
      }
      setExpired(false);
    }}/>
    <button type="button" onClick={() => { remember({alias:'', body:''}); onDiscard(); }}>Discard draft</button>
  </section>;
  return <form className="forum-composer" onSubmit={publish}>
    <h3>{parent ? 'Reply to ' + parent.alias : passage ? 'Start a thread' : 'Join the discussion'}</h3>
    {!parent && anchoredQuote && <blockquote>{anchoredQuote}</blockquote>}
    {!parent && quote && draft.body && draft.quote !== quote &&
      <button type="button" onClick={() => remember({...draft, quote})}>Use selected quote</button>}
    {profile.alias ? <p>Posting as <strong>{profile.alias}</strong></p> : <>
      <label htmlFor={formId + '-alias'}>Public name</label>
      <input id={formId + '-alias'} value={draft.alias} onChange={e => remember({...draft, alias: e.target.value})}
        required disabled={sending} minLength={2} maxLength={32} autoComplete="off" aria-describedby={formId + '-help'}/>
      <small id={formId + '-help'}>Choose a name to appear on all your posts.</small>
    </>}
    <label htmlFor={formId + '-body'}>{parent ? 'Your reply' : 'Your message'}</label>
    <textarea id={formId + '-body'} value={draft.body} onChange={e => remember({...draft, body:e.target.value, quote:anchoredQuote})}
      required maxLength={2000} rows={3} disabled={sending}/>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={sending}>{sending ? 'Posting…' : parent ? 'Post reply' : 'Post message'}</button>
  </form>;
}

function mergePosts(previous: Post[], next: Page) {
  const byId = new Map(previous.map(p => [p.id, p]));
  for (const post of [...next.posts, ...(next.parents ?? [])]) {
    // Deletions are permanent; otherwise prefer the newly fetched root status.
    if (!byId.get(post.id)?.deleted) byId.set(post.id, post);
  }
  return [...byId.values()];
}

type DisplayPage = {posts: Post[]; next_before: number | null};
function ThreadPanel({slug, passage, quote, returnPath, onChange, onSelectQuote, focusedQuote, drafts, membership}: DiscussionProps & {
  drafts: DraftStore; membership: ReturnType<typeof useMembership>;
}) {
  const {member, setMember, refresh} = membership;
  const base = '/api/forum/topics/' + slug + '/posts';
  const params = new URLSearchParams();
  if (passage) params.set('passage', passage);
  if (passage && passage !== 'general' && focusedQuote) params.set('quote', focusedQuote);
  const query = params.size ? '?' + params.toString() : '';
  const [page, setPage] = useState<DisplayPage>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [paging, setPaging] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmId, setConfirmId] = useState<number>();
  const [replyId, setReplyId] = useState<number>();
  const [acting, setActing] = useState(false);
  const [showSignIn, setShowSignIn] = useState(false);
  const composerBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    async function load() {
      try {
        const response = await fetch(base + query, {signal: controller.signal, cache:'no-store'});
        if (!response.ok) throw new Error();
        const data: Page = await response.json();
        if (!controller.signal.aborted) setPage({posts: mergePosts([], data), next_before: data.next_before});
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }
    void load();
    return () => controller.abort();
  }, [base, query, attempt]);
  async function older() {
    if (!page?.next_before || paging) return;
    setPaging(true);
    setActionError('');
    try {
      const response = await fetch(base + query + (query ? '&' : '?') + 'before=' + page.next_before, {cache:'no-store'});
      if (!response.ok) throw new Error();
      const data: Page = await response.json();
      setPage(current => current && ({posts: mergePosts(current.posts, data), next_before: data.next_before}));
    } catch { setActionError('Earlier messages could not load. Try again.'); }
    finally { setPaging(false); }
  }
  async function moderate(post: Post, action: 'remove' | 'resolve') {
    if (acting) return;
    setActing(true);
    setActionError('');
    try {
      const removing = action === 'remove';
      const response = await fetch('/api/forum/posts/' + post.id + (removing ? '' : '/resolution'), removing
        ? {method: 'DELETE'}
        : {method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({resolved: !post.resolved})});
      if (response.status === 401) { refresh(); setConfirmId(undefined); return; }
      if (!response.ok && !(removing && response.status === 404)) throw new Error();
      setPage(current => current && ({...current, posts: current.posts.map(p => p.id !== post.id ? p : removing
        ? {...p, deleted:true, body:'', alias:'', quote:null} : {...p, resolved:!post.resolved})}));
      setConfirmId(undefined);
      if (replyId === post.id && (removing || !post.resolved)) setReplyId(undefined);
      setNotice(removing ? 'Post removed.' : post.resolved ? 'Thread reopened.' : 'Thread resolved.');
      onChange?.();
    } catch { setActionError('Could not update the post. Try again.'); }
    finally { setActing(false); }
  }
  const signIn = '/?next=' + encodeURIComponent(returnPath);
  const replyTo = page?.posts.find(p => p.id === replyId && !p.deleted && !p.resolved);
  const draftKey = JSON.stringify([typeof member === 'object' ? member.id : null, slug, passage, replyTo?.id, replyTo ? null : focusedQuote]);
  function showPost(post: Post, root: boolean) {
    if (post.deleted) return <p className="forum-removed">Original post removed.</p>;
    const mayManage = typeof member === 'object' && (member.can_moderate || member.alias === post.alias);
    return <>
      <div className="forum-byline"><strong>{post.alias}</strong><time dateTime={post.created_at}>{dateFormat.format(new Date(post.created_at))} ET</time></div>
      {root && passage && post.quote && <blockquote className="forum-quote">
        {onSelectQuote ? <button type="button" onClick={() => onSelectQuote(post.quote!)} aria-label={'Show quoted passage: ' + post.quote}>{post.quote}</button> : post.quote}
      </blockquote>}
      <p>{post.body}</p>
      {root && post.resolved && <strong className="forum-resolved">Resolved</strong>}
      <div className="forum-post-actions">
        {root && passage && typeof member === 'object' && !post.resolved && <button type="button" onClick={() => {
          setReplyId(post.id);
          requestAnimationFrame(() => composerBox.current?.querySelector('textarea')?.focus());
        }}>Reply</button>}
        {root && passage && mayManage && <button type="button" disabled={acting || paging} onClick={() => void moderate(post, 'resolve')}>{post.resolved ? 'Reopen thread' : 'Resolve thread'}</button>}
        {mayManage && (confirmId === post.id ? <div className="forum-remove">
          <span>Remove this public post?</span>
          <button disabled={acting || paging} onClick={() => void moderate(post, 'remove')}>Confirm removal</button>
          <button disabled={acting || paging} onClick={() => setConfirmId(undefined)}>Keep post</button>
        </div> : <button className="forum-remove-link" onClick={() => setConfirmId(post.id)}>Remove post</button>)}
      </div>
    </>;
  }
  const posts = page?.posts ?? [];
  const replies = new Map<number, Post[]>();
  for (const post of posts) {
    if (post.parent_id != null && !post.deleted) {
      const thread = replies.get(post.parent_id) ?? [];
      thread.push(post);
      replies.set(post.parent_id, thread);
    }
  }
  const roots = posts.filter(p => p.parent_id == null && (!p.deleted || replies.has(p.id)));
  const latest = (post: Post) => (replies.get(post.id) ?? []).reduce((id, reply) => Math.max(id, reply.id), post.id);
  roots.sort((a,b) => latest(b) - latest(a));
  return <>
    {failed && <div role="alert">Messages could not load. <button onClick={() => setAttempt(attempt + 1)}>Try again</button></div>}
    {!failed && !page && <p role="status">Loading messages…</p>}
    {page && <>
      {!roots.length && <p>{focusedQuote ? 'No comments on this quote yet.' : passage === 'general' ? 'No general comments yet.' : passage ? 'No comments on this passage yet.' : 'No messages yet. Start the conversation.'}</p>}
      {roots.map(root => <article key={root.id} className="forum-post" data-selected={Boolean(focusedQuote && root.quote === focusedQuote) || undefined} aria-label={root.deleted ? 'Discussion thread' : 'Post by ' + root.alias}>
        {showPost(root, true)}
        {replies.get(root.id)?.sort((a,b) => a.id-b.id).map(reply => <article key={reply.id} className="forum-reply" aria-label={'Reply by ' + reply.alias}>
          {showPost(reply, false)}
        </article>)}
      </article>)}
      {page.next_before && <button onClick={() => void older()} disabled={paging || acting}>{paging ? 'Loading…' : 'Show earlier messages'}</button>}
    </>}
    {actionError && <p role="alert">{actionError}</p>}
    {notice && <p role="status">{notice}</p>}
    {member === 'guest' && (quote
      ? showSignIn ? <section className="forum-composer">
          <h3>Sign in to comment</h3>
          <blockquote>{quote}</blockquote>
          <SignInForm onSignedIn={() => {setShowSignIn(false); refresh();}}/>
        </section> : <button className="forum-sign-in" onClick={() => setShowSignIn(true)}>Sign in to post</button>
      : <a className="forum-sign-in" href={signIn}>Sign in to post</a>)}
    {member === 'unavailable' && <p role="alert">Could not check your sign-in. <button onClick={refresh}>Check again</button></p>}
    {typeof member === 'object' && page && <div ref={composerBox}>
      {replyTo && <button onClick={() => setReplyId(undefined)}>Back to new thread</button>}
      <Composer key={draftKey} slug={slug} passage={passage} quote={focusedQuote || quote} parent={replyTo} profile={member}
        drafts={drafts} draftKey={draftKey} onDiscard={() => setMember('guest')} checkProfile={refresh} onPost={post => {
          setMember(current => typeof current === 'object' && current.id === member.id ? {...current, alias:post.alias} : current);
          setPage(current => current && ({...current, posts: [post, ...current.posts.filter(p => p.id !== post.id)]}));
          setReplyId(undefined);
          setNotice(post.parent_id ? 'Reply posted.' : 'Message posted.');
          onChange?.();
        }}/>
    </div>}
  </>;
}

export default function MeetingComments(props: DiscussionProps) {
  const [drafts] = useState<DraftStore>(() => new Map());
  const membership = useMembership();
  return <ThreadPanel key={JSON.stringify([props.slug, props.passage, props.focusedQuote])} {...props} membership={membership} drafts={drafts}/>;
}
