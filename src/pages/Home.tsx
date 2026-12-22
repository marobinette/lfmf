import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth';
import { GoogleButton, Loading } from '../components/ui';
import { Hero } from '../components/Hero';
import { watchMyPolls, type Poll } from '../lib/polls';

function Intro() {
  return (
    <main className="page page-hero">
      <Hero />

      <section className="panel">
        <h2 className="h-pixel">How to play</h2>
        <ol className="steps">
          <li>
            <span className="step-glyph">1</span> Add up to <b>4 pictures</b> or <b>4 words</b>.
          </li>
          <li>
            <span className="step-glyph">2</span> Send the link to your people.
          </li>
          <li>
            <span className="step-glyph mf">♥</span> Everyone picks their <b>most favorite</b>.
          </li>
          <li>
            <span className="step-glyph lf">✕</span> …and their <b>least favorite</b>.
          </li>
          <li>
            <span className="step-glyph">★</span> Then everyone sees the results.
          </li>
        </ol>
        <div className="center">
          <GoogleButton />
        </div>
      </section>
    </main>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return watchMyPolls(user.uid, setPolls, (e) => {
      console.error(e);
      setError("Couldn't load your threads.");
    });
  }, [user]);

  if (user === undefined) return <Loading />;
  if (user === null) return <Intro />;

  return (
    <main className="page">
      <section className="hero hero-small">
        <p className="hero-tag">hi, {user.displayName?.split(' ')[0] ?? 'friend'}</p>
        <Link to="/new" className="btn btn-primary btn-big">
          + new thread
        </Link>
      </section>

      <section className="panel">
        <h2 className="h-pixel">Your threads</h2>
        {error && <p className="error">{error}</p>}
        {!error && polls === null && <Loading />}
        {polls?.length === 0 && <p className="muted">Nothing yet. Start one and send it to a friend.</p>}
        <ul className="thread-list">
          {polls?.map((p) => (
            <li key={p.id}>
              <Link to={`/t/${p.id}`} className="thread-row">
                <ThreadThumbs poll={p} />
                <span className="thread-meta">
                  <span className="thread-title">{p.title || 'Untitled'}</span>
                  <span className="thread-sub">
                    {p.ownerUid === user.uid ? 'you' : p.ownerName} · {p.participants.length}{' '}
                    {p.participants.length === 1 ? 'person' : 'people'}
                    {p.mode === 'guess' && ' · 🔮 guess'}
                  </span>
                </span>
                <span className="thread-arrow">▶</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

function ThreadThumbs({ poll }: { poll: Poll }) {
  return (
    <span className="thumbs">
      {poll.items.slice(0, 4).map((it) =>
        it.image ? (
          <img key={it.id} src={it.image} alt="" />
        ) : (
          <span key={it.id} className="thumb-text">
            {(it.text ?? '?').slice(0, 1)}
          </span>
        ),
      )}
    </span>
  );
}
