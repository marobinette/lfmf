import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import type { User } from 'firebase/auth';
import { useAuth } from '../auth';
import { Avatar, GoogleButton, Loading } from '../components/ui';
import { ItemFace, Picker, emptyPicks, type PickState } from '../components/Picker';
import {
  castVote,
  scoreGuess,
  submitGuess,
  tally,
  watchGuesses,
  watchMyGuess,
  watchPoll,
  watchSecret,
  watchVotes,
  type Guess,
  type Picks,
  type Poll,
  type Vote,
} from '../lib/polls';

const firstName = (name: string) => name.split(' ')[0] || name;

export default function PollPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();

  if (user === undefined) return <Loading />;
  if (user === null) {
    return (
      <main className="page">
        <section className="panel center">
          <h1 className="h-pixel">You've been invited</h1>
          <p>Someone wants your picks: one most favorite, one least favorite.</p>
          <GoogleButton label="Sign in with Google to play" />
        </section>
      </main>
    );
  }
  return <Thread id={id} user={user} />;
}

function Thread({ id, user }: { id: string; user: User }) {
  const [params, setParams] = useSearchParams();
  const [poll, setPoll] = useState<Poll | null | undefined>(undefined);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => watchPoll(id, setPoll, () => setLoadError(true)), [id]);
  useEffect(() => (poll ? watchVotes(id, setVotes) : undefined), [id, !!poll]);

  const isNew = params.get('new') === '1';

  if (loadError || poll === null) {
    return (
      <main className="page">
        <section className="panel center">
          <h1 className="h-pixel">Thread not found</h1>
          <p className="muted">It may have been deleted, or the link is off by a character.</p>
          <Link to="/" className="btn">
            ◀ home
          </Link>
        </section>
      </main>
    );
  }
  if (poll === undefined) return <Loading />;

  const isGuess = poll.mode === 'guess';
  const isOwner = poll.ownerUid === user.uid;

  return (
    <main className="page">
      <section className="panel">
        <div className="thread-head">
          <Avatar name={poll.ownerName} photo={poll.ownerPhoto} size={32} />
          <div>
            {isGuess && <span className="mode-tag">🔮 guess mine</span>}
            <h1 className="h-pixel thread-q">
              {poll.title ||
                (isGuess
                  ? `Guess ${isOwner ? 'your' : `${firstName(poll.ownerName)}'s`} favorite and least favorite`
                  : 'Pick your favorite and least favorite')}
            </h1>
            <p className="muted small">by {isOwner ? 'you' : poll.ownerName}</p>
          </div>
        </div>

        {isNew && (
          <div className="callout">
            <p>
              <b>Thread created.</b>{' '}
              {isGuess
                ? 'Your picks are locked and hidden. Send the link and see who knows you best.'
                : 'Send the link to your people, then make your own picks.'}
            </p>
            <ShareButton title={poll.title} />
            <button
              className="link-btn"
              onClick={() => {
                params.delete('new');
                setParams(params, { replace: true });
              }}
            >
              dismiss
            </button>
          </div>
        )}

        {isGuess ? (
          <GuessThread poll={poll} user={user} votes={votes} />
        ) : (
          <NormalThread poll={poll} user={user} votes={votes} />
        )}
      </section>

      {!isNew && (
        <div className="center">
          <ShareButton title={poll.title} />
        </div>
      )}
    </main>
  );
}

/* ---------- normal mode: everyone picks ---------- */

function NormalThread({
  poll,
  user,
  votes,
  heading,
}: {
  poll: Poll;
  user: User;
  votes: Vote[];
  heading?: string;
}) {
  const [editing, setEditing] = useState(false);
  const myVote = votes.find((v) => v.uid === user.uid);

  return (
    <>
      {heading && <h2 className="h-pixel h-small">{heading}</h2>}
      {myVote && !editing ? (
        <Results poll={poll} votes={votes} me={user.uid} onChange={() => setEditing(true)} />
      ) : (
        <Voter
          poll={poll}
          user={user}
          initial={myVote}
          voteCount={votes.length}
          onDone={() => setEditing(false)}
          onCancel={myVote ? () => setEditing(false) : undefined}
        />
      )}
    </>
  );
}

function Voter({
  poll,
  user,
  initial,
  voteCount,
  onDone,
  onCancel,
}: {
  poll: Poll;
  user: User;
  initial?: Vote;
  voteCount: number;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const [picks, setPicks] = useState<PickState>(emptyPicks);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!picks.mf || !picks.lf) return;
    setSaving(true);
    setError(null);
    try {
      await castVote(poll, user, picks.mf, picks.lf);
      onDone();
    } catch (e) {
      console.error(e);
      setError("Couldn't save your picks. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Picker
        items={poll.items}
        kind={poll.kind}
        value={picks}
        onChange={setPicks}
        prompts={{
          mf: (
            <>
              Tap your <b>most favorite</b>
            </>
          ),
          lf: (
            <>
              Now tap your <b>least favorite</b>
            </>
          ),
          done: 'Look good? Lock it in.',
        }}
      />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn btn-primary btn-big" disabled={!picks.lf || saving} onClick={submit}>
          {saving ? 'saving…' : initial ? 'update picks ▶' : 'lock it in ▶'}
        </button>
        {picks.mf && (
          <button className="btn" onClick={() => setPicks(emptyPicks)}>
            reset
          </button>
        )}
        {onCancel && (
          <button className="link-btn" onClick={onCancel}>
            back to results
          </button>
        )}
      </div>
      {!initial && voteCount > 0 && (
        <p className="muted small center">
          {voteCount} {voteCount === 1 ? 'person has' : 'people have'} voted. Results unlock after you pick.
        </p>
      )}
    </>
  );
}

function Results({
  poll,
  votes,
  me,
  onChange,
}: {
  poll: Poll;
  votes: Vote[];
  me: string;
  onChange: () => void;
}) {
  const rows = useMemo(() => tally(poll, votes), [poll, votes]);
  const total = votes.length;
  const labelOf = useLabel(poll);
  const sortedVotes = [...votes].sort((a, b) =>
    a.uid === me ? -1 : b.uid === me ? 1 : a.name.localeCompare(b.name),
  );

  return (
    <>
      <div className={`grid4 cards-${poll.kind}`}>
        {rows.map(({ item, mf, lf, topMf, topLf }) => (
          <div key={item.id} className={`card card-result ${topMf ? 'top-mf' : ''} ${topLf ? 'top-lf' : ''}`}>
            <ItemFace item={item} />
            {(topMf || topLf) && (
              <span className={`badge ${topMf ? 'badge-mf' : 'badge-lf'}`}>
                {topMf && topLf ? '♥✕ split' : topMf ? '♛ crowd fave' : '☠ crowd least'}
              </span>
            )}
            <div className="tally">
              <TallyRow kind="mf" voters={mf} total={total} />
              <TallyRow kind="lf" voters={lf} total={total} />
            </div>
          </div>
        ))}
      </div>

      <h2 className="h-pixel h-small">Everyone's picks</h2>
      <ul className="picks">
        {sortedVotes.map((v) => (
          <li key={v.uid} className="pick-row">
            <Avatar name={v.name} photo={v.photo} />
            <span className="pick-name">{v.uid === me ? 'You' : v.name}</span>
            <span className="pick-chip mf">♥ {labelOf(v.mf)}</span>
            <span className="pick-chip lf">✕ {labelOf(v.lf)}</span>
          </li>
        ))}
      </ul>

      <div className="actions">
        <button className="btn" onClick={onChange}>
          change my picks
        </button>
      </div>
    </>
  );
}

function TallyRow({ kind, voters, total }: { kind: 'mf' | 'lf'; voters: Vote[]; total: number }) {
  const pct = total ? (voters.length / total) * 100 : 0;
  return (
    <div className={`tally-row ${kind}`}>
      <span className="tally-glyph">{kind === 'mf' ? '♥' : '✕'}</span>
      <span className="bar">
        <span className="bar-fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="tally-n">{voters.length}</span>
      <span className="tally-faces">
        {voters.slice(0, 5).map((v) => (
          <Avatar key={v.uid} name={v.name} photo={v.photo} size={18} />
        ))}
        {voters.length > 5 && <span className="more">+{voters.length - 5}</span>}
      </span>
    </div>
  );
}

/* ---------- guess mode: guess the creator's picks ---------- */

function GuessThread({ poll, user, votes }: { poll: Poll; user: User; votes: Vote[] }) {
  const isOwner = poll.ownerUid === user.uid;
  const owner = firstName(poll.ownerName);

  // undefined = still loading
  const [myGuess, setMyGuess] = useState<Guess | null | undefined>(isOwner ? null : undefined);
  const [secret, setSecret] = useState<Picks | null>(null);
  const [guesses, setGuesses] = useState<Guess[]>([]);

  useEffect(() => (isOwner ? undefined : watchMyGuess(poll.id, user.uid, setMyGuess)), [poll.id, user.uid, isOwner]);

  // These are only readable once you're the owner or have guessed, so (re)subscribe then.
  const unlocked = isOwner || !!myGuess;
  useEffect(() => (unlocked ? watchSecret(poll.id, setSecret) : undefined), [poll.id, unlocked]);
  useEffect(() => (unlocked ? watchGuesses(poll.id, setGuesses) : undefined), [poll.id, unlocked]);

  if (myGuess === undefined) return <Loading />;

  if (isOwner) {
    return (
      <>
        <h2 className="h-pixel h-small">Your secret picks</h2>
        <p className="muted small">Hidden from everyone until they've locked in a guess.</p>
        {secret ? <AnswerCards poll={poll} secret={secret} /> : <Loading />}
        <Leaderboard
          title="Who knows you best"
          guesses={guesses}
          secret={secret}
          me={user.uid}
          poll={poll}
          empty="No guesses yet. Share the link!"
        />
      </>
    );
  }

  if (!myGuess) return <GuessForm poll={poll} user={user} owner={owner} />;

  return (
    <>
      {secret ? <Reveal poll={poll} guess={myGuess} secret={secret} owner={owner} /> : <Loading />}
      <Leaderboard
        title={`Who knows ${owner} best`}
        guesses={guesses}
        secret={secret}
        me={user.uid}
        poll={poll}
      />
      <div className="divider" />
      <NormalThread poll={poll} user={user} votes={votes} heading="Now your turn: your own picks" />
    </>
  );
}

function GuessForm({ poll, user, owner }: { poll: Poll; user: User; owner: string }) {
  const [picks, setPicks] = useState<PickState>(emptyPicks);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!picks.mf || !picks.lf) return;
    setSaving(true);
    setError(null);
    try {
      await submitGuess(poll, user, picks.mf, picks.lf);
      // The reveal appears via the live listener on your guess.
    } catch (e) {
      console.error(e);
      setError("Couldn't save your guess. Try again.");
      setSaving(false);
    }
  }

  return (
    <>
      <Picker
        items={poll.items}
        kind={poll.kind}
        value={picks}
        onChange={setPicks}
        tags={{ mf: '♥ guess', lf: '✕ guess' }}
        prompts={{
          mf: (
            <>
              What's <b>{owner}'s</b> most favorite?
            </>
          ),
          lf: (
            <>
              …and <b>{owner}'s</b> least favorite?
            </>
          ),
          done: <>Sure? No take-backs.</>,
        }}
      />
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button className="btn btn-primary btn-big" disabled={!picks.lf || saving} onClick={submit}>
          {saving ? 'locking…' : 'lock in my guess 🔮'}
        </button>
        {picks.mf && (
          <button className="btn" onClick={() => setPicks(emptyPicks)}>
            reset
          </button>
        )}
      </div>
    </>
  );
}

/** The creator's real picks, with the viewer's guess marked on each card. */
function Reveal({ poll, guess, secret, owner }: { poll: Poll; guess: Picks; secret: Picks; owner: string }) {
  const score = scoreGuess(guess, secret);
  return (
    <>
      <div className={`score-banner pts-${score.points}`}>
        <span className="score-title">{score.title}</span>
        <span className="score-pts">
          {score.points}
          <small>/3</small>
        </span>
      </div>
      <AnswerCards poll={poll} secret={secret} guess={guess} owner={owner} />
    </>
  );
}

function AnswerCards({
  poll,
  secret,
  guess,
  owner,
}: {
  poll: Poll;
  secret: Picks;
  guess?: Picks;
  owner?: string;
}) {
  const who = owner ? `${owner}'s` : 'your';
  return (
    <div className={`grid4 cards-${poll.kind}`}>
      {poll.items.map((item, i) => {
        const real = item.id === secret.mf ? 'mf' : item.id === secret.lf ? 'lf' : null;
        const guessed = guess ? (item.id === guess.mf ? 'mf' : item.id === guess.lf ? 'lf' : null) : null;
        const right = guessed && guessed === real;
        return (
          <div
            key={item.id}
            className={`card card-answer ${real ? `picked-${real}` : 'dim'} flip`}
            style={{ animationDelay: `${i * 90}ms` }}
          >
            <ItemFace item={item} />
            {real && (
              <span className={`badge badge-${real}`}>
                {real === 'mf' ? `♥ ${who} MF` : `✕ ${who} LF`}
              </span>
            )}
            {guessed && (
              <span className={`guess-chip ${right ? 'right' : 'wrong'}`}>
                you guessed {guessed === 'mf' ? '♥' : '✕'} {right ? '✓' : '✗'}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Leaderboard({
  title,
  guesses,
  secret,
  me,
  poll,
  empty,
}: {
  title: string;
  guesses: Guess[];
  secret: Picks | null;
  me: string;
  poll: Poll;
  empty?: string;
}) {
  const labelOf = useLabel(poll);
  if (!secret) return null;
  const rows = guesses
    .map((g) => ({ g, s: scoreGuess(g, secret) }))
    .sort((a, b) => b.s.points - a.s.points || (a.g.createdAt?.toMillis() ?? 0) - (b.g.createdAt?.toMillis() ?? 0));

  return (
    <>
      <h2 className="h-pixel h-small">{title}</h2>
      {rows.length === 0 && empty && <p className="muted">{empty}</p>}
      <ol className="leaders">
        {rows.map(({ g, s }, i) => (
          <li key={g.uid} className={`leader-row ${g.uid === me ? 'me' : ''}`}>
            <span className="leader-rank">{i + 1}</span>
            <Avatar name={g.name} photo={g.photo} />
            <span className="leader-name">
              {g.uid === me ? 'You' : g.name}
              <small>{s.title}</small>
            </span>
            <span className={`pick-chip mf ${s.mfRight ? '' : 'miss'}`} title={`guessed ♥ ${labelOf(g.mf)}`}>
              ♥ {s.mfRight ? '✓' : '✗'}
            </span>
            <span className={`pick-chip lf ${s.lfRight ? '' : 'miss'}`} title={`guessed ✕ ${labelOf(g.lf)}`}>
              ✕ {s.lfRight ? '✓' : '✗'}
            </span>
            <span className="leader-pts">{s.points}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

/* ---------- bits ---------- */

function useLabel(poll: Poll) {
  return (itemId: string) => {
    const idx = poll.items.findIndex((i) => i.id === itemId);
    if (idx < 0) return '?';
    return poll.items[idx].text ?? `pic ${idx + 1}`;
  };
}

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const url = window.location.origin + window.location.pathname;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'lfmf', text: title || 'Pick your most & least favorite', url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <button className="btn btn-share" onClick={share}>
      {copied ? '✓ link copied' : '⇪ share link'}
    </button>
  );
}
