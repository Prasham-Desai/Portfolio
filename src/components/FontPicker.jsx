import { useState } from 'react';
import { askedFont, fonts, setFont } from '../data/fonts';

/** Compare heading fonts on the real pages. Shown only while developing (npm run dev), never on the live site. */
const FontPicker = () => {
  const [now, setNow] = useState(askedFont || fonts[0].id);
  return (
    <div className="font-picker" role="group" aria-label="Heading font preview">
      <span>Font</span>
      {fonts.map((f) => (
        <button key={f.id} type="button" aria-pressed={now === f.id} style={{ fontFamily: f.family, fontWeight: f.weight }} onClick={() => setNow(setFont(f.id))}>{f.name}</button>
      ))}
    </div>
  );
};

export default FontPicker;
