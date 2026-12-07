type Section = 'home' | 'meetings' | 'forum';

export default function SiteHeader({ current }: { current: Section }) {
  return (
    <header className="site-header">
      <a className="site-name" href="/" aria-current={current === 'home' ? 'page' : undefined}>
        Manassas Service Guide
      </a>
      <nav aria-label="Main navigation" className="site-nav">
        <a href="/forum" aria-current={current === 'forum' ? 'page' : undefined}>Community forum</a>
        <a href="/meetings" aria-current={current === 'meetings' ? 'page' : undefined}>Public meetings</a>
      </nav>
    </header>
  );
}
