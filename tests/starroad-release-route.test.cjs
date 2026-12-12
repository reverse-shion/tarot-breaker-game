'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const B=require('../garden-east-passage.js');
const Nav=require('../navigation.js');
const garden=Nav.createCollision(require('../assets/maps/star-country-gate-garden-collision.json'));
const road=Nav.createCollision(require('../assets/events/hoshisuna/map/starroad-collision.json'));
test('B line is crossed only by eastbound movement on the authored passage',()=>{
 const west={x:1390,y:800},east={x:1406,y:800};
 assert.equal(garden.segmentClear(west,east),true);
 assert.equal(B.crossesEastExit(west,east),true);
 assert.equal(B.crossesEastExit(east,west),false);
 assert.equal(B.crossesEastExit(west,west),false);
 assert.equal(B.crossesEastExit({x:1390,y:739},{x:1406,y:739}),false);
 assert.equal(B.crossesEastExit({x:1390,y:845},{x:1406,y:845}),false);
 assert.equal(B.crossesEastExit({x:724,y:940},{x:724,y:950}),false);
 assert.equal(B.crossesEastExit(null,east),false);
});
test('canonical Starroad arrival keeps both actors on walkable ground',()=>{
 const {player,companion,direction}=B.STARROAD_SPAWN;
 assert.deepEqual(player,{x:108,y:488});
 assert.deepEqual(companion,{x:52,y:488});
 assert.equal(direction,'right');
 assert.equal(road.isWalkable(player.x,player.y),true);
 assert.equal(road.isWalkable(companion.x,companion.y),true);
});
