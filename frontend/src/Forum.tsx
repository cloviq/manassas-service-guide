import { useEffect, useRef, useState } from 'react';
import SiteHeader from './SiteHeader';
import MeetingComments from './MeetingComments';
import { meetings } from './meetingRecords';
import './forum.css';

interface Topic { slug: string; title: string; question: string; post_count: number }
export function meetingDiscussionPath(slug: string) {
  return meetings.some(meeting => meeting.id === slug) ? '/meetings/' + slug + '#general' : null;
}

export default function Forum() {
  const [slug, setSlug] = useState(() => window.location.hash.slice(1));
  const [topics, setTopics] = useState<Topic[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const readerPath = meetingDiscussionPath(slug);
  useEffect(() => {
    const change = () => setSlug(window.location.hash.slice(1));
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  useEffect(() => {
    if (readerPath) window.location.replace(readerPath);
  }, [readerPath]);
  useEffect(() => {
    if (readerPath) return;
    const controller = new AbortController();
    setFailed(false);
    async function load() {
      try {
        const response = await fetch('/api/forum/topics', {signal: controller.signal, cache: 'no-store'});
        if (!response.ok) throw new Error();
        const value: Topic[] = await response.json();
        if (!controller.signal.aborted) setTopics(value);
      } catch { if (!controller.signal.aborted) setFailed(true); }
    }
    void load();
    return () => controller.abort();
  }, [attempt, readerPath]);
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
      {readerPath ? <a href={readerPath}>Open meeting discussion</a> : topic ? <>
        <a className="forum-back" href="/forum">All forum discussions</a>
        <h1>{topic.title}</h1>
        <p className="forum-lede">{topic.question}</p>
        <section className="forum-conversation" aria-labelledby="messages-title">
          <h2 id="messages-title">Discussion</h2>
          <MeetingComments slug={slug} returnPath={'/forum#' + slug} onChange={() => setAttempt(v => v + 1)}/>
        </section>
      </> : <>
        <h1>Community forum</h1>
        <p className="forum-lede">Talk with your neighbors about the decisions and services shaping Manassas.</p>
        {failed && <div role="alert">Discussions could not load. <button onClick={() => setAttempt(attempt + 1)}>Try again</button></div>}
        {!failed && !topics && <p role="status">Loading discussions…</p>}
        {topics && <>
          {slug && <p role="status">That discussion could not be found. Choose a topic below.</p>}
          <section aria-label="Discussion topics" className="forum-topics">{topics.map(t =>
            <article key={t.slug}>
              <span className="forum-count">{t.post_count} {t.post_count === 1 ? 'message' : 'messages'}</span>
              <h2><a href={meetingDiscussionPath(t.slug) ?? '#' + t.slug}>{t.title}</a></h2>
              <p>{t.question}</p>
            </article>
          )}</section>
        </>}
      </>}
    </div>
  </main>;
}
