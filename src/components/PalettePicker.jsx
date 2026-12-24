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
          <i style={{ background: `linear-gradient(90deg, ${p.css.deep} 0 40%, ${p.css.sky} 0 70%, ${p.css.butter === p.css.sky ? p.css.step : p.css.butter} 0)` }} />{p.name}
        </button>
      ))}
    </div>
  );
};

export default PalettePicker;
