import { useEffect, useState } from 'react';
import SiteHeader from './SiteHeader';
import MeetingReader from './MeetingReader';
import { bodies, meetings, sources, type Body, type Meeting } from './meetingRecords';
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
          <div className="cg-links">
            <a href={`/meetings/${meeting.id}`} aria-label={`Read meeting record: ${meeting.title}`}>Read meeting record</a>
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

export function Meetings({meeting}: {meeting?: Meeting}) {
  useEffect(() => {
    document.title = (meeting?.title ?? 'Public meetings') + ' · Manassas Service Guide';
    if (!meeting && window.location.hash === '#remote') document.getElementById('remote')?.focus();
  }, [meeting]);

  return <main className={meeting ? 'cg cg-reader-page' : 'cg'}>
    <SiteHeader current="meetings"/>
    {meeting ? <MeetingReader key={meeting.id} meeting={meeting}/> : <Directory/>}
  </main>;
}
