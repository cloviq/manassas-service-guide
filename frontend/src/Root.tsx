import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import Forum from './Forum';
import AdminUsers from './AdminUsers';
import Login, { type Account } from './Login';
import { Meetings } from './Meetings';
import { documentPassages, meetings } from './meetingRecords';

const App = lazy(() => import('./App'));

// Reloading the document fetches the current entry point after a release rotates asset names.
class GuideErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
 state = {failed: false};

 static getDerivedStateFromError() {
  return {failed: true};
 }

 render() {
  if (!this.state.failed) return this.props.children;
  return <main>
   <h1>The service guide could not load</h1>
   <p>Try again or choose a community page.</p>
   <button type="button" onClick={() => window.location.reload()}>Reload the guide</button>
   <a href="/forum">Community forum</a>
   <a href="/meetings">Public meetings</a>
  </main>;
 }
}

// The server enforces sessions and roles; this only chooses what to render.
export default function Root() {
 const path = window.location.pathname.replace(/\/$/, '');
 if (path === '/meetings') return <Meetings/>;
 if (path === '/forum') return <Forum/>;
 if (path === '/meetings/eligibility') return <LegacyForumLink/>;
 if (path.startsWith('/meetings/')) {
  const meeting = meetings.find(record => path === '/meetings/' + record.id);
  if (meeting) return <Meetings key={meeting.id} meeting={meeting}/>;
  return <main><h1>Meeting not found</h1><a href="/meetings">Browse public meetings</a></main>;
 }
 return <AccountGuide/>;
}

function LegacyForumLink() {
 useEffect(() => { window.location.replace('/forum'); }, []);
 return <main><a href="/forum">Open the community forum</a></main>;
}

export function forumReturnPath(search: string) {
 const next = new URLSearchParams(search).get('next') ?? '';
 if (/^\/forum(?:#[a-z0-9-]+)?$/.test(next)) return next;
 const match = /^\/meetings\/([a-z0-9-]+)(?:#([a-z0-9-]+))?$/.exec(next);
 if (!match) return null;
 const meeting = meetings.find(item => item.id === match[1]);
 if (!meeting) return null;
 const section = match[2];
 if (!section || section === 'general') return next;
 return documentPassages(meeting.id).some(passage => passage.key === section) ? next : null;
}

function AccountGuide() {
 const [account, setAccount] = useState<Account | null>();
 const [view, setView] = useState<'guide' | 'admin'>('guide');
 const [signingOut, setSigningOut] = useState(false);
 const [signOutError, setSignOutError] = useState('');
 useEffect(() => {
  let live = true;
  fetch('/api/auth/me', {headers: {Accept: 'application/json'}})
   .then(async response => { if (live) setAccount(response.ok ? await response.json() : null); })
   .catch(() => { if (live) setAccount(null); });
  return () => { live = false; };
 }, []);
 async function signOut() {
  if (signingOut) return;
  setSigningOut(true);
  setSignOutError('');
  try {
   const response = await fetch('/api/auth/logout', {method: 'POST'});
   if (!response.ok) throw new Error('Logout failed');
   setView('guide');
   setAccount(null);
  } catch {
   setSignOutError('Could not confirm sign-out. Try signing out again.');
  } finally {
   setSigningOut(false);
  }
 }
 const destination = forumReturnPath(window.location.search);
 useEffect(() => {
  if (account && destination) window.location.replace(destination);
 }, [account, destination]);
 if (account && destination) return <main><a href={destination}>Continue to discussion</a></main>;
 if (account === undefined) return <main aria-busy="true"><p role="status">Loading…</p></main>;
 if (account === null) return <Login onSignedIn={signedIn => {setView('guide'); setAccount(signedIn);}}/>;
 const admin = account.role === 'admin';
 const accountBar = <div className="account-bar"><span className="muted">Signed in as <strong>{account.username}</strong>{admin && ' · admin'}</span>{admin && <button type="button" onClick={() => setView(view === 'admin' ? 'guide' : 'admin')}>{view === 'admin' ? 'Back to guide' : 'Manage users'}</button>}<button type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? 'Signing out…' : 'Sign out'}</button>{signOutError && <p role="alert">{signOutError}</p>}</div>;
 return <>{view === 'admin' && admin && <AdminUsers account={account} accountBar={accountBar}/>}<div hidden={view !== 'guide'}><GuideErrorBoundary><Suspense fallback={<p role="status">Loading guide…</p>}><App accountBar={accountBar}/></Suspense></GuideErrorBoundary></div></>;
}
