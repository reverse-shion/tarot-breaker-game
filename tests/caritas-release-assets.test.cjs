const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { images } = require('../caritas-battle-presentation.js');

const root = path.resolve(__dirname, '..');

function shippedFile(url) {
  const relative = decodeURIComponent(url.split(/[?#]/, 1)[0]);
  const filename = path.join(root, relative);
  assert.ok(fs.existsSync(filename), 'Missing release dependency: ' + relative);
  assert.ok(fs.statSync(filename).size > 0, 'Empty release dependency: ' + relative);
  return filename;
}

test('Star Road entry ships its scripts, styles, and locally referenced media', () => {
  const html = fs.readFileSync(path.join(root, 'hoshisuna-main.html'), 'utf8');
  const references = [...html.matchAll(/(?:src|href|data-(?:depth|collision|bgm)-url)="(\.\/[^"]+)"/g)];
  for (const [, url] of references) {
    const filename = shippedFile(url);
    if (!/\.(js|css)$/.test(filename)) continue;
    const source = fs.readFileSync(filename, 'utf8');
    for (const [, asset] of source.matchAll(/["'](\.\/assets\/[^"'\n]+?\.(?:webp|png|mp3|m4a|ogg|json))(?:\?[^"'\n]*)?["']/g)) {
      shippedFile(asset);
    }
  }
});

test('all Caritas reaction portraits and every farewell frame ship with the release', () => {
  for (const pose of ['closed', 'notice', 'guarded', 'hesitate', 'resolve', 'resist', 'accept', 'relief', 'normal']) {
    shippedFile(images[pose]);
  }
  for (let frame = 1; frame <= 16; frame++) {
    shippedFile('./assets/events/hoshisuna/caritas/sg_rise_' + String(frame).padStart(2, '0') + '.webp');
  }
});

test('the regular title and Garden load their required companion sheets from the same release', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const config = /<script\b[^>]*src="\.\/game\.js[^"]*"[^>]*>/.exec(html)[0];
  const base = /data-shiopon-base="([^"]+)"/.exec(config)[1];
  assert.equal(base, './assets/sprites/shiopon/');
  for (const pose of ['idle', 'walk_down', 'walk_up', 'walk_left', 'walk_right']) {
    shippedFile(base + 'shiopon_' + pose + '.png');
  }
});
