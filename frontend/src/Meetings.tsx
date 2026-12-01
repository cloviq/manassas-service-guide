import { useEffect, useState } from 'react';
import { bodies, meetings, sources, type Body } from './meetings';
import './meetings.css';

const meetingDate = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York',
});
const meetingTime = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York',
});

function Directory() {
  const [body, setBody] = useState('All public bodies');
  const showBody = (name: Body) => body === 'All public bodies' || body === name;
  const selected = meetings.filter(meeting => body === 'All public bodies' || meeting.bodies.some(b => b === body));
  return <>
    <h1>Public meetings</h1>
    <p className="cg-lede">Find a decision that affects you, read the agenda, and see how to take part from home.</p>
    <div className="cg-calendars">
      <h2>Official calendars</h2>
      <p>For the latest dates, venue changes and new agendas, check the organizer’s calendar.</p>
      <a href={sources.city}>City meetings and minutes</a>
      <a href={sources.schools}>City Schools events</a>
    </div>
    <section aria-labelledby="meeting-list">
      <div className="cg-filter">
        <h2 id="meeting-list">Selected meetings</h2>
        <label>Public body
          <select value={body} onChange={event => setBody(event.target.value)}>
            {['All public bodies', ...bodies].map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <p className="cg-meta" role="status">{selected.length} {selected.length === 1 ? 'meeting' : 'meetings'} · Curated December 1, 2026 · Local time in Manassas</p>
      {selected.map(meeting => {
        const starts = new Date(meeting.starts);
        return <article key={meeting.id} className="cg-meeting">
          <time dateTime={meeting.starts}>{meetingDate.format(starts)} · {meetingTime.format(starts)}</time>
          <h3>{meeting.title}</h3>
          <p className="cg-meta">{meeting.bodies.join(' and ')} · {meeting.type}</p>
          <p>City Hall, 9027 Center Street · {meeting.room}</p>
          <p>{meeting.item}</p>
          <p><strong>Public comment. </strong>{meeting.participation}</p>
          <div className="cg-links">
            <a href={meeting.agenda} aria-label={'Official agenda for ' + meeting.title}>Official agenda</a>
            {meeting.id === 'center-street' && <a href="/meetings/center-street">Explore the archived decision</a>}
          </div>
        </article>;
      })}
    </section>
    <section className="cg-panel" aria-labelledby="remote">
      <h2 id="remote" tabIndex={-1}>Attend or comment remotely</h2>
      <p>Find the notice for the meeting you want to attend. It identifies any comment period, accepted methods and deadline. Watching a broadcast does not register a comment.</p>
      {showBody('City Council') && <section>
        <h3>City Council</h3><p>Check the Council agenda for Residents’ Time or a public hearing. The meeting center links to the City Clerk for questions about sending remarks.</p>
        <div className="cg-links"><a href={sources.council}>Council meetings and agendas</a><a href={sources.councilVideo}>Watch City Council</a></div>
      </section>}
      {showBody('School Board') && <section>
        <h3>School Board</h3><p>Use the Board’s meeting information to find its agenda and contact the Board about comment arrangements for that session.</p>
        <div className="cg-links"><a href={sources.board}>School Board meeting information</a><a href={sources.schoolVideo}>Watch the School Board</a></div>
      </section>}
      {(showBody('Planning Commission') || showBody('Architectural Review Board')) && <section>
        <h3>Land-use hearings</h3><p>For a current Planning Commission or Architectural Review Board hearing, match the case number and body on Community Development’s notice before using its comment form.</p>
        <a href={sources.hearings}>Community Development hearing notices and comment form</a>
      </section>}
    </section>
  </>;
}

function Decision() {
  const hearing = meetings.find(meeting => meeting.id === 'center-street')!;
  return <>
    <p className="cg-kicker">Archived public hearing · September 2, 2026</p>
    <h1>{hearing.title}</h1>
    <p className="cg-lede">Should the Planning Commission recommend rezoning 9007 Center Street for apartments and a parking garage?</p>
    <section className="cg-panel">
      <h2>What the Commission decided</h2>
      <p>At its September 2 hearing, the Commission voted 7–0 to recommend approval of REZ #2026-0002 to City Council. Its recommendations included ten affordable units and advance notice to neighbors before construction. Council makes the rezoning decision.</p>
      <p>This hearing is closed. The official minutes record the motion and vote on pages 10–11.</p>
      <div className="cg-links"><a href={hearing.agenda}>Read the hearing agenda</a><a href={sources.minutes}>Read the Commission minutes</a></div>
      <h3>Follow the case to City Council</h3>
      <p>Item 4.2 on the November 9 Council agenda lists the rezoning under ordinance O-2026-1280. For later action, search that number in the City archive and check the Council minutes.</p>
      <div className="cg-links"><a href={sources.councilRezoningAgenda}>November 9 Council agenda</a><a href={sources.city}>Search Council minutes and later records</a></div>
    </section>
    <section className="cg-preview">
      <p className="cg-kicker">Fictional discussion preview</p>
      <h2>How would neighbors weigh the trade-offs?</h2>
      <p>These invented comments illustrate a decision thread. They are separate from testimony and the public record. The Guide sends nothing to the City.</p>
      <dl>
        <dt>Shared concern</dt><dd>Residents on both sides want a safe walking route during construction.</dd>
        <dt>Different views</dt><dd>“More homes would let me stay near the train.” — Maple, fictional resident<br/>“I want a plan for shop deliveries before work starts.” — Cedar, fictional resident</dd>
        <dt>Unanswered question</dt><dd>Who would publish the temporary pedestrian routes, and how early could neighbors see them?</dd>
      </dl>
      <details><summary>Example of an opt-in official reply</summary>
        <p><strong>Alex Reed · fictional council member</strong></p><p>“I would ask staff to include a route map and a contact for accessibility questions in the construction notice.”</p>
        <p>A participating official would choose to reply publicly under their name and office. No official has answered this preview.</p>
      </details>
      <a href="/meetings/eligibility">Try the fictional residency cases</a>
    </section>
    <a href="/meetings#remote">Find current official comment options</a>
  </>;
}

const cases = [
  {title: 'A renter inside City limits', text: 'The address falls inside the City boundary. In this example, a private review has also confirmed that the renter lives there. The public thread would show only an alias and eligible status.'},
  {title: 'A Manassas mailing address outside the City', text: 'The postal city and ZIP also serve homes outside City limits. This fictional address is outside the boundary, so the resident forum would be read-only. Official meeting and comment information stays open.'},
  {title: 'A household member without bills in their name', text: 'The address is in the City, but occupancy still needs review. A renter or household member could request private assistance and use an alternative way to confirm residence. A deed or government ID would not be the default.'},
  {title: 'An incorrect boundary or residency decision', text: 'The resident could request a second review, correct a boundary mismatch or explain a changed living situation privately. Their evidence and address would stay out of the public thread.'},
];

function Eligibility() {
  const [showQuestion, setShowQuestion] = useState(false);
  return <>
    <p className="cg-kicker">Fictional participation preview</p>
    <h1>Who could post?</h1>
    <p className="cg-lede">Anyone can browse meetings and find official comment instructions. A future resident forum would limit posting to people who live inside City limits.</p>
    <h2>Try a residency case</h2>
    <p>An address inside the <a href={sources.boundary}>City’s mapped boundary</a> establishes jurisdiction. A separate private check would establish whether the person lives there.</p>
    <div className="cg-cases">{cases.map(example =>
      <details key={example.title}><summary>{example.title}</summary><p>{example.text}</p>
        {example === cases[0] && <>
          <button type="button" aria-expanded={showQuestion} onClick={() => setShowQuestion(!showQuestion)}>
            {showQuestion ? 'Hide sample question' : 'Preview a question as Maple'}
          </button>
          {showQuestion && <p role="status"><strong>Maple · eligible resident (fictional)</strong><br/>
            “Where could I find the pedestrian detour during construction?” This is how a question would appear in the Center Street thread. Only you see this preview.</p>}
        </>}
      </details>
    )}</div>
    <section className="cg-panel"><h2>What the preview keeps</h2>
      <p>Nothing is collected or saved here. The examples use no real accounts or addresses. Posting and moderation would need approved rules for privacy, evidence retention, review and appeals before launch.</p>
    </section>
    <a href="/meetings/center-street">Read the archived decision and sample replies</a>
  </>;
}

export function Meetings({page}: {page: 'directory' | 'decision' | 'eligibility'}) {
  useEffect(() => {
    const heading = {directory: 'Public meetings', decision: 'Center Street hearing', eligibility: 'Residency preview'}[page];
    document.title = heading + ' · Manassas Service Guide';
    if (page === 'directory' && window.location.hash === '#remote') {
      document.getElementById('remote')?.focus();
    }
  }, [page]);

  return <main className="cg">
    <header><a className="wordmark" href="/">MANASSAS / SERVICE GUIDE</a><span className="pill">Independent prototype</span></header>
    <nav aria-label="Common Ground">
      <a href="/meetings" aria-current={page === 'directory' ? 'page' : undefined}>Meetings</a>
      <a href="/meetings/center-street" aria-current={page === 'decision' ? 'page' : undefined}>Decision replay</a>
      <a href="/meetings/eligibility" aria-current={page === 'eligibility' ? 'page' : undefined}>Residency preview</a>
    </nav>
    {page === 'directory' ? <Directory/> : page === 'decision' ? <Decision/> : <Eligibility/>}
    <footer>Common Ground · Independent Manassas Service Guide</footer>
  </main>;
}
