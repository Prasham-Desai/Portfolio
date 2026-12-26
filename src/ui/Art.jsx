import { useState } from 'react';
import { Loader } from './Emblem';

/** A picture with its own loader. It arrives with a sweep of light once it has fully loaded. */
const Art = ({ src, width, height, alt = '', className = '', lazy = true, spinner = true, ...rest }) => {
  const [ready, setReady] = useState('');
  const done = ready === src;
  return (
    <span className={`art ${done ? 'is-ready' : ''} ${className}`}>
      <img key={src} ref={(el) => { if (el?.complete && el.naturalWidth && !done) setReady(src); }} src={src} width={width} height={height} alt={alt} loading={lazy ? 'lazy' : undefined} draggable="false" onLoad={() => setReady(src)} onError={() => setReady(src)} {...rest} />
      {!done && spinner && <Loader />}
    </span>
  );
};

export default Art;
