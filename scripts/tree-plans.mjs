// Writes the shapes of the skill trees (src/lib/treeLayout.js) to a file that scripts/trees.py can model from.
//   node scripts/tree-plans.mjs <plans.json>
import { writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  resolve: (name, context, next) => next(name.startsWith('.') && !/\.\w+$/.test(name) ? `${name}.js` : name, context),
  load: (url, context, next) => next(url, url.includes('/src/') ? { ...context, format: 'module' } : context),
});
const { MARGIN, shapeOf } = await import('../src/lib/treeLayout.js');
const { limbs } = await import('../src/data/skillTree.js');

const plans = limbs.flatMap((l) => ['wide', 'square', 'vine'].map((kind) => {
  const s = shapeOf(l.id, kind);
  return { name: `${l.id}-${kind}`, kind, tint: l.tint, margin: MARGIN, w: s.w, h: s.h, foot: s.foot, branches: s.branches, spots: s.list.map((n) => ({ id: n.id, name: n.name, hub: !!n.hub, gold: n.kids.length > 0, ...s.at.get(n) })) };
}));
writeFileSync(process.argv[2], JSON.stringify(plans));
console.log(plans.map((p) => `${p.name} ${Math.round(p.w)}x${Math.round(p.h)}`).join('  '));
