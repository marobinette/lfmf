import type { ReactNode } from 'react';
import type { Item, Kind } from '../lib/polls';

export type PickState = { mf: string | null; lf: string | null };
export const emptyPicks: PickState = { mf: null, lf: null };

export function ItemFace({ item }: { item: Item }) {
  return item.image ? (
    <img className="card-img" src={item.image} alt="" draggable={false} />
  ) : (
    <span className="card-text">{item.text}</span>
  );
}

/**
 * Tap one card for ♥ (most favorite), then one for ✕ (least favorite).
 * Controlled: the parent owns the picks and decides what "lock in" does.
 */
export function Picker({
  items,
  kind,
  value,
  onChange,
  prompts,
  tags = { mf: '♥ MF', lf: '✕ LF' },
}: {
  items: Item[];
  kind: Kind;
  value: PickState;
  onChange: (next: PickState) => void;
  prompts: { mf: ReactNode; lf: ReactNode; done: ReactNode };
  tags?: { mf: string; lf: string };
}) {
  const { mf, lf } = value;
  const step = !mf ? 'mf' : !lf ? 'lf' : 'done';

  function pick(id: string) {
    if (id === mf) return onChange(emptyPicks);
    if (id === lf) return onChange({ mf, lf: null });
    if (!mf) return onChange({ mf: id, lf: null });
    onChange({ mf, lf: id }); // picks LF, or moves it if already set
  }

  return (
    <>
      <div className={`prompt prompt-${step}`}>
        {step === 'mf' && (
          <>
            <span className="prompt-glyph mf">♥</span> <span>{prompts.mf}</span>
          </>
        )}
        {step === 'lf' && (
          <>
            <span className="prompt-glyph lf">✕</span> <span>{prompts.lf}</span>
          </>
        )}
        {step === 'done' && <span>{prompts.done}</span>}
      </div>

      <div className={`grid4 cards-${kind}`}>
        {items.map((item) => {
          const tag = item.id === mf ? 'mf' : item.id === lf ? 'lf' : null;
          return (
            <button
              key={item.id}
              type="button"
              className={`card card-pick ${tag ? `picked-${tag}` : ''}`}
              onClick={() => pick(item.id)}
              aria-pressed={!!tag}
            >
              <ItemFace item={item} />
              {tag && <span className={`badge badge-${tag}`}>{tags[tag]}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
