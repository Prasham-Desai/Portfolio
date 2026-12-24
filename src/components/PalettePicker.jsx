import { useState } from 'react';
import { askedPalette, palettes, setPalette } from '../data/palettes';

/** Compare colour sets on the real pages. Shown only while developing (npm run dev), never on the live site. */
const PalettePicker = () => {
  const [now, setNow] = useState(askedPalette || palettes[0].id);
  return (
    <div className="palette-picker" role="group" aria-label="Colour preview">
      <span>Colours</span>
      {palettes.map((p) => (
        <button key={p.id} type="button" aria-pressed={now === p.id} onClick={() => setNow(setPalette(p.id))}>
          <i style={{ background: `linear-gradient(90deg, ${p.css.hero2} 0 25%, ${p.css.s1} 0 50%, ${p.css.s2} 0 75%, ${p.css.s3} 0)` }} />{p.name}
        </button>
      ))}
    </div>
  );
};

export default PalettePicker;
