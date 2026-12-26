import { useEffect, useRef } from 'react';
import { lockScroll } from '../lib/scroll';
import { ArrowIcon, CloseIcon } from './Icons';
import Art from './Art';

const Lightbox = ({ images, index, title, onChange, onClose }) => {
  const dialog = useRef(null), touch = useRef(0);
  const step = (d) => onChange((index + d + images.length) % images.length);
  useEffect(() => {
    const el = dialog.current, opener = document.activeElement;
    if (!el.open) el.showModal();
    lockScroll(true);
    return () => { lockScroll(false); opener?.focus?.({ preventScroll: true }); };
  }, []);
  const image = images[index];
  return (
    <dialog
      ref={dialog} className="lightbox" data-lenis-prevent aria-label={`${title} gallery`} onClose={onClose}
      onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } }}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 50) step(d < 0 ? 1 : -1); }}
    >
      <Art src={image.src} width={image.width} height={image.height} alt={`${title} capture ${index + 1} of ${images.length}`} lazy={false} />
      <div className="lightbox-bar" data-sfx="tab">
        <button type="button" className="round is-back" onClick={() => step(-1)} aria-label="Previous image"><ArrowIcon /></button>
        <span>{index + 1} / {images.length}</span>
        <button type="button" className="round" onClick={() => step(1)} aria-label="Next image"><ArrowIcon /></button>
        <button type="button" className="round" data-sfx="back" onClick={() => dialog.current.close()} aria-label="Close gallery" autoFocus><CloseIcon /></button>
      </div>
    </dialog>
  );
};

export default Lightbox;
