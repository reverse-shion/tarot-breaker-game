// Execute the real scripts and event bindings with a deterministic DOM/canvas
// harness. Browser rendering and physical Safari are separate checks.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const collisionData = require('../assets/maps/star-country-gate-garden-collision.json');
const manifest = require('../assets/sprites/shion/shion_sprite_manifest.json');
const lumiereManifest = require('../assets/sprites/lumiere/lumiere_sprite_manifest.json');
const { gardenRuntime } = require('./helpers/garden-runtime.cjs');

async function boot({ width = 390, height = 844, spriteBase, shioponBase, lumiereBase, collisionUrl, badCollision = false, badLumiere = false, badLumiereManifest = false, missingSway = false, badSway = false,
  search = '?from=landing&navDebug=1', devTransit = null, dialogueState = null, configure = null } = {}) {
  const rafQueue = []; let now = 1000;
  const { layout: sceneLayout, collision: runtimeCollision } = gardenRuntime();
  const drawCalls = [], surfaceCalls = [], swayCreates = [], swayDraws = [], errors = [], captured = new Set(), inputTrace = [];
  class Element {
    constructor() { this.listeners = new Map(); this.style = {}; this.dataset = {}; this.hidden = false; }
    addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
    emit(type, values = {}) {
      const event = { ...values, type, timeStamp: values.timeStamp ?? now, preventDefault() { this.defaultPrevented = true; } };
      for (const fn of this.listeners.get(type) || []) fn(event);
      if (type.startsWith('pointer')) inputTrace.push({ type, timeStamp: event.timeStamp, pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, captured: [...captured] });
      return event;
    }
    appendChild(child) { elements[child.id] = child; }
    getBoundingClientRect() { return { left: 34, top: 20, width, height }; }
    setPointerCapture(id) { captured.add(id); }
    hasPointerCapture(id) { return captured.has(id); }
    releasePointerCapture(id) { captured.delete(id); }
  }
  const elements = Object.fromEntries(['game', 'map-layer', 'start', 'start-screen', 'load-note', 'guide', 'joystick', 'joystick-knob', 'reset', 'game-shell', 'load-error'].map(id => [id, new Element()]));
  const context = new Proxy({}, { get(_, key) {
    if (key === 'drawImage') return (...args) => drawCalls.push(args);
    if (key === 'createRadialGradient') return () => ({ addColorStop() {} });
    return () => {};
  }, set() { return true; } });
  elements.game.getContext = () => context;
  Object.assign(elements['map-layer'], { complete: true, naturalWidth: 1469, naturalHeight: 1071 });
  const document = new Element();
  document.body = new Element('body');
  const bodyClasses = new Set(['scene-booting']);
  document.body.classList = {
    contains(name) { return bodyClasses.has(name); },
    add(...names) { names.forEach(name => bodyClasses.add(name)); },
    remove(...names) { names.forEach(name => bodyClasses.delete(name)); },
  };
  document.currentScript = { dataset: { spriteBase, shioponBase, lumiereBase, collisionUrl } };
  document.getElementById = id => elements[id]; document.createElement = tag => {
    const element = new Element();
    if (tag === 'canvas') {
      element.url = 'lumiere_composite';
      element.getContext = () => new Proxy({}, {
        get: (_, operation) => (...args) => surfaceCalls.push({ element, operation, args }),
        set: () => true,
      });
    }
    return element;
  };
  const window = new Element(); window.devicePixelRatio = 3;
  window.dispatchEvent = event => window.emit(event.type, event);
  window.TarotSceneLayout = sceneLayout;
  if (devTransit) window.TarotGardenDevTransit = devTransit;
  if (dialogueState) window.TarotDialogue = {getState:()=>dialogueState};
  const journeyWrites=[];
  window.TarotJourney={set(...args){journeyWrites.push(args);}};
  window.TarotSceneEffects = {
    ready: Promise.resolve(),
    waitImage: async image => image,
    drawMaskedActor(_ctx, _actor, _scale, _density, draw) { draw(_ctx); },
    syncCamera() {},
    drawDebug() {},
  };
  if (!missingSway) window.TarotLumiereSway = { create(image, pose) {
    if (badSway) throw new Error('sway composition unavailable');
    const density=3*63.984375/(pose.baseline_y-pose.body_top);
    const canvas={url:'lumiere_sway/'+image.url.split('/').at(-1),width:Math.ceil(pose.width*density),height:Math.ceil(pose.height*density)};
    swayCreates.push({image,pose,canvas});
    return {canvas,width:canvas.width,height:canvas.height,draw(phase){swayDraws.push({canvas,phase});return canvas;}};
  }};
  class Image {
    complete = true; naturalWidth = 1536; naturalHeight = 512;
    set src(src) {
      this.url = src;
      if (src.includes('lumiere_')) {
        this.naturalWidth = badLumiere ? 1250 : 1254;
        this.naturalHeight = 1254;
      }
      queueMicrotask(() => this.onload?.());
    }
  }
  const fetched = [];
  const deterministicMath = Object.create(Math);
  deterministicMath.random = () => 0.5;
  const CustomEvent = class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } };
  window.CustomEvent = CustomEvent;
  const sandbox = vm.createContext({ window, document, Image, URLSearchParams, CustomEvent, location: { search },
    performance: { now: () => now }, requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; }, setTimeout() { return 1; }, clearTimeout() {},
    fetch: async url => { fetched.push(url); return { ok: true, json: async () => url.includes('lumiere_sprite_manifest') ? (badLumiereManifest ? {...lumiereManifest, phase:1} : lumiereManifest) : url.includes('manifest') ? manifest : badCollision ? { ...collisionData, walkAreas: [] } : collisionData }; },
    Math: deterministicMath,
    console: { error: e => errors.push(e), warn() {}, log() {} } });
  for (const name of ['navigation.js', 'blocked-collision.js', 'controls.js']) vm.runInContext(fs.readFileSync(name, 'utf8'), sandbox, { filename: name });
  // Expose the exact Controls instance created by production game.js so tests can
  // distinguish input-state failures from render-time nav-status snapshots.
  const createControls = window.TarotControls.createControls;
  window.TarotControls.createControls = (...args) => {
    const instance = createControls(...args);
    window.__gardenControls = instance;
    return instance;
  };
  configure?.({window,document,sandbox});
  const gameSource = fs.readFileSync('game.js', 'utf8');
  const resetAnchor = '  function reset() {';
  assert.equal(gameSource.split(resetAnchor).length, 2);
  vm.runInContext(gameSource.replace('  const player = {','  const player = window.__gardenPlayer = {')
    .replace('  function chooseShioponTarget() {','  window.__testGardenExit = {updatePlayer, arm(){gardenExitArmed=true;}};\n\n  function chooseShioponTarget() {')
    .replace('  const lumiere = {', '  const lumiere = window.__gardenLumiere = {')
    .replace(resetAnchor, '  window.__gardenReset = reset;\n' + resetAnchor), sandbox, { filename: 'game.js' });
  for (let i = 0; i < 20 && !document.body.classList.contains('scene-ready'); i++) {
    await new Promise(setImmediate);
    now += 1000 / 60; rafQueue.splice(0).forEach(fn => fn(now));
  }
  if (!badCollision && !badLumiere && !badLumiereManifest && !missingSway && !badSway) assert.equal(document.body.classList.contains('scene-ready'), true, `Garden boot did not reach scene-ready; errors=${errors.map(String).join(' | ')}`);
  const tick = (frames = 1) => { for (let i = 0; i < frames; i++) { now += 1000 / 60; rafQueue.splice(0).forEach(fn => fn(now)); } };
  const state = () => JSON.parse(elements['nav-status'].dataset.state);

  const safeTarget = wanted => runtimeCollision.nearestWalkable(wanted) || wanted;
  const pointer = (type, x, y, extra = {}) => elements.game.emit(type, { pointerId: 1, clientX: 34 + x, clientY: 20 + y, button: 0, isPrimary: true, ...extra });
  const tapWorld = (x, y) => {
    const s = state(), sx = (x - s.origin.x) * s.camera.zoom, sy = (y - s.origin.y) * s.camera.zoom;
    const down = pointer('pointerdown', sx, sy);
    const afterDown = { ...state(), controls: { requested: window.__gardenControls?.state.requested, routeLength: window.__gardenControls?.state.route.length, suspended: window.__gardenControls?.state.suspended } };
    now += 80;
    const up = pointer('pointerup', sx, sy, { timeStamp: now });
    tick(); // nav-status is a render-time debug snapshot; refresh it after input mutation.
    const afterUp = { ...state(), controls: { requested: window.__gardenControls?.state.requested, routeLength: window.__gardenControls?.state.route.length, suspended: window.__gardenControls?.state.suspended } };
    return { sx, sy, down, up, afterDown, afterUp };
  };
  // Landing entry auto-starts the real Garden runtime. Do not click Start again:
  // a second begin() is intentionally ignored once running.
  tick(120);
  // The production game suppresses pointer input while dialogue is active.
  // This harness does not load the dialogue runtime, so provide its inactive contract.
  window.TarotDialogue ??= { getState: () => ({ active: false }) };
  return { elements, window, document, state, tick, tapWorld, pointer, fetched, errors, drawCalls, surfaceCalls, swayCreates, swayDraws, captured, safeTarget, inputTrace, controls: window.__gardenControls, collision: runtimeCollision, location:sandbox.location, journeyWrites };
}

test('390x844 boots with Shion + Shiopon + Lumiere, DPR cap, corrected spawn and actor sizes', async () => {
  const h = await boot(); const s = h.state();
  assert.equal(h.errors.length, 0); assert.equal(s.cssWidth, 390); assert.equal(s.cssHeight, 844);
  assert.equal(h.elements.game.width, 780); assert.equal(h.elements.game.height, 1688);
  assert.deepEqual(s.world, { w: 1448, h: 1086 });
  assert.deepEqual(s.scale, { x: 1, y: 1 });
  assert.equal(s.player.x, 724); assert.equal(s.player.y, 944);
  assert.equal(h.collision.isWalkable(s.player.x, s.player.y), true);
  assert.ok(Math.hypot(s.player.x - 724, s.player.y - 1015) <= 80);
  assert.ok(s.player.y < 960 - 8, 'Garden arrival clears the independently reviewed south exit');
  assert.equal(s.player.dir, 'up');
  assert.deepEqual(s.shiopon.homeRef,{x:810,y:800});
  assert.ok(h.collision.isWalkable(s.shiopon.homeRef.x, s.shiopon.homeRef.y));
  assert.ok(Math.hypot(s.shiopon.homeRef.x - 810, s.shiopon.homeRef.y - 800) <= 16);
  assert.equal(s.lumiere.homeRef.x, 810); assert.equal(s.lumiere.homeRef.y, 212);
  assert.equal(s.lumiere.moving, false); assert.equal(s.lumiereCollisionDistance, 32);
  assert.equal(s.actorCollisionDistance, 26); assert.ok(s.actorGap > s.actorCollisionDistance);
  const shionDraws = h.drawCalls.filter(call => call[0]?.url?.includes('shion_'));
  const shioponDraws = h.drawCalls.filter(call => call[0]?.url?.includes('shiopon_'));
  const lumiereDraws = h.drawCalls.filter(call => call[0]?.url?.includes('lumiere_'));
  const lumiereMotionDraws = lumiereDraws;
  assert.ok(shionDraws.length > 0); assert.ok(shionDraws.every(call => call[8] === 78));
  assert.ok(shioponDraws.length > 0); assert.ok(shioponDraws.every(call => call[8] === 76));
  assert.ok(shionDraws.length >= 12); assert.ok(shioponDraws.length >= 12);
  assert.ok(lumiereMotionDraws.length > 0);
  assert.equal(h.surfaceCalls.length, 0, 'no legacy body-core or sheet composites');
  assert.equal(h.swayCreates.length,4,'one cached compositor per direction');
  assert.ok(lumiereMotionDraws.every(call => call[3] === h.swayCreates[0].canvas.width && call[4] === h.swayCreates[0].canvas.height));
  assert.ok(lumiereMotionDraws.every(call => Math.abs(call[8] * (1168 - 60) / 1254 - 63.984375) < 1e-6));
});
test('Garden direct Continue boots the real runtime at exact authored spawn with restored follower state',async()=>{
  const transit={ok:true,context:{mapId:'star_gate_garden',spawnId:'south_gate',companion:'joined_with_shion'},spawn:{x:724,y:944}};
  const h=await boot({search:'?dev=garden-resume-after-shiopon&navDebug=1',devTransit:transit,
    dialogueState:{active:false,joined:true}});
  const s=h.state();
  assert.equal(s.player.x,724);assert.equal(s.player.y,944);
  assert.equal(s.shiopon.following,true);
  assert.equal(h.collision.isWalkable(s.player.x,s.player.y),true);
  assert.equal(h.errors.length,0);
});
test('failed isolated Garden transit never falls back to production Journey or navigation',async()=>{
  const h=await boot({search:'?from=landing&dev=landing-resume-arrival&navDebug=1',
    devTransit:{ok:false,reason:'fixture-failure'},dialogueState:{active:false,joined:false}});
  h.window.__gardenPlayer.x=724;h.window.__gardenPlayer.y=1008;
  h.window.__testGardenExit.arm();
  h.controls.step=()=>({x:724,y:1012,moving:true,dx:0,dy:1});
  h.window.__testGardenExit.updatePlayer(.05);
  assert.equal(h.location.href,undefined);
  assert.equal(h.journeyWrites.length,0);
  assert.equal(h.controls.state.cancelReason,'dev-return-blocked');
  h.window.emit('keyup',{key:'s'});
});
test('Lumiere draws one fixed full pose per tick without sheet slicing or whole-body fades', async () => {
  const h = await boot();
  for (let i = 0; i < 420; i++) {
    const start = h.drawCalls.length;
    h.tick();
    const calls = h.drawCalls.slice(start).filter(call => call[0]?.url?.includes('lumiere_'));
    assert.equal(calls.length, 1);
    assert.ok(calls[0][0].url.endsWith('lumiere_idle.webp'));
    assert.deepEqual(calls[0].slice(1, 5), [0, 0, h.swayCreates[0].canvas.width, h.swayCreates[0].canvas.height]);
    assert.equal(h.swayCreates.length,4,'no per-frame compositor allocation');
    assert.equal(h.swayDraws.at(-1).phase,h.window.__gardenLumiere.bobPhase,'one shared phase drives local sway');
  }
  assert.equal(h.surfaceCalls.length, 0);
});
test('four directions preserve scale, float continuously and keep phase through facing and stage offsets', async () => {
  const h = await boot();
  const actor = h.window.__gardenLumiere;
  const fixed = {x:actor.x,y:actor.y};
  for (const dir of ['down','up','left','right']) {
    actor.dir = dir;
    const beforePhase = actor.bobPhase;
    for (let i = 0; i < 624; i++) {
      const before = actor.bobOffsetY;
      const start = h.drawCalls.length;
      h.tick();
      assert.ok(Math.abs(actor.bobOffsetY) <= 2.4);
      assert.ok(Math.abs(actor.bobOffsetY - before) < 0.05, 'no integer rounding or pose-driven jump');
      assert.equal(actor.frame,0);
      assert.equal(actor.x,fixed.x); assert.equal(actor.y,fixed.y);
      const calls=h.drawCalls.slice(start).filter(call=>call[0]?.url?.includes('lumiere_'));
      assert.equal(calls.length,1);
      assert.equal(h.swayCreates.length,4);
      assert.equal(h.swayDraws.at(-1).phase,actor.bobPhase);
      const pose=lumiereManifest.poses[dir], call=calls[0];
      assert.ok(call[0].url.endsWith(lumiereManifest.files[dir]));
      assert.ok(Math.abs(call[8] * (pose.baseline_y-pose.body_top)/pose.height - 63.984375)<1e-9);
      const multiplier=call[8]/pose.height;
      assert.ok(Math.abs(call[5]+pose.center_x*multiplier-actor.x)<1e-9);
      assert.ok(Math.abs(call[6]+pose.baseline_y*multiplier-(actor.y-2.7+actor.bobOffsetY+actor.stageOffsetY))<1e-9);
    }
    const error=Math.atan2(Math.sin(actor.bobPhase-beforePhase),Math.cos(actor.bobPhase-beforePhase));
    assert.ok(Math.abs(error)<1e-9,'exact two-period phase continuity');
  }
  const phase=actor.bobPhase;
  actor.stageOffsetY=-5;
  actor.dir='up';h.tick();
  assert.ok(Math.abs(actor.bobPhase-phase-(Math.PI*2/5.2/60))<1e-9);
  assert.equal(actor.stageOffsetY,-5,'visual offset does not rewrite stage state');
  h.window.__gardenReset();
  assert.equal(actor.bobPhase,0); assert.equal(actor.bobOffsetY,0);
  assert.equal(actor.stageOffsetY,0);assert.equal(actor.dir,'down');assert.equal(actor.frame,0);
});
test('Lumiere invalid images, manifest or compositor dependency never become scene-ready', async () => {
  for(const options of [{badLumiere:true},{badLumiereManifest:true},{missingSway:true},{badSway:true}]){
    const h=await boot(options);
    assert.equal(h.document.body.classList.contains('scene-ready'),false);
    assert.equal(h.document.body.classList.contains('scene-load-error'),true);
    assert.equal(h.elements.start.disabled,true);
    assert.equal(h.errors.length,1);
  }
});
test('Lumiere has solid collision while remaining fixed at the gate', async () => {
  const h = await boot();
  for (const [x, y, frames] of [[880, 900, 180], [880, 650, 220], [860, 390, 260], [810, 212, 260]]) {
    h.tapWorld(x, y); h.tick(frames);
  }
  const s = h.state();
  assert.equal(s.reason, 'npc-blocked'); assert.equal(s.player.moving, false);
  assert.ok(s.lumiereGap >= s.lumiereCollisionDistance);
  assert.ok(s.lumiereGap < s.lumiereCollisionDistance + 8, `gap=${s.lumiereGap} reason=${s.reason}`);
  assert.equal(s.lumiere.x, 810); assert.equal(s.lumiere.y, 212);
});
test('Garden pointer payload is accepted by the production controls contract', async () => {
  const h = await boot();
  const controls = h.window.TarotControls.createControls(
    h.collision,
    h.window.TarotNavigation.createNavigator(
      h.collision,
      { cell: 16 },
    ),
  );
  const before = h.state();
  const p = h.safeTarget({ x: 810, y: 700 });
  const x = (p.x - before.origin.x) * before.camera.zoom;
  const y = (p.y - before.origin.y) * before.camera.zoom;
  const payload = { id: 1, x, y, time: 3000, width: before.cssWidth, primary: true, button: 0, world: { x: p.x, y: p.y } };
  assert.equal(controls.pointerDown(payload), true);
  assert.equal(controls.state.gesture.id, 1);
  const action = controls.pointerEnd({ id: 1, x, y, time: 3080, cancelled: false }, { x: before.player.x, y: before.player.y });
  assert.ok(action);
  assert.ok(controls.state.requested);
});

test('Garden registered pointerdown handler accepts the same browser-like event directly', async () => {
  const h = await boot();
  const handler = h.elements.game.listeners.get('pointerdown')?.[0];
  assert.equal(typeof handler, 'function');
  const before = h.state();
  const p = h.safeTarget({ x: 810, y: 700 });
  const x = (p.x - before.origin.x) * before.camera.zoom;
  const y = (p.y - before.origin.y) * before.camera.zoom;
  const event = {
    type: 'pointerdown',
    pointerId: 1,
    clientX: 34 + x,
    clientY: 20 + y,
    button: 0,
    isPrimary: true,
    timeStamp: 3000,
    preventDefault() { this.defaultPrevented = true; },
  };
  handler(event);
  assert.equal(event.defaultPrevented, true);
  assert.equal(h.captured.has(1), true, 'registered game.js pointerdown handler rejected an otherwise valid pointer');
});

test('Garden registered pointerup handler completes the accepted gesture', async () => {
  const h = await boot();
  const downHandler = h.elements.game.listeners.get('pointerdown')?.[0];
  const upHandler = h.elements.game.listeners.get('pointerup')?.[0];
  assert.equal(typeof downHandler, 'function');
  assert.equal(typeof upHandler, 'function');
  const before = h.state();
  const p = h.safeTarget({ x: 810, y: 700 });
  const x = (p.x - before.origin.x) * before.camera.zoom;
  const y = (p.y - before.origin.y) * before.camera.zoom;
  const down = { type: 'pointerdown', pointerId: 1, clientX: 34 + x, clientY: 20 + y, button: 0, isPrimary: true, timeStamp: 3000, preventDefault() {} };
  downHandler(down);
  assert.equal(h.captured.has(1), true);
  assert.ok(h.controls.state.gesture, 'production Controls lost gesture immediately after pointerdown');
  const gesture = { ...h.controls.state.gesture, world: { ...h.controls.state.gesture.world } };
  const up = { type: 'pointerup', pointerId: 1, clientX: 34 + x, clientY: 20 + y, button: 0, isPrimary: true, timeStamp: 3080, preventDefault() {} };
  upHandler(up);
  const controlsAfterUp = {
    gesture: h.controls.state.gesture,
    requested: h.controls.state.requested,
    routeLength: h.controls.state.route.length,
    reason: h.controls.state.cancelReason,
    suspended: h.controls.state.suspended,
  };
  h.tick(); // controls state is exposed through nav-status during draw().
  const after = h.state();
  assert.ok(h.controls.state.requested, `production pointerEnd rejected gesture=${JSON.stringify(gesture)} after=${JSON.stringify(controlsAfterUp)} event=${JSON.stringify({pointerId:up.pointerId,timeStamp:up.timeStamp,type:up.type,clientX:up.clientX,clientY:up.clientY})}`);
  assert.equal(h.controls.state.requested.x, p.x);
  assert.equal(h.controls.state.requested.y, p.y);
  assert.equal(h.captured.size, 0);
});

test('canvas tap uses camera/zoom/element offset and does not jump the camera to the destination', async () => {
  const h = await boot(), before = h.state(); const p = { x: 790, y: 330 }; const trace = h.tapWorld(p.x, p.y); const after = h.state();
  assert.equal(trace.afterDown.suspended, false, `tap down suspended; before=${JSON.stringify(before)} down=${JSON.stringify(trace.afterDown)}`);
  assert.ok(trace.afterUp.controls.requested, `pointerup did not reach controls.tap; trace=${JSON.stringify({sx:trace.sx,sy:trace.sy,before,down:trace.afterDown,up:trace.afterUp,input:h.inputTrace})}`);
  assert.ok(h.controls.state.route.length); assert.ok(h.controls.state.requested); const expected = { x: 790, y: 330 }; assert.ok(Math.abs(h.controls.state.requested.x - expected.x) < 0.01); assert.ok(Math.abs(h.controls.state.requested.y - expected.y) < 0.01);
  assert.ok(Math.abs(after.camera.y - before.camera.y) < 8); h.tick(); assert.ok(h.state().player.moving);
  assert.equal(h.elements.joystick.hidden, true); assert.equal(h.captured.size, 0);
  h.tick(700); const arrived = h.state();
  assert.equal(arrived.route.length, 0); assert.equal(arrived.player.moving, false);
  assert.equal(arrived.reason, 'arrived');
  assert.ok(Math.hypot(arrived.player.x-p.x,arrived.player.y-p.y) < 8, 'tap must reach the selected destination within the production 8px arrival radius');
  const idleDirection = arrived.player.dir; h.tick(120); assert.equal(h.state().player.dir, idleDirection);
});
test('real drag/keyboard bindings cancel movement and production reset clears held input', async () => {
  const h = await boot(); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })();
  h.pointer('pointerdown', 110, 600); h.pointer('pointermove', 135, 600); h.tick();
  assert.equal(h.controls.state.route.length, 0); assert.equal(h.controls.state.stick.active, true, `drag did not activate production stick; controls=${JSON.stringify({gesture:h.controls.state.gesture,stick:h.controls.state.stick,reason:h.controls.state.cancelReason})}`); assert.equal(h.elements.joystick.hidden, false);
  assert.doesNotMatch(fs.readFileSync('index.html', 'utf8'), /id="reset"/);
  h.window.emit('keydown', { key: 'w' });
  assert.equal(h.controls.state.keys.size, 1);
  h.window.__gardenReset(); h.tick();
  assert.equal(h.controls.state.stick.active, false);
  assert.equal(h.controls.state.keys.size, 0);
  assert.equal(h.controls.state.gesture, null);
  assert.equal(h.controls.state.route.length, 0);
  assert.equal(h.state().player.moving, false);
  assert.equal(h.collision.isWalkable(h.state().player.x, h.state().player.y), true);
  assert.equal(h.elements.joystick.hidden, true); assert.ok(h.state().collisionVersion >= 6);
  assert.ok(Number.isFinite(h.state().player.x)); assert.ok(Number.isFinite(h.state().player.y));
  assert.ok(h.collision.isWalkable(h.state().shiopon.homeRef.x, h.state().shiopon.homeRef.y));
  h.pointer('pointerup', 135, 600); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })();
  h.window.emit('keydown', { key: 'w' }); h.tick(); assert.equal(h.state().route.length, 0);
  h.window.emit('keyup', { key: 'w' }); h.tick(); assert.equal(h.state().player.moving, false);
});
test('four directions use all four Shion walk frames then the matching idle frame', async () => {
  const h = await boot();
  // Independently reviewed 80px cardinal segments on current gate stairs.
  // Stage skip positions the actor exactly, without changing collision/input.
  for (const [key, dir, idleIndex, x, y, dx, dy] of [
    ['d', 'right', 3, 740, 330, 80, 0], ['w', 'up', 1, 810, 365, 0, -80],
    ['a', 'left', 2, 830, 330, -80, 0], ['s', 'down', 0, 810, 290, 0, 80],
  ]) {
    const center = { x, y };
    assert.ok(h.collision.segmentClear(center, { x: x + dx, y: y + dy }));
    h.window.emit('tarot-breaker:interaction-start');
    const position = h.window.TarotStage.perform({type:'move',actor:'shion',target:{x,y},duration:300});
    position.finish();await position.promise;h.tick();
    assert.equal(h.state().player.x,x);assert.equal(h.state().player.y,y);
    h.window.emit('tarot-breaker:interaction-end');
    const frames = new Set(); const drawStart = h.drawCalls.length; h.window.emit('keydown', { key });
    for (let i = 0; i < 25; i++) { h.tick(); frames.add(h.state().player.frame); assert.equal(h.state().player.dir, dir); assert.equal(h.state().player.moving, true); }
    assert.equal(frames.size, 4, JSON.stringify({dir, player:h.state().player}));
    const walkingCalls = h.drawCalls.slice(drawStart).filter(call => call[0]?.url?.endsWith(`shion_walk_${dir}.png`));
    assert.ok(walkingCalls.length > 0);
    h.window.emit('keyup', { key }); const idleStart = h.drawCalls.length; h.tick();
    assert.equal(h.state().player.dir, dir); assert.equal(h.state().player.moving, false);
    const idleCalls = h.drawCalls.slice(idleStart).filter(call => call[0]?.url?.endsWith('shion_idle.png'));
    assert.ok(idleCalls.length > 0); assert.equal(idleCalls.at(-1)[1], idleIndex * 384);
  }
});
test('pointercancel, lost capture, blur and hidden page prevent stuck movement', async () => {
  for (const event of ['pointercancel', 'lostpointercapture', 'blur', 'visibilitychange', 'pagehide']) {
    const h = await boot(); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })(); h.pointer('pointerdown', 110, 600); h.pointer('pointermove', 150, 600);
    if (event.startsWith('pointer') || event === 'lostpointercapture') h.pointer(event, 150, 600);
    else if (event === 'visibilitychange') { h.document.hidden = true; h.document.emit(event); }
    else h.window.emit(event);
    h.tick(); assert.equal(h.state().route.length, 0); assert.equal(h.elements.joystick.hidden, true); assert.equal(h.state().player.moving, false);
  }
});
test('future interaction lifecycle cancels and suspends player movement', async () => {
  const h = await boot(); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })(); h.window.emit('tarot-breaker:interaction-start'); h.tick();
  assert.equal(h.state().route.length, 0); assert.equal(h.state().suspended, true); assert.equal(h.state().shiopon.moving, false);
  h.tapWorld(810, 600); assert.equal(h.state().route.length, 0);
  h.window.emit('tarot-breaker:interaction-end'); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })(); assert.ok(h.state().route.length);
});
test('stage commands face actors, animate safe steps and expose a skip-to-end handle', async () => {
  const h = await boot();
  h.window.emit('tarot-breaker:interaction-start');
  await h.window.TarotStage.perform({ type: 'face', actor: 'shiopon', target: 'flower' }).promise;
  h.tick();
  assert.equal(h.state().shiopon.dir, 'right');

  const lumiereDrawStart = h.drawCalls.length;
  await h.window.TarotStage.perform({ type: 'face', actor: 'lumiere', target: 'gate' }).promise;
  h.tick();
  assert.equal(h.state().lumiere.dir, 'up');
  assert.ok(
    h.drawCalls.slice(lumiereDrawStart).some(call =>
      call[0]?.url?.endsWith('lumiere_hover-back.webp')),
  );

  const before = h.state().player;
  const step = h.window.TarotStage.perform({
    type: 'step', actor: 'shion', direction: 'up', distance: 12, duration: 300,
  });
  h.tick(3);
  assert.equal(h.state().stage.shion.kind, 'move');
  assert.equal(h.state().player.moving, true);
  step.finish();
  await step.promise;
  h.tick();
  const after = h.state();
  assert.equal(after.stage.shion, null);
  assert.equal(after.player.moving, false);
  assert.ok(Math.abs(after.player.y - (before.y - 12)) < 0.01);
  h.window.emit('tarot-breaker:interaction-end');
});
test('Shiopon bounce is visible mid-action and returns to its exact baseline', async () => {
  const h = await boot();
  h.window.emit('tarot-breaker:interaction-start');
  const bounce = h.window.TarotStage.perform({
    type: 'bounce', actor: 'shiopon', height: 7, duration: 320,
  });
  h.tick(6);
  assert.equal(h.state().stage.shiopon.kind, 'bounce');
  assert.ok(h.state().shiopon.stageOffsetY < -1);
  bounce.finish();
  await bounce.promise;
  h.tick();
  assert.equal(h.state().shiopon.stageOffsetY, 0);
  assert.equal(h.state().stage.shiopon, null);
  h.window.emit('tarot-breaker:interaction-end');
});
test('desktop click uses the same input at camera zoom 1.22', async () => {
  const h = await boot({ width: 1280, height: 900 }); (() => { const p = h.safeTarget({ x: 810, y: 700 }); h.tapWorld(p.x, p.y); })();
  assert.equal(h.state().camera.zoom, 1.22); const requested = h.controls.state.requested; const expected = h.safeTarget({ x: 810, y: 700 }); assert.ok(requested); assert.ok(Math.abs(requested.x - expected.x) < 0.01); assert.ok(Math.abs(requested.y - expected.y) < 0.01);
  assert.ok(h.controls.state.route.length);
});
test('preview asset configuration loads the same game and rejects invalid collision data', async () => {
  const h = await boot({ spriteBase: '/sprites/', collisionUrl: '/official-collision.json' });
  assert.ok(h.fetched.includes('/sprites/shion_sprite_manifest.json')); assert.ok(h.fetched.includes('/official-collision.json'));
  assert.equal(h.errors.length, 0);
  const bad = await boot({ badCollision: true }); assert.equal(bad.elements.start.disabled, true); assert.equal(bad.errors.length, 1);
});

test('Garden issues one public handoff only after a real unlocked eastward player step', async () => {
  const gate = require('../garden-east-passage.js');
  const resume = require('../progress-resume.js');
  const core = require('../progress.js');
  const data = new Map();
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
  const completedEvents = ['alenon_prologue', 'landing_devil_memory', 'garden_shiopon_meet',
    'garden_lumiere_gate', 'garden_star_gate_anomaly', 'garden_star_sand_route_known'];
  const source = {version:1, checkpoint:{mapId:'star_gate_garden',spawnId:'south_gate'},
    completedEvents, companion:'joined_with_shion'};
  storage.setItem(core.STORAGE_KEY, JSON.stringify(source));
  const navigations = [];
  const dialogue = {active:false, joined:true};
  const h = await boot({dialogueState:dialogue, configure({window}) {
    window.sessionStorage = storage;
    window.crypto = {randomUUID: () => 'test-garden-departure'};
    window.TarotGardenEastPassage = {...gate, routeKnown: () => gate.routeKnown(storage)};
    window.TarotProgressCore = {createProgress: () => core.createProgress({storage})};
    window.TarotProgressResume = resume;
    window.TarotRuntimeEntry = {navigate(url) {navigations.push(url); return {ok:true};}};
  }});
  const actor = h.window.__gardenPlayer;
  const step = () => h.window.__testGardenExit.updatePlayer(.05);
  Object.assign(actor, {x:1394,y:800});
  assert.ok(h.controls.tap({x:1408,y:800}, {x:1394,y:800}));
  assert.equal(storage.getItem(resume.HANDOFF_KEY), null, 'planning the route never issues a receipt');
  dialogue.active = true;
  step();
  assert.deepEqual(navigations, [], 'a dialogue prevents departure even with a pending step');
  dialogue.active = false;
  Object.assign(actor, {x:1394,y:800});
  h.controls.keyDown('ArrowRight');
  step();
  step();
  assert.deepEqual(navigations, ['./hoshisuna-main.html?from=garden']);
  const receipt = JSON.parse(storage.getItem(resume.HANDOFF_KEY));
  assert.equal(receipt.phase, 'pending');
  assert.deepEqual(receipt.edge, {sourceMapId:'star_gate_garden',destinationMapId:'hoshisuna',
    spawnId:'west_entrance',reason:'garden_to_hoshisuna'});
  assert.equal(storage.getItem(core.STORAGE_KEY), JSON.stringify(source), 'Garden stays the durable checkpoint');
});
