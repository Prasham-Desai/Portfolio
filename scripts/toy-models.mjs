/*
 * Packs the little models used by "What I built" (src/lib/toys) into src/art/toys/people.glb and things.glb.
 * Models: KayKit by Kay Lousberg (CC0) and the Kenney starter kits (CC0), from their GitHub pages.
 * It needs @gltf-transform/core, functions and extensions (npm i in any folder, then run it from there).
 *
 *   node toy-models.mjs <folder with the downloaded kits> <src/art/toys>
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const need = createRequire(join(process.cwd(), 'x.js')), load = (n) => import(pathToFileURL(need.resolve(n)).href);
const { Document, NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const { mergeDocuments, prune, dedup, quantize, resample, unpartition, weld } = await load('@gltf-transform/functions');
const [, , kits, out] = process.argv;
mkdirSync(out, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const kk = (k, n) => join(kits, `KayKit-${k}`, 'glb', n);
const Heroes = 'Character-Pack-Adventures-1.0', Bones = 'Character-Pack-Skeletons-1.0', City = 'City-Builder-Bits-1.0', Space = 'Space-Base-Bits-1.0', Cave = 'Dungeon-Remastered-1.0';

const pack = async (list, file, clips) => {
  const all = new Document(), scene = all.createScene('all');
  all.createBuffer();
  for (const [name, path, drop] of list) {
    const doc = await io.read(path);
    if (drop) doc.getRoot().listNodes().filter((n) => drop.test(n.getName())).forEach((n) => n.dispose());
    doc.getRoot().listAnimations().forEach((a) => { if (clips?.[name]?.includes(a.getName())) return; a.listSamplers().forEach((q) => { q.dispose(); }); a.listChannels().forEach((c) => c.dispose()); a.dispose(); });
    mergeDocuments(all, doc);
    const mine = all.getRoot().listScenes().pop(), top = all.createNode(name);
    mine.listChildren().forEach((n) => { mine.removeChild(n); top.addChild(n); });
    mine.dispose();
    scene.addChild(top);
  }
  await all.transform(resample({ tolerance: 1e-3 }), weld(), dedup(), prune({ keepLeaves: false }), quantize({ quantizeWeight: 8 }), unpartition());
  all.getRoot().listAccessors().forEach((a) => { if (a.listParents().every((q) => q.propertyType === 'Root')) a.dispose(); });
  await io.write(join(out, file), all);
  console.log(file, all.getRoot().listNodes().length, 'nodes', all.getRoot().listAnimations().map((a) => a.getName()).join(' '), all.getRoot().listTextures().map((t) => `${t.getName() || t.getURI()} ${t.getImage()?.length}`).join(', '));
};

await pack([
  ['hood', kk(Heroes, 'Rogue_Hooded.glb'), /Crossbow|Throwable|_Offhand/i],
  ['rogue', kk(Heroes, 'Rogue.glb'), /Crossbow|Throwable|Knife|_Offhand/i],
  ['knight', kk(Heroes, 'Knight.glb'), /Sword|Shield|Cape/i],
  ['bones', kk(Bones, 'Skeleton_Minion.glb')],
], 'people.glb', { hood: ['Idle', 'Walking_A', 'Running_A', '1H_Melee_Attack_Slice_Horizontal', '1H_Melee_Attack_Slice_Diagonal', '1H_Melee_Attack_Chop', 'Hit_A', 'Death_A', 'Jump_Idle', 'Jump_Full_Short', '2H_Ranged_Aiming', '2H_Ranged_Shooting', 'Cheer', 'Dodge_Forward'] });

await pack([
  ...['spacetruck', 'lander_A', 'rock_A', 'rock_B', 'rocks_A', 'rocks_B', 'structure_tall', 'cargo_A', 'landingpad_small'].map((n) => [n, kk(Space, `${n}.gltf`)]),
  ...['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((n) => [`building_${n}`, kk(City, `building_${n}_withoutBase.gltf`)]),
  ...['car_taxi', 'car_sedan', 'car_hatchback', 'road_straight', 'streetlight', 'bush', 'watertower', 'trafficlight_A'].map((n) => [n, kk(City, `${n}.gltf`)]),
  ...['wall', 'wall_arched', 'wall_cracked', 'torch_lit', 'barrel_large', 'barrel_small', 'coin', 'column', 'pillar_decorated', 'floor_tile_large', 'banner_red', 'candle_triple', 'box_small', 'trunk_small_A'].map((n) => [n, kk(Cave, `${n}.gltf.glb`)]),
  ['chest', kk(Cave, 'chest_gold.glb')],
  ['blaster', join(kits, 'Starter-Kit-FPS', 'glb', 'blaster-repeater.glb')],
], 'things.glb');
