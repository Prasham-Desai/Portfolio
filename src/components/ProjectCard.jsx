import { Link } from 'react-router-dom';
import { getMedia } from '../data/projectAssets';
import { themeOf } from '../data/gameThemes';

const ProjectCard = ({ project: p }) => {
  const { cover } = getMedia(p.id);
  return (
    <article className="card" style={themeOf(p.id)} data-reveal="tilt">
      <Link to={`/project/${p.id}`} data-cursor="Open case study">
        <span className="card-media gloss"><img src={cover.src} width={cover.width} height={cover.height} alt="" loading="lazy" /></span>
        <h2>{p.title}</h2>
        <p>{p.tagline}</p>
        <p className="label">{p.engine} · {p.category} · {p.year}</p>
      </Link>
    </article>
  );
};

export default ProjectCard;
