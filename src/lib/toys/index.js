/* Which model shows which system, in the order the systems have in src/data/projects.js. */
import { chess, guide, hazards, levels, managers, netMatch, powerUps, refill, sudoku, themes, tilt, xoGrid } from './boards';
import { allWheels, chaseCam, fuel, gripTest, pilotMoves, possess, rigging, suspension, torque } from './cars';
import { aim, boss, combo, daylight, foes, hoverBot, navmesh, spawner, tiles } from './fights';
import { anyInput, pipeline, sharing, signIn, uiCalls } from './flow';
import { backdrop, buttonStates, exitFlow, mainMenu, settings, videoLayers } from './screens';
import { carousel, catalog, chunks, comboRings, crowd, jobs, landmarks, modes, patterns, pool, runner, shuffleBag, waves } from './worlds';

export { createStage } from './stage';

// These follow a finger in every direction. Over all the others, an upward swipe still scrolls the page.
[crowd, hazards, hoverBot, landmarks, runner, tiles, tilt, torque].forEach((t) => { t.free = true; });

export const toys = {
  'red-hood': [combo, foes, tiles],
  'jetpack-journey': [pilotMoves, fuel, allWheels, possess],
  'shooter-game-ui': [mainMenu, settings, backdrop, uiCalls],
  badbot: [hoverBot, boss, daylight],
  'chaos-vehicles': [rigging, suspension, torque],
  'crystal-cavern': [gripTest, chaseCam],
  'horror-game-menu': [videoLayers, buttonStates, exitFlow],
  'marble-run': [tilt, hazards],
  chesstrix: [chess, netMatch, signIn, themes],
  'xo-quest': [xoGrid, powerUps, levels, refill],
  'think-sudoku': [managers, sudoku, guide, sharing],
  'mars-marine': [aim, spawner, navmesh],
  'spin-shot-pro': [pool, patterns, comboRings, waves],
  zyyngo: [pipeline, shuffleBag, modes, carousel],
  'ufo-io': [crowd, catalog, chunks, jobs],
  'road-runner': [landmarks, runner, anyInput],
};
