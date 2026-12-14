import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const DESKTOP = '(min-width: 901px)';

/** Desktop sign-in panel: the launch video. Muted until asked; phones never download it. */
export function AuthShowcase() {
  const video = useRef<HTMLVideoElement>(null);
  const [wide, setWide] = useState(() => window.matchMedia(DESKTOP).matches);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const fn = () => setWide(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const toggle = () => {
    const el = video.current;
    if (!el) return;
    el.muted = !muted;
    // Turning sound on plays it from the start.
    if (muted) { el.currentTime = 0; void el.play(); }
    setMuted(!muted);
  };

  if (!wide) return null;
  return (
    <div className="au-wrap">
      <div className="au-card">
        <div className="au-head">
          <p>Find the job. Iris handles the application.</p>
          <button type="button" className="au-sound" onClick={toggle}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}{muted ? 'Sound on' : 'Mute'}
          </button>
        </div>
        <video ref={video} src="/media/iris-launch-panel.mp4" poster="/media/iris-launch-poster.webp" autoPlay muted loop playsInline preload="metadata" />
      </div>
    </div>
  );
}
