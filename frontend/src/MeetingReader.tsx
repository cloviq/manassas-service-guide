import { Fragment, useEffect, useRef, useState } from 'react';
import MeetingComments from './MeetingComments';
import { documentPassages, passageHeadings, sources, type Meeting, type PassageId } from './meetingRecords';

type Passage = 'general' | PassageId;
type Excerpt = {text: string; start: number};
type SelectedText = Excerpt & {passage: PassageId};
const meetingDate = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long', timeZone: 'America/New_York',
});

function readHash(meeting: Meeting): Passage {
  const key = window.location.hash.slice(1);
  return documentPassages(meeting.id).find(p => p.key === key)?.key ?? 'general';
}

function PassageText({text, excerpt, quotes, onOpen}: {
  text: string;
  excerpt?: Excerpt;
  quotes: string[];
  onOpen: (options: Excerpt[]) => void;
}) {
  const matches: Excerpt[] = [];
  for (const quote of quotes) {
    if (!quote) continue;
    let start = text.indexOf(quote);
    while (start >= 0) {
      matches.push({text: quote, start});
      start = text.indexOf(quote, start + 1);
    }
  }
  const boundaries = new Set([0, text.length]);
  for (const match of [...matches, ...(excerpt ? [excerpt] : [])]) {
    if (match.start >= 0 && text.startsWith(match.text, match.start)) {
      boundaries.add(match.start);
      boundaries.add(match.start + match.text.length);
    }
  }
  const ordered = [...boundaries].sort((a, b) => a - b);
  return <>{ordered.slice(0, -1).map((start, index) => {
    const end = ordered[index + 1];
    const content = text.slice(start, end);
    const options = matches.filter(match => match.start <= start && end <= match.start + match.text.length);
    const highlighted = excerpt && (excerpt.start < 0
      ? options.some(option => option.text === excerpt.text)
      : excerpt.start <= start && end <= excerpt.start + excerpt.text.length);
    if (options.length) return <mark key={start} className="cg-stored-quote" data-selected={!!highlighted}
      title={options.length === 1 ? 'Open comments on this quote' : 'Open comments on these quotes'}
      onClick={() => {
        if (window.getSelection()?.toString().trim()) return;
        onOpen(options);
      }}>{content}</mark>;
    if (highlighted) return <mark key={start}>{content}</mark>;
    return <Fragment key={start}>{content}</Fragment>;
  })}</>;
}

function SourceLinks({meeting, passage}: {meeting: Meeting; passage: PassageId}) {
  if (passage === 'agenda') return <a href={meeting.agenda}>Official meeting agenda</a>;
  if (passage === 'recommendation') return <a href={sources.minutes}>Read the Commission minutes</a>;
  if (passage === 'council') return <div className="cg-links">
    <a href={sources.councilRezoningAgenda}>November 9 Council agenda</a>
    <a href={sources.city}>Search Council minutes</a>
  </div>;
  return <a href="/meetings#remote">Find current official comment options</a>;
}

export default function MeetingReader({meeting}: {meeting: Meeting}) {
  const [passage, setPassage] = useState<Passage>(() => readHash(meeting));
  const [excerpt, setExcerpt] = useState<Excerpt>();
  const [selection, setSelection] = useState<SelectedText | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [quotes, setQuotes] = useState<Record<string, string[]>>({});
  const [quoteOptions, setQuoteOptions] = useState<Excerpt[]>([]);
  const [openedQuote, setOpenedQuote] = useState('');
  const [revision, setRevision] = useState(0);
  const documentBody = useRef<HTMLDivElement>(null);
  const comments = useRef<HTMLElement>(null);
  const path = '/meetings/' + meeting.id;
  const sections = documentPassages(meeting.id);
  const selectedHeading = passage === 'general' ? 'the whole meeting' : passageHeadings[passage];

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/forum/topics/' + meeting.id + '/passages', {signal: controller.signal, cache: 'no-store'})
      .then(async response => {
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted) {
          setCounts(data.counts ?? {});
          setQuotes(data.quotes ?? {});
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [meeting.id, revision]);

  useEffect(() => {
    const onHash = () => {
      setPassage(readHash(meeting));
      setExcerpt(undefined);
      setSelection(null);
      setQuoteOptions([]);
      setOpenedQuote('');
    };
    window.addEventListener('hashchange', onHash);
    if (window.location.hash) document.getElementById(readHash(meeting))?.scrollIntoView?.({block: 'start'});
    return () => window.removeEventListener('hashchange', onHash);
  }, [meeting]);

  useEffect(() => {
    const onSelection = () => {
      const native = window.getSelection();
      const range = native?.rangeCount ? native.getRangeAt(0) : undefined;
      const parent = range?.commonAncestorContainer;
      const element = parent?.nodeType === Node.ELEMENT_NODE ? parent as Element : parent?.parentElement;
      const paragraph = element?.closest<HTMLElement>('[data-passage]');
      const key = paragraph?.dataset.passage as PassageId | undefined;
      const selected = range?.toString() ?? '';
      const text = selected.trim();
      if (paragraph && key && range && text && documentBody.current?.contains(paragraph)) {
        const prefix = range.cloneRange();
        prefix.selectNodeContents(paragraph);
        prefix.setEnd(range.startContainer, range.startOffset);
        const start = prefix.toString().length + selected.length - selected.trimStart().length;
        setSelection({passage: key, text, start});
      } else {
        setSelection(null);
      }
    };
    document.addEventListener('selectionchange', onSelection);
    return () => document.removeEventListener('selectionchange', onSelection);
  }, []);

  function showComments(next: Passage, selected?: Excerpt, existing = false) {
    if (window.location.hash !== '#' + next) window.history.pushState(null, '', path + '#' + next);
    setPassage(next);
    setExcerpt(selected);
    setOpenedQuote(existing && selected ? selected.text : '');
    setQuoteOptions([]);
    setSelection(null);
    window.getSelection()?.removeAllRanges();
    comments.current?.focus();
    comments.current?.scrollIntoView?.({block: 'nearest'});
  }

  function showPassage() {
    const target = document.getElementById(passage);
    target?.focus();
    target?.scrollIntoView?.({block: 'center'});
  }

  function countLabel(key: Passage) {
    const count = counts[key];
    return count == null ? 'Comments' : count + (count === 1 ? ' comment' : ' comments');
  }

  return <>
    <a className="cg-back" href="/meetings">All public meetings</a>
    <p className="cg-kicker">{meeting.bodies.join(' and ')} · {meetingDate.format(new Date(meeting.starts))}</p>
    <h1>{meeting.title}</h1>
    <div className="cg-reader-meta">{meeting.type} · City Hall, 9027 Center Street · {meeting.room}</div>
    <div className="cg-workspace">
      <article className="cg-document" aria-label="Meeting record">
        <div className="cg-document-heading" id="general" tabIndex={-1}>
          <h2>Meeting record</h2>
          <button onClick={() => showComments('general')} aria-label={'Whole meeting: ' + countLabel('general')} aria-pressed={passage === 'general'}>{countLabel('general')}</button>
        </div>
        <p className="cg-reading-tip">Open a highlight to read its discussion. Select text to quote it in a new comment.</p>
        <div ref={documentBody}>
          {sections.map(section => <section key={section.key} className="cg-passage"
              id={section.key} aria-labelledby={'title-' + section.key} tabIndex={-1}
              data-active={passage === section.key}>
            <div className="cg-section-heading">
              <h3 id={'title-' + section.key}>{passageHeadings[section.key]}</h3>
              <button aria-label={passageHeadings[section.key] + ': ' + countLabel(section.key)}
                aria-pressed={passage === section.key} onClick={() => showComments(section.key)}>
                {countLabel(section.key)}
              </button>
            </div>
            <p data-passage={section.key}><PassageText text={section.text} quotes={quotes[section.key] ?? []}
              excerpt={passage === section.key ? excerpt : undefined} onOpen={options => {
                if (options.length === 1) showComments(section.key, options[0], true);
                else {
                  showComments(section.key);
                  setQuoteOptions(options);
                }
              }}/></p>
            {selection?.passage === section.key &&
              <button className="cg-quote-action" onPointerDown={event => event.preventDefault()}
                onClick={() => showComments(section.key, selection)}>Comment on selected text</button>}
            {!!quotes[section.key]?.length && <details className="cg-excerpts">
              <summary>Quoted passages ({quotes[section.key].length})</summary>
              <ul>{quotes[section.key].map(quoted => <li key={quoted}>
                <button onClick={() => {
                  const start = section.text.indexOf(quoted);
                  showComments(section.key, {text: quoted, start: start === section.text.lastIndexOf(quoted) ? start : -1}, true);
                }}>{quoted}</button>
              </li>)}</ul>
            </details>}
            <SourceLinks meeting={meeting} passage={section.key}/>
          </section>)}
        </div>
      </article>
      <aside ref={comments} tabIndex={-1} className="cg-margin" aria-labelledby="margin-title">
        <h2 id="margin-title">Comments on {selectedHeading}</h2>
        {quoteOptions.length > 0 && <fieldset className="cg-quote-choices">
          <legend>Which quote?</legend>
          {quoteOptions.map(option => <button key={option.start + '-' + option.text}
            onClick={() => showComments(passage, option, true)}>{option.text}</button>)}
        </fieldset>}
        {openedQuote && <blockquote className="cg-current-quote">{openedQuote}</blockquote>}
        <p className="cg-thread-tools">
          <button onClick={showPassage}>View passage</button>
          {openedQuote && <button onClick={() => showComments(passage)}>All section comments</button>}
          {passage !== 'general' && <button onClick={() => showComments('general')}>Whole meeting</button>}
        </p>
        <p>Anyone can read posts here. Posting in the Guide does not send a comment to the City.{' '}
          <a href="/meetings#remote">How to comment officially</a>
        </p>
        <MeetingComments slug={meeting.id} passage={passage} quote={excerpt?.text} returnPath={path + '#' + passage} focusedQuote={openedQuote || undefined}
          onChange={() => setRevision(current => current + 1)}
          onSelectQuote={text => {
            const source = sections.find(section => section.key === passage)?.text;
            if (!source || !text || !source.includes(text)) return;
            const first = source.indexOf(text);
            setExcerpt({text, start: first === source.lastIndexOf(text) ? first : -1});
            showPassage();
          }}/>
      </aside>
    </div>
  </>;
}
