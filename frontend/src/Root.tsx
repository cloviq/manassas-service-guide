import { Component, lazy, type ReactNode, Suspense, useEffect, useState } from 'react';
import AdminUsers from './AdminUsers';
import Login, { type Account } from './Login';
import { Meetings } from './Meetings';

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
   <p>Reload the guide to try again. Public meetings are also available.</p>
   <button type="button" onClick={() => window.location.reload()}>Reload the guide</button>
   <a href="/meetings">Browse public meetings</a>
  </main>;
 }
}

// The server enforces sessions and roles; this only chooses what to render.
export default function Root() {
 const path = window.location.pathname.replace(/\/$/, '');
 if (path === '/meetings') return <Meetings page="directory"/>;
 if (path === '/meetings/center-street') return <Meetings page="decision"/>;
 if (path === '/meetings/eligibility') return <Meetings page="eligibility"/>;
 return <AccountGuide/>;
}

function AccountGuide() {
 const [account, setAccount] = useState<Account | null>();
 const [view, setView] = useState<'guide' | 'admin'>('guide');
 useEffect(() => {
  let live = true;
  fetch('/api/auth/me', {headers: {Accept: 'application/json'}})
   .then(async response => { if (live) setAccount(response.ok ? await response.json() : null); })
   .catch(() => { if (live) setAccount(null); });
  return () => { live = false; };
 }, []);
 async function signOut() {
  await fetch('/api/auth/logout', {method: 'POST'}).catch(() => undefined);
  setView('guide'); setAccount(null);
 }
 if (account === undefined) return <main aria-busy="true"><p role="status">Loading…</p></main>;
 if (account === null) return <Login onSignedIn={signedIn => {setView('guide'); setAccount(signedIn);}}/>;
 const admin = account.role === 'admin';
 const accountBar = <div className="account-bar"><span className="muted">Signed in as <strong>{account.username}</strong>{admin && ' · admin'}</span>{admin && <button type="button" onClick={() => setView(view === 'admin' ? 'guide' : 'admin')}>{view === 'admin' ? 'Back to guide' : 'Manage users'}</button>}<button type="button" onClick={() => void signOut()}>Sign out</button></div>;
 return <>{view === 'admin' && admin && <AdminUsers account={account} accountBar={accountBar}/>}<div hidden={view !== 'guide'}><GuideErrorBoundary><Suspense fallback={<p role="status">Loading guide…</p>}><App accountBar={accountBar}/></Suspense></GuideErrorBoundary></div></>;
}
