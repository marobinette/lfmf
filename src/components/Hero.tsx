/**
 * Synthwave landing art: light rays, neon triangle, chrome-gradient "lfmf".
 * Pure CSS/SVG so it scales crisply and needs no image assets.
 */
export function Hero({ compact = false }: { compact?: boolean }) {
  return (
    <section className={`synth ${compact ? 'synth-compact' : ''}`} aria-label="lfmf">
      <div className="synth-rays" aria-hidden="true" />
      <div className="synth-specks" aria-hidden="true" />

      <svg className="synth-tri" viewBox="0 0 200 180" aria-hidden="true">
        <polygon className="tri-back" points="4,8 196,8 100,176" />
        <polygon className="tri-front" points="22,20 178,20 100,156" />
      </svg>

      <h1 className="synth-word" data-text="lfmf">
        <span className="synth-word-depth" aria-hidden="true">
          lfmf
        </span>
        <span className="synth-word-face">lfmf</span>
      </h1>
      <p className="synth-script" aria-label="least favorite, most favorite">
        least · most
      </p>
    </section>
  );
}
