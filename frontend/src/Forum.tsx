import { useEffect, useRef, useState, type FormEvent } from 'react';
import { SignInForm } from './Login';
import SiteHeader from './SiteHeader';
import './forum.css';

interface Topic { slug: string; title: string; question: string; post_count: number }
interface Post { id: number; alias: string; body: string; created_at: string }
interface Page { posts: Post[]; next_before: number | null }
interface Profile { id: string; alias: string | null; can_moderate: boolean }
type Membership = Profile | 'guest' | 'loading' | 'unavailable';

const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/New_York',
});

async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {signal, cache: 'no-store'});
  if (!response.ok) throw new Error('Request failed');
  return response.json();
}

function Composer({slug, profile, onPost, onExpired, checkProfile}: {
  slug: string; profile: Profile; onPost: (post: Post) => void; onExpired: () => void; checkProfile: () => void;
}) {
  const [alias, setAlias] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [expired, setExpired] = useState(false);
  const submission = useRef<{body: string; alias: string; id: string} | null>(null);
  async function publish(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    const name = profile.alias || alias.trim();
    const message = body.trim();
    if (!message) { setError('Enter a message to post.'); return; }
    if (submission.current?.body !== message || submission.current.alias !== name) {
      submission.current = {body: message, alias: name, id: crypto.randomUUID()};
    }
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/forum/topics/' + slug + '/posts', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({profile_id: profile.id, alias: name, body: message, request_id: submission.current.id}),
      });
      if (!response.ok) {
        if (response.status === 401) { setExpired(true); return; }
        const details = await response.json().catch(() => null);
        setError(details?.error || 'Could not publish your message. Please try again.');
        return;
      }
      const post: Post = await response.json();
      onPost(post);
      submission.current = null;
      setBody('');
    } catch { setError('Could not confirm your post. Try sending it again.'); }
    finally { setSending(false); }
  }
  if (expired) return <section className="forum-composer" aria-labelledby="resume-draft">
    <h3 id="resume-draft">Sign in to continue your draft</h3>
    <p>Your message is still in this tab. Sign in with the same account to return to it.</p>
    <SignInForm onSignedIn={account => {
      if (account.id !== profile.id) {
        setBody('');
        setAlias('');
        submission.current = null;
        checkProfile();
      }
      setExpired(false);
    }}/>
    <button type="button" onClick={onExpired}>Discard draft</button>
  </section>;
  return <form className="forum-composer" onSubmit={publish}>
    <h3>Join the discussion</h3>
    {profile.alias ? <p>Posting as <strong>{profile.alias}</strong></p> : <>
      <label htmlFor="forum-alias">Public name</label>
      <input id="forum-alias" value={alias} onChange={e => setAlias(e.target.value)} required
        disabled={sending} minLength={2} maxLength={32} autoComplete="off" aria-describedby="forum-alias-help"/>
      <small id="forum-alias-help">Choose a name to appear on all your posts.</small>
    </>}
    <label htmlFor="forum-body">Your message</label>
    <textarea id="forum-body" value={body} onChange={e => setBody(e.target.value)}
      required maxLength={2000} rows={3} disabled={sending}/>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={sending}>{sending ? 'Posting…' : 'Post message'}</button>
  </form>;
}

function Discussion({topic, member, updateProfile, onExpired, changeCount, checkProfile}: {
  topic: Topic; member: Membership; updateProfile: (alias: string) => void;
  onExpired: () => void; changeCount: (amount: number) => void; checkProfile: () => void;
}) {
  const base = '/api/forum/topics/' + topic.slug + '/posts';
  const [page, setPage] = useState<Page>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [paging, setPaging] = useState(false);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmId, setConfirmId] = useState<number>();
  const [removing, setRemoving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    read<Page>(base, controller.signal)
      .then(value => { if (!controller.signal.aborted) setPage(value); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [base, retry]);
  async function older() {
    if (!page?.next_before || paging) return;
    setPaging(true);
    setActionError('');
    try {
      const next = await read<Page>(base + '?before=' + page.next_before);
      setPage(current => current && ({posts: [...current.posts, ...next.posts], next_before: next.next_before}));
    } catch { setActionError('Earlier messages could not load. Try again.'); }
    finally { setPaging(false); }
  }
  async function remove(id: number) {
    if (removing) return;
    setRemoving(true);
    setActionError('');
    try {
      const response = await fetch('/api/forum/posts/' + id, {method: 'DELETE'});
      if (response.status === 401) { onExpired(); setConfirmId(undefined); return; }
      if (!response.ok && response.status !== 404) throw new Error();
      setPage(current => current && ({...current, posts: current.posts.filter(p => p.id !== id)}));
      setConfirmId(undefined);
      changeCount(-1);
      setNotice('Post removed.');
    } catch { setActionError('Could not remove the post. Try again.'); }
    finally { setRemoving(false); }
  }
  const signIn = '/?next=' + encodeURIComponent('/forum#' + topic.slug);
  return <>
    <a className="forum-back" href="/forum">All forum discussions</a>
    <h1>{topic.title}</h1>
    <p className="forum-lede">{topic.question}</p>
    {topic.slug === 'center-street' && <a href="/meetings/center-street">Read the Center Street decision</a>}
    <section className="forum-conversation" aria-labelledby="messages-title">
      <h2 id="messages-title">Discussion</h2>
      {failed && <div role="alert">Messages could not load. <button onClick={() => setRetry(retry + 1)}>Try again</button></div>}
      {!failed && !page && <p role="status">Loading messages…</p>}
      {page && <>
        {!page.posts.length && <p>No messages yet. Start the conversation.</p>}
        {page.posts.map(post => <article key={post.id} className="forum-post" aria-label={'Post by ' + post.alias}>
          <div className="forum-byline"><strong>{post.alias}</strong><time dateTime={post.created_at}>{dateFormat.format(new Date(post.created_at))} ET</time></div>
          <p>{post.body}</p>
          {typeof member === 'object' && (member.can_moderate || member.alias === post.alias) && (
            confirmId === post.id ? <div className="forum-remove">
              <span>Remove this public post?</span>
              <button disabled={removing} onClick={() => void remove(post.id)}>Confirm removal</button>
              <button disabled={removing} onClick={() => setConfirmId(undefined)}>Keep post</button>
            </div> : <button className="forum-remove-link" onClick={() => setConfirmId(post.id)}>Remove post</button>
          )}
        </article>)}
        {page.next_before && <button onClick={() => void older()} disabled={paging}>{paging ? 'Loading…' : 'Show earlier messages'}</button>}
      </>}
      {actionError && <p role="alert">{actionError}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
    {member === 'guest' && <a className="forum-sign-in" href={signIn}>Sign in to post</a>}
    {member === 'unavailable' && <p role="alert">Could not check your sign-in. <button onClick={checkProfile}>Check again</button></p>}
    {typeof member === 'object' && page && <Composer key={member.id} slug={topic.slug} profile={member} onExpired={onExpired} checkProfile={checkProfile} onPost={post => {
      updateProfile(post.alias);
      setPage(current => current && ({...current, posts: [post, ...current.posts.filter(p => p.id !== post.id)]}));
      if (!page.posts.some(p => p.id === post.id)) changeCount(1);
      setNotice('Message posted.');
    }}/>}
  </>;
}

export default function Forum() {
  const [slug, setSlug] = useState(() => window.location.hash.slice(1));
  const [topics, setTopics] = useState<Topic[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [member, setMember] = useState<Membership>('loading');
  const [profileAttempt, setProfileAttempt] = useState(0);
  useEffect(() => {
    const change = () => { setSlug(window.location.hash.slice(1)); };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    read<Topic[]>('/api/forum/topics', controller.signal)
      .then(value => { if (!controller.signal.aborted) setTopics(value); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/forum/profile', {signal: controller.signal, cache: 'no-store'})
      .then(async response => {
        if (response.status === 401) return 'guest' as const;
        if (!response.ok) throw new Error();
        return await response.json() as Profile;
      })
      .then(value => { if (!controller.signal.aborted) setMember(value); })
      .catch(() => { if (!controller.signal.aborted) setMember('unavailable'); });
    return () => controller.abort();
  }, [profileAttempt]);
  const topic = topics?.find(item => item.slug === slug);
  const pageTitle = topic?.title || 'Community forum';
  useEffect(() => { document.title = pageTitle + ' · Manassas Service Guide'; }, [pageTitle]);
  const previousSlug = useRef(slug);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (previousSlug.current !== slug) {
      previousSlug.current = slug;
      content.current?.focus();
    }
  }, [slug]);
  return <main className="forum">
    <SiteHeader current="forum"/>
    <div className="forum-content" ref={content} tabIndex={-1}>
      {topic ? <Discussion key={slug} topic={topic} member={member}
        updateProfile={alias => setMember(current => typeof current === 'object' ? {...current, alias} : current)}
        onExpired={() => setMember('guest')} checkProfile={() => setProfileAttempt(value => value + 1)}
        changeCount={amount => setTopics(current => current?.map(item => item.slug === slug
          ? {...item, post_count: Math.max(0,item.post_count + amount)} : item))}/>
        : <>
          <h1>Community forum</h1>
          <p className="forum-lede">Talk with your neighbors about the decisions and services shaping Manassas.</p>
          {failed && <div role="alert">Discussions could not load. <button onClick={() => setAttempt(attempt + 1)}>Try again</button></div>}
          {!failed && !topics && <p role="status">Loading discussions…</p>}
          {topics && <>
            {slug && <p role="status">That discussion could not be found. Choose a topic below.</p>}
            <section aria-label="Discussion topics" className="forum-topics">{topics.map(t =>
              <article key={t.slug}>
                <span className="forum-count">{t.post_count} {t.post_count === 1 ? 'message' : 'messages'}</span>
                <h2><a href={'#' + t.slug}>{t.title}</a></h2>
                <p>{t.question}</p>
              </article>
            )}</section>
          </>}
        </>}
    </div>
  </main>;
}
