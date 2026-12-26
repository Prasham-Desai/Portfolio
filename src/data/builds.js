/*
 * How each system in a case study is shown under "What I built": what to try, the controls, and the capture that shows it
 * in the real game, where there is one. The models themselves are in src/lib/toys, in the same order as project.systems.
 */
const press = (id, label) => ({ kind: 'press', id, label });
const hold = (id, label) => ({ kind: 'hold', id, label });
const pick = (id, label, options, value = 0) => ({ kind: 'pick', id, label, options, value });
const slide = (id, label, value = 0.5, step = 0.01) => ({ kind: 'slide', id, label, value, step });
const b = (hint, controls = [], shot) => ({ hint, controls, shot });

export const builds = {
  'red-hood': [
    b('Press Strike three times in rhythm to land the finisher.', [press('hit', 'Strike')], 3),
    b('Click the floor to move Red Hood in and out of sight.', [], 6),
    b('Pick a tile, then click or drag on the wall to build.', [pick('tile', 'Tile', ['Stone', 'Plank', 'Coin', 'Torch'])], 5),
  ],
  'jetpack-journey': [
    b('Point to aim the camera, then switch modes to see who turns.', [pick('mode', 'Mode', ['Walking', 'Flying'])], 8),
    b('Hold Thrust to fly, and catch the canisters before the tank is dry.', [hold('thrust', 'Hold to thrust')], 6),
    b('Steer, and watch all four wheels drive and ride the bumps.', [slide('steer', 'Steer'), slide('gas', 'Throttle', 0.6)], 3),
    b('Hand control from the pilot to the car and back.', [press('swap', 'Possess the other')], 2),
  ],
  'shooter-game-ui': [
    b('This is the real menu. Point at an entry, or open Settings.', [], 2),
    b('Change the quality and the gamma, and watch the picture.', [pick('quality', 'Quality', ['Low', 'Medium', 'High', 'Ultra'], 3), slide('gamma', 'Gamma')], 3),
    b('Move across the scene, then pull its modules apart.', [slide('apart', 'Take apart', 0)], 1),
    b('Send a call from a widget. Neither side knows the other.', [press('send', 'Send a call')]),
  ],
  badbot: [
    b('Point anywhere: the bot flies there, in every direction.', [slide('depth', 'Depth')], 1),
    b('Fire until each level is clear and the boss appears.', [press('fire', 'Fire')], 3),
    b('Drag across the sky to move the sun.', [slide('time', 'Time of day', 0.35), pick('gi', 'Bounced light', ['On', 'Off']), pick('shadows', 'Shadows', ['On', 'Off'])], 2),
  ],
  'chaos-vehicles': [
    b('Drag to turn the car, and look at each layer of the rig.', [pick('layer', 'Layer', ['Mesh', 'Skin weights', 'Bones'])], 1),
    b('Tune the suspension and the steering on a rough road.', [slide('stiff', 'Stiffness', 0.45), slide('steer', 'Steering')], 2),
    b('Drag the curve to reshape the torque, then use the throttle.', [slide('gas', 'Throttle', 0.55)], 5),
  ],
  'crystal-cavern': [
    b('Change the speed and the grip, and watch it slide in the bends.', [slide('gas', 'Speed', 0.55), slide('grip', 'Grip', 0.6)], 1),
    b('Go faster: the camera falls back and widens.', [slide('gas', 'Speed', 0.4)], 2),
  ],
  'horror-game-menu': [
    b('Pull the menu apart to see the video, the material and the widget.', [slide('apart', 'Take apart', 0)], 1),
    b('One Blueprint, four buttons. Point at them and press.', [], 2),
    b('This is the real menu. Choose Exit and see what it asks.', [], 4),
  ],
  'marble-run': [
    b('Point to tilt the board, and roll the marble to the light.', [press('reset', 'Start again')], 2),
    b('Lead the marble along the ledge, past the arms.', [press('reset', 'Start again')], 3),
  ],
  'mars-marine': [
    b('Move the cursor to aim. Click to fire.', [press('fire', 'Fire')], 2),
    b('Click the ground to move. Enemies never appear in view.', [press('wave', 'Next wave')], 5),
    b('Click the ground to move, and every spider finds a new way.', [pick('show', 'Nav mesh', ['Shown', 'Hidden'])], 3),
  ],
  chesstrix: [
    b('You are white. Click a piece to see its legal moves.', [press('hint', 'Play a move for me'), press('reset', 'New game')], 7),
    b('Make a move and follow it to the other phone.', [press('move', 'Make a move')], 6),
    b('Sign in and follow the player through the backend.', [pick('with', 'Sign in with', ['Google', 'Apple']), press('send', 'Sign in')], 4),
    b('Pick a theme and the whole set changes.', [pick('theme', 'Theme', ['Green', 'Slate', 'Walnut', 'White'])], 1),
  ],
  'xo-quest': [
    b('Pick a board size and play. A line wins at any size.', [pick('size', 'Board', ['3×3', '4×4', '5×5', '6×6', '7×7'], 1)], 1),
    b('Pick a power-up, then click a tile to use it.', [pick('power', 'Power-up', ['Block', 'Swap', 'Bomb'])], 6),
    b('Win games to fill the ring and unlock the next reward.', [press('win', 'Win a game')]),
    b('Use the power-ups up, then watch an ad to refill them.', [press('use', 'Use one'), press('ad', 'Watch an ad')]),
  ],
  'think-sudoku': [
    b('Change scene. The managers stay where they are.', [press('swap', 'Change scene')]),
    b('Click an empty cell, then a number.', [press('hint', 'Hint')], 5),
    b('Step through the first-time guide.', [press('next', 'Next step')]),
    b('Share a puzzle, then try it with no connection.', [press('send', 'Share'), pick('net', 'Network', ['Online', 'Offline'])]),
  ],
  'spin-shot-pro': [
    b('Set the spin, point to aim, and click to shoot.', [slide('spin', 'Spin', 0.8), press('shoot', 'Shoot')], 5),
    b('Shape a pattern without touching code.', [pick('kind', 'Pattern', ['Spiral', 'Ring', 'Fan']), slide('arms', 'Arms', 0.4), slide('turn', 'Turn', 0.55)]),
    b('Keep hitting to climb. A miss drops one step, not all of them.', [press('hit', 'Hit'), press('miss', 'Miss')]),
    b('Each seed builds other waves, and skill raises them.', [press('seed', 'New seed'), slide('skill', 'Player skill', 0.4)]),
  ],
  zyyngo: [
    b('Publish new content and follow it to the cards.', [press('send', 'Publish')]),
    b('Add your own prompts to the cloud deck, then draw.', [press('add', 'Add your own'), press('draw', 'Draw a card')], 6),
    b('Pick a mode, then click the card to flip it.', [pick('mode', 'Mode', ['Truth or Dare', 'Scenarios', 'Character']), press('flip', 'Flip')], 2),
    b('Drag the cards, or use the arrows.', [press('left', 'Previous'), press('right', 'Next')], 4),
  ],
  'ufo-io': [
    b('Move the UFO over the crowd. Every dot is its own entity.', [slide('count', 'Entities', 0.5)], 2),
    b('Open a crate to fetch it from the remote catalog.', [press('next', 'Fetch the next one')]),
    b('Fly around: city blocks load ahead and unload behind.', [slide('size', 'UFO size', 0.35)]),
    b('Send the same work to one thread, or to all of them.', [pick('mode', 'Run on', ['Main thread', 'Job System'], 1)]),
  ],
  'road-runner': [
    b('Move the hand: 21 landmarks follow it in every frame.', [pick('pose', 'Hand', ['Open', 'Point', 'Fist'])]),
    b('Swipe on the stage, or use the buttons.', [press('left', 'Left'), press('right', 'Right'), press('jump', 'Jump'), press('slide', 'Slide')], 4),
    b('Change the controller. The game never notices.', [pick('source', 'Input', ['Keyboard', 'Touch', 'Hand'], 2), press('send', 'Send a jump')]),
  ],
};
