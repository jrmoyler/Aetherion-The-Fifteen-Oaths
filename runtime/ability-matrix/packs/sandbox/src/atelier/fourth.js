import {voidSpells} from './fourth/void.js';
import {bloodSpells} from './fourth/blood.js';
import {arcaneSpells} from './fourth/arcane.js';
import {illusionSpells} from './fourth/illusion.js';
import {engrave} from './fourth/surfaces.js';
import {Echoes} from './fourth/echoes.js';
import {Residue} from './fourth/residue.js';

export const spells = [...voidSpells, ...bloodSpells, ...arcaneSpells, ...illusionSpells].map((spell,i)=>({
  ...spell,
  build(group){
    const art=spell.build(group);
    const ink=engrave(group,spell.element,i%5);
    const residue=new Residue(group,spell,i%5);
    const echoes=new Echoes(group,spell,i%5);
    const cast={art,ink,residue,echoes,hit:null,contact:null};
    cast.contact=(key,x,z,r)=>{
      residue.deposit(x,z,r);echoes.deposit(x,z,r);
      cast.hit(key,x,z,r);
    };
    return cast;
  },
  update(cast,t,reach,strike){
    if(t===0){cast.residue.reset();cast.echoes.reset();}
    cast.ink.value=cast.echoes.clock.value=cast.residue.clock.value=t*spell.duration;
    if(cast.residue.clock.value-cast.residue.epoch>.52)cast.residue.mesh.visible=false;
    if(cast.echoes.clock.value-cast.echoes.last>.74)cast.echoes.mesh.visible=false;
    cast.hit=strike;
    spell.update(cast.art,t,reach,cast.contact);
  }
}));
