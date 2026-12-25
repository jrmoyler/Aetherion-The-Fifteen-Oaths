import maple from '../../../shared/maple-layout.json' with { type: 'json' };
import sun from '../../../shared/sun-layout.json' with { type: 'json' };

export function installEstateSolids(collision, site) {
  const floor = site.y, options = { tag: site.id };
  const solids = [];
  const box = (...args) => solids.push(collision.addBox(...args));
  const circle = (x,z,r,h) => solids.push(collision.addCircle(x,z,r,floor-.5,floor+h,options));
  box(site.x,site.z,2.96,30,0,floor-.1,floor+.064,{ ...options, walkable: true });
  for (const [name,dx,dz,s] of site.id === 'maple' ? maple : sun) {
    const x = site.x+dx, z = site.z+dz;
    if (name === 'Gate') {
      for (const side of [-1,1]) circle(x+side*2.68,z,.39,5.94);
      box(x,z,4.33,.4,0,floor+4.5,floor+6.74,options);
    } else if (name === 'Heliotrope') circle(x,z,4.61*s,17*s);
    else if (name === 'Canopy') circle(x,z,.32*s,3.3*s);
    else box(x,z,3.37*s,3.86*s,0,floor-.5,floor+(name.endsWith('1')?4.3:7.3)*s,options);
  }
  if (site.id === 'sun') {
    for (const z of [10,-12,-23]) {
      for (const dx of [-6.5,6.5]) circle(site.x+dx,site.z+z,.26,7.6);
      box(site.x,site.z+z,8.25,.85,0,floor+7.5,floor+8.98,options);
    }
  }
  return () => solids.splice(0).forEach(shape => collision.remove(shape));
}
