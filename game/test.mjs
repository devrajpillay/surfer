// Run with node test.mjs. Integrate the actual game functions without a browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const code = ["math.js", "physics.js"]
  .map((name) => readFileSync(new URL(name, import.meta.url), "utf8"))
  .join("\n");
runInNewContext(
  code +
    `
const feedback=()=>{}, notifyRide=()=>{}, setRideText=()=>{};
function tick(seconds) {
 for(let i=0;i<round(seconds*120);i++){
  simulate(1/120);
  if(![P.x,P.y,P.z,...P.cam,...P.aim,P.heading,P.speed,P.pitch,P.bank].every(Number.isFinite))
    throw new Error("Non-finite position");
  assert.ok(P.particles.length<=480 && P.trail.length<=50);
  assert.equal(P.rings.length,6);
 }
}
let amplitudes=[];
for(tide=0;tide<3;tide++){
 createState(false);
 assert.ok(P.run);
 tick(5.5);
 assert.ok(!P.run && P.pop===1);
 tick(2.3);
 assert.ok(P.ringCount>=1 && P.score>=250);
 const start=P.score;
 jumpBuffer=.24;
 keys.KeyA=true;
 tick(.37);
 assert.ok(P.air && P.spin>0 && P.x<0);
 keys={};tick(3);
 assert.ok(!P.air && P.score>start);
 keys.KeyC=true;
 tick(2);assert.ok(P.under>.95 && P.depth>3);
 keys={};tick(2);assert.ok(P.under<.01 && P.depth<.02);
 const score=P.score;
 switchRide();assert.ok(P.ski && P.score===score);
 keys={KeyW:true,KeyD:true};tick(4);assert.ok(P.speed>17 && P.heading>0);
 keys={};switchRide();assert.ok(!P.ski);
 keys.KeyA=true;
 let longest=0;
 for(let k=0;k<100;k++){
  tick(.3);
  longest=max(longest,P.faceTime);
 }
 assert.ok(longest>1.5);
 const samples=Array.from({length:400},(_,i)=>wave(0,-25-i,2.5));
 amplitudes.push(max(...samples)-min(...samples));
 console.log(conditions[tide].name+' passed');
 createState(true);
 assert.ok(P.ski && !P.run);
 keys.KeyS=true;
 tick(3);assert.ok(P.speed<9);
}
assert.ok(amplitudes[0]<amplitudes[1] && amplitudes[1]<amplitudes[2]);
`,
  { assert, console },
);
