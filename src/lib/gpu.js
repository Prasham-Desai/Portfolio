/*
 * Finds out what is drawing the page. A site cannot switch graphics acceleration on, but it can tell
 * when it is off, and say where the switch is.
 */
let found = null;
const windows = /Windows/.test(navigator.userAgent), phone = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

const browser = () => {
  const ua = navigator.userAgent;
  if (/Edg\//.test(ua)) return { name: 'Edge', page: 'edge://settings/system', steps: ['Open the address below in a new tab.', 'Turn on “Use graphics acceleration when available”.', 'Press Restart, then come back here.'] };
  if (/OPR\//.test(ua)) return { name: 'Opera', page: 'opera://settings/system', steps: ['Open the address below in a new tab.', 'Turn on “Use graphics acceleration when available”.', 'Restart Opera, then come back here.'] };
  if (/Firefox\//.test(ua)) return { name: 'Firefox', page: 'about:preferences#general', steps: ['Open the address below in a new tab and scroll to Performance.', 'Untick “Use recommended performance settings”.', 'Tick “Use hardware acceleration when available”, then restart Firefox.'] };
  if (navigator.brave) return { name: 'Brave', page: 'brave://settings/system', steps: ['Open the address below in a new tab.', 'Turn on “Use graphics acceleration when available”.', 'Press Relaunch, then come back here.'] };
  if (/Chrome\//.test(ua)) return { name: 'Chrome', page: 'chrome://settings/system', steps: ['Open the address below in a new tab.', 'Turn on “Use graphics acceleration when available”.', 'Press Relaunch, then come back here.'] };
  return { name: 'your browser', page: '', steps: ['Open your browser’s settings and search for “acceleration”.', 'Turn on graphics or hardware acceleration.', 'Restart the browser, then come back here.'] };
};

export const gpu = () => {
  if (found) return found;
  let chip = '', on = false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      on = !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch { /* no WebGL at all */ }
  // "ANGLE (NVIDIA, NVIDIA GeForce RTX 4050 Laptop GPU (0x000028A1) Direct3D11 …)" becomes the name on the box.
  const name = (chip.match(/ANGLE \([^,]*, (?:ANGLE Metal Renderer: )?([^,(]+?)(?: \(0x|\s+Direct3D|,|\s+OpenGL|\))/)?.[1] || chip.replace(/^ANGLE \(|\)$/g, '')).replace(/\((R|TM)\)/g, '').replace(/, or similar/, '').trim();
  // Laptops with two chips often hand browsers the small one.
  const small = on && windows && /Intel|UHD|Iris|Radeon(\(TM\))? Graphics|Vega \d+ Graphics/i.test(chip) && !/Arc/i.test(chip);
  found = { on, name: on ? name.slice(0, 44) : '', small, phone, windows, browser: browser() };
  return found;
};
