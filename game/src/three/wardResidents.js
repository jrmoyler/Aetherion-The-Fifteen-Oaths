import { wards } from '../../../shared/ward-plan.js';
import { DISTRICTS } from '../../../shared/districts.js';
import { roadYaw } from '../../../shared/road-approaches.js';

export function visitWards(ctx,player,radius,emit,trades) {
  // Hosts stay beside the aisle. A decision draws a worker, and on the
  // return visit a travelling company joins the existing crowd budget.
  for (const site of DISTRICTS) {
    if (Math.hypot(player.x-site.x,player.z-site.z) > radius+68) continue;
    const visit = ctx.net?.you?.districts?.visits?.[site.n];
    const yaw = roadYaw(site), c = Math.cos(yaw), s = Math.sin(yaw);
    const ward=wards[site.n-1];
    for(const {i} of ward.rooms){
      const dir=i%2?1:-1;
      const [u,d]=ward.halls[i];
      const {x,z}=ward.world(u+dir*2.54,d);
      const realm=site.ids[i%site.ids.length];
      emit(340000+site.n*10+i,'oath-'+String(realm).padStart(2,'0'),
        ['scribe','porter','baker','pilgrim'][(site.n+i-1)%4],x,z,ward.yaw-dir*Math.PI/2,0,null);
      const visitor=ward.world(dir*2.33,d);
      emit(350000+site.n*10+i,'oath-'+String(realm).padStart(2,'0'),
        trades[(site.n+i)%trades.length],visitor.x,visitor.z,ward.yaw,3.8,null);
    }
    const roles = [trades[site.n % trades.length]];
    if (visit?.choice) roles.push(visit.choice === 'share' ? 'courier' : 'baker');
    if (visit?.returned) roles.push('minstrel', 'pilgrim');
    roles.forEach((role,i) => {
      const side = i%2 ? -1 : 1, forward = i<2 ? 2.5 : 7;
      const oath = site.ids[i%site.ids.length];
      emit(300000+site.n*10+i, 'oath-'+String(oath).padStart(2,'0'),role,
        site.x+c*side+s*forward,site.z-s*side+c*forward,
        yaw-side*1.12,0,null);
    });
  }
}
