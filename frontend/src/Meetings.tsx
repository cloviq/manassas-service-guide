import { useEffect, useState } from 'react';
import SiteHeader from './SiteHeader';
import { bodies, meetings, sources, type Body } from './meetingRecords';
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
  const selected = meetings.filter(meeting => meeting.bodies.some(showBody));

  return <>
    <h1>Public meetings</h1>
    <div className="cg-calendars">
      <h2>Upcoming meetings</h2>
      <p>Check the organizer’s calendar for dates, venues and agendas.</p>
      <div className="cg-links">
        <a href={sources.city}>City meetings and minutes</a>
        <a href={sources.schools}>City Schools events</a>
      </div>
    </div>
    <section aria-labelledby="meeting-list">
      <div className="cg-filter">
        <h2 id="meeting-list">Meeting archive</h2>
        <label>Public body
          <select value={body} onChange={event => setBody(event.target.value)}>
            {['All public bodies', ...bodies].map(option => <option key={option}>{option}</option>)}
          </select>
        </label>
      </div>
      <p className="cg-meta" role="status">{selected.length} {selected.length === 1 ? 'meeting' : 'meetings'} · Manassas local time</p>
      {selected.map(meeting => {
        const starts = new Date(meeting.starts);
        return <article key={meeting.id} className="cg-meeting">
          <time dateTime={meeting.starts}>{meetingDate.format(starts)} · {meetingTime.format(starts)}</time>
          <h3>{meeting.title}</h3>
          <p className="cg-meta">{meeting.bodies.join(' and ')} · {meeting.type}</p>
          <p>City Hall, 9027 Center Street · {meeting.room}</p>
          <p>{meeting.item}</p>
          <p><strong>Public comment.</strong> {meeting.participation}</p>
          <div className="cg-links">
            {meeting.id === 'center-street' && <a href="/meetings/center-street">Read the Center Street decision</a>}
            <a href={meeting.agenda} aria-label={'Official agenda for ' + meeting.title}>Official agenda</a>
          </div>
        </article>;
      })}
    </section>
    <section className="cg-panel" aria-labelledby="remote">
      <h2 id="remote" tabIndex={-1}>Attend or comment remotely</h2>
      <p>Check the meeting notice for its comment period, submission method and deadline.</p>
      {showBody('City Council') && <section>
        <h3>City Council</h3>
        <p>Look for Residents’ Time or a public hearing on the agenda. The meeting center lists the City Clerk’s contact information for questions about submitting remarks.</p>
        <div className="cg-links"><a href={sources.council}>Council meetings and agendas</a><a href={sources.councilVideo}>Watch City Council</a></div>
      </section>}
      {showBody('School Board') && <section>
        <h3>School Board</h3>
        <p>Find the agenda and contact the Board about speaking at a specific meeting.</p>
        <div className="cg-links"><a href={sources.board}>School Board meeting information</a><a href={sources.schoolVideo}>Watch the School Board</a></div>
      </section>}
      {(showBody('Planning Commission') || showBody('Architectural Review Board')) && <section>
        <h3>Land-use hearings</h3>
        <p>Match the case number and public body on the hearing notice before submitting a comment.</p>
        <a href={sources.hearings}>Community Development hearing notices and comment form</a>
      </section>}
    </section>
  </>;
}

function Decision() {
  const hearing = meetings.find(meeting => meeting.id === 'center-street')!;
  return <>
    <a className="cg-back" href="/meetings">All public meetings</a>
    <p className="cg-kicker">Planning Commission · Hearing closed September 2, 2026</p>
    <h1>{hearing.title}</h1>
    <p className="cg-lede">The Commission voted 7–0 to recommend rezoning 9007 Center Street. City Council makes the final rezoning decision.</p>
    <div className="cg-decision-actions">
      <a className="cg-discuss" href="/forum#center-street">Discuss Center Street in the forum</a>
      <a href={sources.minutes}>Read the Commission minutes</a>
    </div>
    <section className="cg-record" aria-labelledby="decision-record">
      <h2 id="decision-record">Decision record</h2>
      <ol>
        <li>
          <h3>September 2 · Planning Commission</h3>
          <p>The Commission recommended approval of REZ #2026-0002 with ten affordable units and advance notice to neighbors before construction. The motion and vote are on pages 10–11 of the minutes.</p>
          <a href={hearing.agenda}>September 2 hearing agenda</a>
        </li>
        <li>
          <h3>November 9 · City Council</h3>
          <p>The Council listed the rezoning as item 4.2, ordinance O-2026-1280. Use that ordinance number to find later votes in the Council minutes.</p>
          <div className="cg-links">
            <a href={sources.councilRezoningAgenda}>November 9 Council agenda</a>
            <a href={sources.city}>Search Council minutes</a>
          </div>
        </li>
      </ol>
    </section>
    <a href="/meetings#remote">Find current official comment options</a>
  </>;
}

export function Meetings({page}: {page: 'directory' | 'decision'}) {
  useEffect(() => {
    const heading = page === 'directory' ? 'Public meetings' : 'Center Street hearing';
    document.title = heading + ' · Manassas Service Guide';
    if (page === 'directory' && window.location.hash === '#remote') {
      document.getElementById('remote')?.focus();
    }
  }, [page]);

  return <main className="cg">
    <SiteHeader current="meetings"/>
    {page === 'directory' ? <Directory/> : <Decision/>}
  </main>;
}
