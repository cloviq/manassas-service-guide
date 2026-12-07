import { useState } from 'react';
import SiteHeader from './SiteHeader';
export interface Account { id: string; username: string; role: 'user' | 'admin' }
type SignInProps = { onSignedIn: (account: Account) => void };

export function SignInForm({onSignedIn}: SignInProps) {
 const [username, setUsername] = useState('');
 const [password, setPassword] = useState('');
 const [error, setError] = useState('');
 const [pending, setPending] = useState(false);
 async function submit() {
  if (pending) return;
  setPending(true); setError('');
  try {
   const response = await fetch('/api/auth/login', {method: 'POST', headers: {'Content-Type': 'application/json', Accept: 'application/json'}, body: JSON.stringify({username: username.trim(), password})});
   if (response.ok) { onSignedIn(await response.json()); return; }
   setError(response.status === 401 ? 'Incorrect username or password.' : response.status === 429 ? 'Too many sign-in attempts. Wait a minute and try again.' : 'Could not sign in. Please try again.');
  } catch { setError('Could not reach the server. Please try again.'); }
  setPassword(''); setPending(false);
 }
 return (
  <form onSubmit={e => {e.preventDefault(); void submit();}}>
      <label htmlFor="login-username">Username</label>
      <input id="login-username" autoComplete="username" autoCapitalize="none" spellCheck={false}
       required value={username} onChange={e => setUsername(e.target.value)}/>
      <label htmlFor="login-password">Password</label>
      <input id="login-password" type="password" autoComplete="current-password" required
       value={password} onChange={e => setPassword(e.target.value)}/>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
  </form>
 );
}

export default function Login({onSignedIn}: SignInProps) {
 return (
  <main className="home">
   <SiteHeader current="home"/>
   <div className="home-layout">
    <section className="home-community" aria-labelledby="community-title">
     <h1 id="community-title">Around Manassas</h1>
     <a className="home-destination" href="/forum">
      <span><strong>Community forum</strong><span>Read neighborhood discussions and join the conversation.</span></span>
      <span aria-hidden="true">→</span>
     </a>
     <a className="home-destination" href="/meetings">
      <span><strong>Public meetings</strong><span>Find agendas, decisions and ways to take part.</span></span>
      <span aria-hidden="true">→</span>
     </a>
    </section>
    <section className="card login-card" aria-labelledby="login-title">
     <h2 id="login-title">Sign in</h2>
     <p>Use your guide account to post in the forum or look up city services.</p>
     <SignInForm onSignedIn={onSignedIn}/>
    </section>
   </div>
   <footer className="home-footer">An independent community guide to Manassas, Virginia.</footer>
  </main>
 );
}
