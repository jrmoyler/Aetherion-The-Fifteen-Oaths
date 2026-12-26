// Distances are metres in the ward's local frame. A lift's h is its destination
// above the paving. The simulation never trusts a client height or stopwatch.
import { wards } from './ward-plan.js';

export const TRIAL_COUNTDOWN = 3000;
const courses = new Map();

function route(n, name, brief, design, reward = 12) {
  const ward = wards[n - 1], points = [];
  function mark(u,d,label,hold=0,h=0,radius=1.65) {
    points.push(Object.freeze({ ...ward.world(u,d), u,d,label,hold,h,radius }));
  }
  function counter(i,label,hold=850) {
    const [u,d]=ward.halls[i];
    mark(0,d,u<0 ? 'Turn left' : 'Turn right');
    mark(u-Math.sign(u)*1.55,d,label,hold,0,1.4);
    mark(0,d,'Back to the avenue');
  }
  function approach() {
    mark(0,12,'First arch');
    mark(0,32,'Lamp row');
    mark(0,42,'Court threshold');
  }
  design(mark,counter,approach);
  let length=0, work=0, previous=ward.site;
  for(const point of points) {
    length+=Math.hypot(point.x-previous.x,point.z-previous.z);
    work+=point.hold;
    previous=point;
  }
  // Gold expects a committed line and little time lost at turns. The clear
  // limit allows normal walking speed and enough time to orient on touch.
  const par=Math.ceil(length/7.5+work/1000+points.length*.35)*1000;
  const limit=Math.ceil((length/3.6+work/1000+points.length*2+10)/5)*5000;
  courses.set(n,Object.freeze({n,name,brief,points:Object.freeze(points),par,limit,reward,goldBonus:5}));
}

route(1,'The missing four minutes','Take the drowned address from the desk and synchronise the bell at the waterline.',(m,c)=>{
  c(0,'Copy No. 19'); m(0,42,'Quay'); m(-5,45,'Read flood mark',650); m(-2,45,'Set the bell',1200); m(4,45,'Signal the skiff');
});
route(2,'Fire under ice','Alternate fire and frost. Finish by sealing the melt channel.',m=>{
  m(0,12,'Coal cart'); m(-2,22,'Heat'); m(2,29,'Ice'); m(-2,36,'Heat');
  m(0,43,'Channel lip'); m(-5,44.5,'Open fire drawer',700); m(5,44.5,'Close ice drawer',700); m(0,44,'Set the tile',1100);
});
route(3,'Three taps for Neri','Relay the short, short, long signal beneath the suspended bridge.',(m,c,a)=>{
  a(); m(-7,48,'One tap',400); m(0,51,'Two taps',400); m(7,48,'Hold the last note',1400); m(0,42,'Answer the gallery');
});
route(4,'Filter cascade','Flush the four beds from the highest filter to the lowest.',(m,c,a)=>{
  a(); [-9,-3,3,9].forEach((x,i)=>m(x,44.5,'Flush bed '+(i+1),900-i*150));
});
route(5,'Dinner for one more','Fetch a bowl and lay an extra setting in the rain court.',(m,c)=>{
  c(2,'Fill the bowl'); m(0,43,'Carry the broth'); m(-3,46,'Light the lamp',500); m(0,49,'Set the spare place',900);
});
route(6,'Two departures','Mirror both departures, then sustain the alignment at the central lens.',m=>{
  m(-2,15,'First heading'); m(2,25,'Second heading'); m(0,40,'Fairground');
  m(-9,44,'Sight the left dock',800); m(9,44,'Sight the right dock',800); m(0,43,'Lock the image',1350);
});
route(7,'Last lantern out','Carry lamp oil to the dock before the crane unloads.',(m,c)=>{
  c(1,'Seal the oil'); m(0,42,'Find the quay'); m(-8,44,'First berth'); m(0,44,'Second berth'); m(8,44,'Fuel the crane',950);
});
route(8,'Brake test','Test both wagons before Hanno releases the freight.',(m,c,a)=>{
  a(); m(0,47,'Release brake',550); m(10,47,'Inspect east bogie',1000); m(-10,47,'Inspect west bogie',1000); m(0,46,'Pull the brake',450);
});
route(9,'Nine lives of the spindle','Ride each lift and cross all nine galleries. Stay on deck until you ride down.',(m,c,a)=>{
  a();
  for(let i=1;i<=9;i++) {
    const x=i%2 ? -8 : 8, h=5.4*i;
    m(x,48,'Lift to floor '+i,1700,h);
    m(x,52,'Gallery '+i,0,h);
    m(-x,52,'Lock bearing '+i,450,h);
  }
  m(8,48,'Express descent',3500); m(0,42,'Report to Seli');
},32);
route(10,'The broken halo','Light both vigils, then face the counterfeit throne without breaking the seal.',(m,c,a)=>{
  a(); m(-5,47,'West vigil',900); m(5,47,'East vigil',900); m(0,49,'Resist the mask',2200,0,1.25); m(0,40,'Escape the halo');
},16);
route(11,'Five stone fingers','Sound each finger in order. The middle joint needs a longer strike.',(m,c,a)=>{
  a(); [-6,-3,0,3,6].forEach((x,i)=>m(x,45,'Strike '+(i+1),i===2?1100:350,0,1.15));
});
route(12,'Cold ash','Gather three cooled cones and return one to the nursery.',m=>{
  m(0,13,'Collect tongs'); m(-2,21,'First cone',550); m(2,33,'Second cone',550); m(-3,45,'Third cone',550); m(2,46,'Plant the seed',1200);
});
route(13,'Winter post','Deliver mail to the skiffs in pennant order. Cross back to the ice station.',(m,c,a)=>{
  a(); [0,-12,6,-6,12].forEach((x,i)=>m(x,44.5,'Postbag '+(i+1))); m(0,42,'Ice station');
});
route(14,'The missing summer','Recover a rubbing from both tusks and file it in the archive.',(m,c)=>{
  m(0,12,'Ice tunnel'); m(0,42,'Fossil gallery'); m(-6,47,'Left rubbing',800); m(5,47,'Right rubbing',800);
  m(0,40,'Leave the fossil'); c(3,'File the casting');
});
route(15,'Fulgur Race','Sprint through six wind gates, cut across the crown and break the finish line.',(m,c,a)=>{
  a();
  [[-13,46],[-17,52],[-13,58],[0,60],[13,58],[17,52],[13,46],[0,42]].forEach(([x,d],i)=>
    m(x,d,['Gate 1','Gate 2','Gate 3','Storm crown','Gate 4','Gate 5','Gate 6','Finish line'][i],0,0,2));
},20);
route(16,'Cloud Mercy','Board the airship, supply the cabin and pilot, then return to the pier.',(m,c,a)=>{
  a(); m(0,48,'Board the lift',3000,16); m(-7,52,'Stock the cabin',1100,16);
  m(-7,55,'Check the rigging',450,16); m(0,55,'Weather station',650,16);
  m(8,52,'Signal the pilot',950,16); m(0,48,'Return to port',3000); m(0,42,'Leave the pier');
},22);
route(17,'Song of the calf','Echo the migration call at three windows, then wait for the reply.',(m,c,a)=>{
  a(); m(-8,44,'Low call',1200); m(-2,44,'Mid call',800); m(6,44,'High call',400); m(0,43,'Listen for the calf',1650);
});
route(18,'Smallest hoof','Trace a wandering calf through the forked trail without missing a print.',m=>{
  [[0,12],[2,18],[-1,24],[2,29],[-2,35],[2,42],[0,47]].forEach(([x,d],i)=>m(x,d,'Print '+(i+1),0,0,1.15));
});
route(19,'Light for the school','Align the three reflectors, then race the beam back to the first arch.',m=>{
  m(0,14,'Collect mirror'); m(0,41.25,'Approach terrace');
  [-6,6,0].forEach((x,i)=>m(x,41.25,'Focus '+(i+1),750,0,1.15)); m(0,27,'Track the beam'); m(0,12,'Light the school');
});
route(20,'The smallest kite','Balance the four lines, working from the outer reels inward.',(m,c,a)=>{
  a(); [-10,10,-4,4].forEach((x,i)=>m(x,46.5,'Reel '+(i+1),550+i*150));
});
route(21,'Rescue frequency','Tune the two outside pipes. Hold steady under the returning rays.',(m,c,a)=>{
  a(); m(10,46,'Call east',1250); m(-10,46,'Call west',1250); m(0,46,'Sustain the beacon',2300,0,1.25);
});
route(22,'The true stall','Follow the caravan bells past three false reflections to the shaded stall.',m=>{
  m(0,12,'First echo'); m(-2,21,'Second echo'); m(2,33,'Third echo'); m(0,44,'Market threshold'); m(14,46,'Find the awning',1050);
});
route(23,'Under the root','Turn onto the branch, then stitch a glowing trail across the nursery.',m=>{
  m(0,11,'Branch'); m(-2,17,'Glow cap',500); m(2,22,'Second cap',500); m(-2,31,'Third cap',500); m(0,40,'Open the crossing',1300);
});
route(24,'Last warm hour','Collect linen, draw heat from three pools and send the load up the hill.',(m,c)=>{
  c(0,'Collect the linen'); m(0,42,'Bath steps'); [-10,0,10].forEach((x,i)=>m(x,44.5,'Pool '+(i+1),600)); m(0,40,'Pack the sheets',900);
});
route(25,'Night shift','Set lilies on both landings and deliver a dressing to the final cot.',(m,c,a)=>{
  a(); m(-8,44,'West lily',650); m(8,44,'East lily',650); m(0,41,'Cross the marsh'); c(3,'Dress the wound');
});
route(26,'The final frame','Close the two shutters and keep the fox in the lantern light.',(m,c,a)=>{
  a(); m(-7,46,'Close the left shutter',650); m(7,46,'Close the right shutter',650); m(0,48,'Frame the fox',1550,0,1.1);
});
route(27,'The absent star','Triangulate the missing star from three marks on the shore.',m=>{
  m(0,16,'Take the chart'); m(0,34,'Check north'); [-5,0,5].forEach((x,i)=>m(x,42.5,'Bearing '+(i+1),800)); m(0,37,'Mark the void',850);
});
route(28,'Upside-down post','Carry the tailor’s letter to the reflection and return by the opposite lane.',m=>{
  m(-2,13,'Left route'); m(-2,30,'Climb the shadow'); m(0,43,'Find the attic'); m(6,48,'Pass the letter',950);
  m(0,41,'Mirror seam'); m(2,30,'Right route'); m(2,13,'Postal seal');
});
route(29,'Ghost express','Check the refuge bays and take the conductor’s cup to the kitchen.',(m,c,a)=>{
  a(); m(13,46,'Right bay'); m(-13,46,'Left bay'); m(0,46,'Take the cup',650); m(0,40,'Clear the platform'); c(2,'Return the cup');
});
route(30,'Fifth puppeteer','Pull the five strings in a weave from the edge of the stage.',(m,c,a)=>{
  a(); [-5,5,-2.5,2.5,0].forEach((x,i)=>m(x,45,'String '+(i+1),400,0,1.1));
});
route(31,'The last home','Collect three travel permits and send the last family on its way.',(m,c,a)=>{
  a(); [-7,0,7].forEach((x,i)=>m(x,44.5,'Permit '+(i+1),650)); m(0,40,'Follow the herd'); m(0,15,'Open the road');
});
route(32,'Four seasons','Run the seasonal arches in order, then carry the first bloom back to spring.',m=>{
  ['Spring','Summer','Autumn','Winter'].forEach((label,i)=>m(0,15+11*i,label,i*200));
  m(0,37,'Autumn thaw'); m(0,26,'Summer rain'); m(0,15,'Spring again');
});

export const trialFor = n => courses.get(n);
export function medalFor(n,ms) {
  const course=trialFor(n);
  if(!course || !Number.isFinite(ms) || ms<=0 || ms>course.limit) return null;
  return ms<=course.par ? 'Gold' : ms<=course.par*1.5 ? 'Silver' : 'Bronze';
}

export function trialHeight(trial,now) {
  const course=trial && trialFor(trial.n);
  if(!course) return 0;
  const point=course.points[trial.index];
  const from=course.points[trial.index-1]?.h ?? 0;
  if(!point?.hold || trial.enteredAt==null || point.h===from) return from;
  const u=Math.max(0,Math.min(1,(now-trial.enteredAt)/point.hold));
  return from+(point.h-from)*u*u*(3-2*u);
}
