import { useEffect, useRef, useState } from 'react';

/**
 * In-page camera for laptops/desktops, where <input capture> is ignored.
 * Phones use the native camera via <input capture> instead (see Create.tsx).
 */
export function CameraModal({ onShot, onClose }: { onShot: (photo: Blob) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [canFlip, setCanFlip] = useState(false);

  useEffect(() => {
    let stream: MediaStream | undefined;
    let cancelled = false;
    setReady(false);
    setError(null);

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        setReady(true);
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCanFlip(devices.filter((d) => d.kind === 'videoinput').length > 1);
      } catch (e) {
        const name = (e as Error).name;
        setError(
          name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow it in your browser’s address bar, or upload a photo instead.'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'No camera found on this device. Upload a photo instead.'
              : "Couldn't start the camera. Upload a photo instead.",
        );
      }
    })();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  function snap() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Square crop from the centre, matching how cards display.
    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = (video.videoWidth - side) / 2;
    const sy = (video.videoHeight - side) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d')!;
    if (facing === 'user') {
      // Save the selfie the way the user saw it in the mirrored preview.
      ctx.translate(side, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, sx, sy, side, side, 0, 0, side, side);
    canvas.toBlob((blob) => blob && onShot(blob), 'image/jpeg', 0.92);
  }

  return (
    <div className="cam-backdrop" role="dialog" aria-modal="true" aria-label="Take a photo" onClick={onClose}>
      <div className="cam panel" onClick={(e) => e.stopPropagation()}>
        <div className="cam-view">
          <video
            ref={videoRef}
            className={facing === 'user' ? 'mirrored' : ''}
            playsInline
            muted
            aria-label="Camera preview"
          />
          {!ready && !error && <span className="cam-status loading-dots">starting camera</span>}
          {error && <p className="cam-status error">{error}</p>}
        </div>
        <div className="actions cam-actions">
          <button className="btn" onClick={onClose}>
            cancel
          </button>
          {canFlip && (
            <button
              className="btn"
              aria-label="Switch camera"
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            >
              ⟲ flip
            </button>
          )}
          <button className="btn btn-primary btn-big" disabled={!ready} onClick={snap}>
            ● snap
          </button>
        </div>
      </div>
    </div>
  );
}
