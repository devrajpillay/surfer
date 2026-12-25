// Run with node test.mjs. Integrate the actual game functions without a browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const code = ["math.js", "motion.js", "racing.js", "physics.js", "surfer.js"]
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
// High / King tide must generate real overhead clearance and award the
// barrel bonus only to a surfer riding the moving face, never a low-tide ride.
for(tide=0;tide<3;tide++){
 createState(false); tick(12);
 keys.KeyA=true;
 let ridden=false;
 for(let i=0;i<40*120;i++){
   tick(1/120);
   if(P.barrelTime>1 && P.barrel>.9){
     assert.ok(barrelRoof(P.x,P.z,P.time)>P.y+1.65);
     ridden=true; break;
   }
 }
 assert.equal(ridden,tide>0);
 if(ridden){
   const score=P.score;
   keys={};tick(.5);
   assert.ok(P.barrelTime===0 && P.score>score && P.barrel<.15);
 }
 console.log(conditions[tide].name+' barrel test passed');
}
for(tide=0;tide<3;tide++){
 createState(true);
 keys.KeyW=true;
 tick(5);
 assert.ok(P.speed>28);
 assert.equal(P.rivals.length,5);
 startDive();tick(1.45);
 assert.ok(P.under>.99 && P.depth>1 && P.y>sand(P.x,P.z));
 const remaining=P.diveTime;
 startDive();assert.equal(P.diveTime,remaining);
 keys.KeyD=true;
 tick(.18);keys.KeyD=false;
 assert.ok(P.heading>.1 && P.x>0);
 tick(3-1.63-1/120);
 assert.ok(P.diveTime>0 && !P.air);
 const submergedSpeed=P.speed;
 tick(1/120);
 assert.equal(P.diveTime,0);
 assert.ok(P.air && P.launch && P.vy>7 && P.burst>0);
 assert.ok(P.speed>submergedSpeed+8 && P.speed<=43);
 tick(.45);
 assert.ok(P.air);
 tick(2.9);
 assert.ok(!P.air && !P.burst && !P.launch && P.diveCooldown>0);
 startDive();assert.equal(P.dives,1);
 tick(1.65);startDive();assert.equal(P.dives,2);
 switchRide();
 assert.ok(!P.ski && !P.diveTime && !P.burst);
 console.log(conditions[tide].name+' jet dive and launch passed');
}
tide=1;
for(const duration of [180,300]){
 createState(true,duration);
 keys.KeyW=true;
 tick(3-1/120);startDive();
 assert.equal(P.diveTime,0);
 assert.equal(P.z,startZ);
 assert.equal(P.race.ticks,-1);
 tick(1/120);
 assert.equal(P.race.ticks,0);
 switchRide();assert.ok(P.ski);
 tick(5);startDive();tick(3.6);
 assert.ok(P.air && P.race.top>37);
 tick(duration-8.6-1/120);
 assert.equal(P.race.done,false);
 tick(1/120);
 assert.ok(P.race.done);
 assert.equal(P.race.ticks,duration*120);
 assert.ok(P.ringCount>1);
 const order=raceStandings(P);
 assert.equal(order.length,6);
 assert.equal(order[P.race.place-1].player,true);
 assert.ok(order.every((a,i)=>a.distance>duration*25&&(!i||a.distance<=order[i-1].distance)));
 const end=P.z;
 tick(.5);assert.equal(P.z,end);
 console.log(duration/60+' minute race passed, placed '+P.race.place+' of 6');
}
// Every character should animate on each craft. Sample the wrist and ankle
// transforms during a sprint, a sharp turn and an underwater launch.
for(chosenRider=0;chosenRider<crew.length;chosenRider++){
  tide=chosenRider%3;
  for(const ski of [true,false]){
    createState(ski,ski?180:0);
    assert.equal(P.person,chosenRider);
    const ids=[P,...P.rivals].map(r=>r.person);
    assert.equal(new Set(ids).size,6);
    assert.ok(P.rivals.every(a=>a.name===crew[a.person].name && a.paint===crew[a.person].color));
    keys.KeyW=true;
    let maxLean=0,compression=0,launched=false;
    for(let k=0;k<12*120;k++){
      keys.KeyD=k>=611&&k<750;
      keys.KeyA=k>=750&&k<830;
      if(k===745)startDive();
      if(!ski)keys.KeyC=k>850&&k<998;
      simulate(1/120);
      if(k%15)continue;
      const bones=poseBones(P);
      assert.equal(bones.length,16);
      assert.ok(bones.flat().every(Number.isFinite));
      for(const a of [P,...P.rivals]){
        const m=a.motion;
        assert.ok([a.y,a.pitch,a.bank,m.tilt,m.compress,m.head,m.hair,m.drive].every(Number.isFinite));
      }
      if(ski)for(const side of [-1,1]){
        const hand=point(bones[side===1?15:14],[.496*side,1.091,-.208]);
        const foot=point(bones[side===1?11:6],[.202*side,.073,-.012]);
        assert.ok(len(sub(hand,[side*.342,1.18,-.264]))<.012);
        assert.ok(len(sub(foot,[side*.372,.53,-.095]))<.005);
      }
      launched ||= P.launch;
      maxLean=max(maxLean,abs(P.motion.tilt));
      compression=max(compression,P.motion.compress);
    }
    assert.ok(maxLean>.32 && compression>.14);
    assert.equal(launched,ski);
  }
}
console.log('All six rider rigs passed on both craft');
`,
  { assert, console },
);
