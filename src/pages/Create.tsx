import { useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { Loading } from '../components/ui';
import { CameraModal } from '../components/Camera';
import { shrinkImage } from '../lib/image';
import { Picker, emptyPicks, type PickState } from '../components/Picker';
import { createPoll, newItemId, type Item, type Kind, type Mode } from '../lib/polls';

const MAX = 4;
const MIN = 2;

export default function Create() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [kind, setKind] = useState<Kind>('image');
  const [mode, setMode] = useState<Mode>('normal');
  // Creator's secret picks (guess mode), by position in `filled`. Tied to a
  // signature of the items so any edit to the items clears them.
  const [secret, setSecret] = useState<PickState & { sig: string }>({ ...emptyPicks, sig: '' });
  const [title, setTitle] = useState('');
  const [texts, setTexts] = useState<string[]>(['', '', '', '']);
  const [images, setImages] = useState<(string | null)[]>([null, null, null, null]);
  const [busy, setBusy] = useState<number | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraFor, setCameraFor] = useState<number | null>(null);
  const uploadInput = useRef<HTMLInputElement>(null);
  const captureInput = useRef<HTMLInputElement>(null);
  const targetSlot = useRef(0);

  if (user === undefined) return <Loading />;
  if (user === null) return <Navigate to="/" replace />;

  const filled: Item[] =
    kind === 'text'
      ? texts.map((t) => t.trim()).filter(Boolean).map((text) => ({ id: newItemId(), text }))
      : images.filter((i): i is string => !!i).map((image) => ({ id: newItemId(), image }));

  const sig = kind + '|' + filled.map((i) => i.text ?? i.image?.slice(-40)).join('|');
  const secretPicks: PickState = secret.sig === sig ? secret : emptyPicks;
  const pickerItems = filled.map((it, i) => ({ ...it, id: String(i) }));
  const secretReady = mode === 'normal' || (!!secretPicks.mf && !!secretPicks.lf);

  const canSave = filled.length >= MIN && secretReady && busy === null;

  function upload(slot: number) {
    targetSlot.current = slot;
    uploadInput.current?.click();
  }

  function takePhoto(slot: number) {
    targetSlot.current = slot;
    // Phones/tablets: the native camera app via <input capture>.
    // Laptops ignore `capture`, so use the in-page camera there.
    if (window.matchMedia('(pointer: coarse)').matches) captureInput.current?.click();
    else setCameraFor(slot);
  }

  async function onPick(slot: number, file: Blob | undefined) {
    if (!file) return;
    setError(null);
    setBusy(slot);
    try {
      const dataUrl = await shrinkImage(file);
      setImages((prev) => prev.map((v, i) => (i === slot ? dataUrl : v)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that image.");
    } finally {
      setBusy(null);
    }
  }

  async function onSave() {
    if (!user || !canSave) return;
    setBusy('save');
    setError(null);
    try {
      const secretIds =
        mode === 'guess'
          ? { mf: filled[Number(secretPicks.mf)].id, lf: filled[Number(secretPicks.lf)].id }
          : undefined;
      const id = await createPoll(user, title, kind, filled, mode, secretIds);
      navigate(`/t/${id}?new=1`);
    } catch (e) {
      console.error(e);
      setError("Couldn't create the thread. Try again.");
      setBusy(null);
    }
  }

  return (
    <main className="page">
      <section className="panel">
        <h1 className="h-pixel">New thread</h1>

        <div className="seg" role="tablist" aria-label="Game mode">
          <button
            role="tab"
            aria-selected={mode === 'normal'}
            className={`seg-btn ${mode === 'normal' ? 'on' : ''}`}
            onClick={() => setMode('normal')}
          >
            ♥✕ everyone picks
          </button>
          <button
            role="tab"
            aria-selected={mode === 'guess'}
            className={`seg-btn ${mode === 'guess' ? 'on' : ''}`}
            onClick={() => setMode('guess')}
          >
            🔮 guess mine
          </button>
        </div>
        <p className="muted small mode-help">
          {mode === 'normal'
            ? 'Everyone picks their most and least favorite, then sees the results.'
            : 'You pick secretly. Friends guess your picks, then see who knows you best.'}
        </p>

        <label className="field">
          <span className="field-label">Question (optional)</span>
          <input
            className="input"
            maxLength={120}
            placeholder={mode === 'guess' ? 'Which of these is my fave?' : 'Which logo? Where should we eat?'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="seg" role="tablist" aria-label="Item type">
          <button
            role="tab"
            aria-selected={kind === 'image'}
            className={`seg-btn ${kind === 'image' ? 'on' : ''}`}
            onClick={() => setKind('image')}
          >
            ▣ pictures
          </button>
          <button
            role="tab"
            aria-selected={kind === 'text'}
            className={`seg-btn ${kind === 'text' ? 'on' : ''}`}
            onClick={() => setKind('text')}
          >
            ✎ words
          </button>
        </div>

        {kind === 'image' ? (
          <div className="grid4">
            {images.map((img, i) => (
              <div key={i} className={`slot ${img ? 'slot-filled' : ''}`}>
                {img ? (
                  <>
                    <img src={img} alt={`Option ${i + 1}`} />
                    <button
                      className="slot-x"
                      aria-label="Remove image"
                      onClick={() => setImages((p) => p.map((v, j) => (j === i ? null : v)))}
                    >
                      ✕
                    </button>
                  </>
                ) : busy === i ? (
                  <div className="slot-empty">
                    <span className="loading-dots">shrinking</span>
                  </div>
                ) : (
                  <div className="slot-empty">
                    <span className="slot-num">{i + 1}</span>
                    <button className="slot-btn" onClick={() => takePhoto(i)}>
                      📷 take photo
                    </button>
                    <button className="slot-btn" onClick={() => upload(i)}>
                      ⬆ upload
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-slots">
            {texts.map((t, i) => (
              <input
                key={i}
                className="input input-big"
                maxLength={80}
                placeholder={`Option ${i + 1}`}
                value={t}
                onChange={(e) => setTexts((p) => p.map((v, j) => (j === i ? e.target.value : v)))}
              />
            ))}
          </div>
        )}

        <input
          ref={uploadInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            onPick(targetSlot.current, e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={captureInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            onPick(targetSlot.current, e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {cameraFor !== null && (
          <CameraModal
            onClose={() => setCameraFor(null)}
            onShot={(photo) => {
              const slot = cameraFor;
              setCameraFor(null);
              onPick(slot, photo);
            }}
          />
        )}

        <p className="muted small">
          {filled.length}/{MAX} added · need at least {MIN}
        </p>

        {mode === 'guess' && filled.length >= MIN && (
          <div className="secret-step">
            <h2 className="h-pixel h-small">🔒 Your secret picks</h2>
            <Picker
              items={pickerItems}
              kind={kind}
              value={secretPicks}
              onChange={(next) => setSecret({ ...next, sig })}
              prompts={{
                mf: (
                  <>
                    Tap <b>your</b> most favorite
                  </>
                ),
                lf: (
                  <>
                    Now <b>your</b> least favorite
                  </>
                ),
                done: 'Locked once you create. Nobody sees these until they guess.',
              }}
            />
          </div>
        )}
        {error && <p className="error">{error}</p>}

        <button className="btn btn-primary btn-big wide" disabled={!canSave} onClick={onSave}>
          {busy === 'save'
            ? 'creating…'
            : mode === 'guess' && filled.length >= MIN && !secretReady
              ? 'make your secret picks ↑'
              : 'create & get link ▶'}
        </button>
      </section>
    </main>
  );
}
