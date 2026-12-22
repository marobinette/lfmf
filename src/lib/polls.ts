import {
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../firebase';

export type Kind = 'text' | 'image';
/** normal: everyone picks. guess: creator picks secretly, others guess them. */
export type Mode = 'normal' | 'guess';

export type Picks = { mf: string; lf: string };

export type Guess = Picks & {
  uid: string;
  name: string;
  photo: string | null;
  createdAt: Timestamp | null;
};

export type Item = {
  id: string;
  text?: string;
  /** JPEG data URL, resized client-side */
  image?: string;
};

export type Poll = {
  id: string;
  title: string;
  kind: Kind;
  /** missing on threads created before guess mode existed */
  mode?: Mode;
  items: Item[];
  itemIds: string[];
  ownerUid: string;
  ownerName: string;
  ownerPhoto: string | null;
  participants: string[];
  createdAt: Timestamp | null;
};

export type Vote = {
  uid: string;
  name: string;
  photo: string | null;
  mf: string;
  lf: string;
  updatedAt: Timestamp | null;
};

export function newItemId() {
  return crypto.randomUUID().slice(0, 8);
}

export async function createPoll(
  user: User,
  title: string,
  kind: Kind,
  items: Item[],
  mode: Mode = 'normal',
  secret?: Picks,
) {
  const ref = doc(collection(db, 'polls'));
  const batch = writeBatch(db);
  batch.set(ref, {
    title: title.trim(),
    kind,
    mode,
    items,
    itemIds: items.map((i) => i.id),
    ownerUid: user.uid,
    ownerName: user.displayName ?? 'Someone',
    ownerPhoto: user.photoURL ?? null,
    participants: [user.uid],
    createdAt: serverTimestamp(),
  });
  if (mode === 'guess') {
    if (!secret) throw new Error('Guess mode needs the creator’s picks');
    // Stored apart from the thread so rules can hide it until you've guessed.
    batch.set(doc(db, 'polls', ref.id, 'secret', 'picks'), { mf: secret.mf, lf: secret.lf });
  }
  await batch.commit();
  return ref.id;
}

export function watchPoll(id: string, cb: (poll: Poll | null) => void, onError: (e: Error) => void) {
  return onSnapshot(
    doc(db, 'polls', id),
    (snap) => cb(snap.exists() ? ({ id: snap.id, ...snap.data() } as Poll) : null),
    onError,
  );
}

export function watchVotes(pollId: string, cb: (votes: Vote[]) => void) {
  return onSnapshot(collection(db, 'polls', pollId, 'votes'), (snap) =>
    cb(snap.docs.map((d) => d.data() as Vote)),
  );
}

export function watchMyPolls(uid: string, cb: (polls: Poll[]) => void, onError: (e: Error) => void) {
  const q = query(
    collection(db, 'polls'),
    where('participants', 'array-contains', uid),
    orderBy('createdAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Poll)),
    onError,
  );
}

export async function castVote(poll: Poll, user: User, mf: string, lf: string) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'polls', poll.id, 'votes', user.uid), {
    uid: user.uid,
    name: user.displayName ?? 'Someone',
    photo: user.photoURL ?? null,
    mf,
    lf,
    updatedAt: serverTimestamp(),
  });
  if (!poll.participants.includes(user.uid)) {
    batch.update(doc(db, 'polls', poll.id), { participants: arrayUnion(user.uid) });
  }
  await batch.commit();
}

export function tally(poll: Poll, votes: Vote[]) {
  const rows = poll.items.map((item) => ({
    item,
    mf: votes.filter((v) => v.mf === item.id),
    lf: votes.filter((v) => v.lf === item.id),
  }));
  // A "crowd" winner must be a clear leader: ties get no badge, otherwise two
  // voters with different picks would both be crowned.
  const soleLeader = (counts: number[]) => {
    const max = Math.max(0, ...counts);
    return max > 0 && counts.filter((c) => c === max).length === 1 ? max : null;
  };
  const leadMf = soleLeader(rows.map((r) => r.mf.length));
  const leadLf = soleLeader(rows.map((r) => r.lf.length));
  return rows.map((r) => ({
    ...r,
    score: r.mf.length - r.lf.length,
    topMf: leadMf !== null && r.mf.length === leadMf,
    topLf: leadLf !== null && r.lf.length === leadLf,
  }));
}

/* ---------- guess mode ---------- */

/** The creator's hidden picks. Readable only by the creator or someone who has guessed. */
export function watchSecret(pollId: string, cb: (picks: Picks | null) => void) {
  return onSnapshot(
    doc(db, 'polls', pollId, 'secret', 'picks'),
    (snap) => cb(snap.exists() ? (snap.data() as Picks) : null),
    () => cb(null),
  );
}

export function watchMyGuess(pollId: string, uid: string, cb: (g: Guess | null) => void) {
  return onSnapshot(
    doc(db, 'polls', pollId, 'guesses', uid),
    { includeMetadataChanges: true },
    (snap) => {
      // Only report a guess once the server has it: the secret and other
      // guesses become readable at that moment, not at the optimistic local write.
      if (snap.metadata.hasPendingWrites) return;
      cb(snap.exists() ? (snap.data() as Guess) : null);
    },
    () => cb(null),
  );
}

/** Everyone's guesses. Readable only by the creator or someone who has guessed. */
export function watchGuesses(pollId: string, cb: (gs: Guess[]) => void) {
  return onSnapshot(
    collection(db, 'polls', pollId, 'guesses'),
    (snap) => cb(snap.docs.map((d) => d.data() as Guess)),
    () => cb([]),
  );
}

export async function submitGuess(poll: Poll, user: User, mf: string, lf: string) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'polls', poll.id, 'guesses', user.uid), {
    uid: user.uid,
    name: user.displayName ?? 'Someone',
    photo: user.photoURL ?? null,
    mf,
    lf,
    createdAt: serverTimestamp(),
  });
  if (!poll.participants.includes(user.uid)) {
    batch.update(doc(db, 'polls', poll.id), { participants: arrayUnion(user.uid) });
  }
  await batch.commit();
}

export type GuessScore = {
  points: number; // 0–3
  mfRight: boolean;
  lfRight: boolean;
  title: string;
};

export function scoreGuess(guess: Picks, secret: Picks): GuessScore {
  const mfRight = guess.mf === secret.mf;
  const lfRight = guess.lf === secret.lf;
  const points = (mfRight ? 1 : 0) + (lfRight ? 1 : 0) + (mfRight && lfRight ? 1 : 0);
  const backwards = guess.mf === secret.lf && guess.lf === secret.mf;
  const title =
    mfRight && lfRight
      ? '🔮 mind reader'
      : backwards
        ? '🙃 opposite day'
        : mfRight || lfRight
          ? 'half right'
          : 'total stranger';
  return { points, mfRight, lfRight, title };
}
