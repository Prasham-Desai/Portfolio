import { useEffect, useRef } from 'react';
import { lockScroll } from '../lib/scroll';

const Lightbox = ({ images, index, title, onChange, onClose }) => {
  const dialog = useRef(null);
  const touch = useRef(null);
  const step = (d) => onChange((index + d + images.length) % images.length);

  useEffect(() => {
    const el = dialog.current;
    const opener = document.activeElement;
    if (!el.open) el.showModal();
    lockScroll(true);
    return () => {
      lockScroll(false);
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const image = images[index];
  return (
    <dialog
      ref={dialog}
      className="lightbox"
      data-lenis-prevent
      aria-label={`${title} gallery`}
      onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) onClose(); }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') step(1);
        if (e.key === 'ArrowLeft') step(-1);
      }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const d = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(d) > 50) step(d < 0 ? 1 : -1);
      }}
    >
      <img key={image.src} src={image.src} width={image.width} height={image.height} alt={`${title} capture ${index + 1} of ${images.length}`} />
      <div className="lightbox-bar">
        <button type="button" onClick={() => step(-1)} aria-label="Previous image">←</button>
        <span>{index + 1} / {images.length}</span>
        <button type="button" onClick={() => step(1)} aria-label="Next image">→</button>
        <button type="button" onClick={onClose} autoFocus>Close</button>
      </div>
    </dialog>
  );
};

export default Lightbox;
