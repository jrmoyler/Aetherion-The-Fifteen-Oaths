// The crowd shares a wardrobe of instanced solids. Only the current pose is
// submitted, so adding fingers of trim or a prop doesn't add another draw.
import {
  BoxGeometry, CircleGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedMesh, Matrix4,
  MeshBasicMaterial, Object3D,
} from 'three';
import { ball, crowdMaterial, hairCap, hand, head as headForm, hoop, limb, shoe, skirt, torso } from './citizenForms.js';

const leather = 0x46301f, ink = 0x26222a, brass = 0xb98a45, linen = 0xcdbf9f, white = 0xded6ca;
const sides = [-1, 1];
const plain = (g) => g.setAttribute('color', new Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
// Vegetable dyes on wool: an Oath's signal colours are for banners, and cloth people work in is a good deal quieter.
const grey = new Color();
export function worn(hex, target = new Color()) {
  target.set(hex); const l = target.r * .3 + target.g * .59 + target.b * .11;
  return target.lerp(grey.setRGB(l * 1.04, l, l * .93), .36).multiplyScalar(l > .35 ? .62 : .78);
}

export function makeCrowd(scene, capacity) {
  const group = new Group();
  group.name = 'Citizens of the Fifteen Oaths';
  scene.add(group);
  const cloth = crowdMaterial('cloth'), flesh = crowdMaterial('skin'), hide = crowdMaterial('hide'), metal = crowdMaterial('metal'), fibre = crowdMaterial('hair');
  const shade = new MeshBasicMaterial({
    color: 0x161024, transparent: true, opacity: .2, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  });
  function batch(name, geometry, pieces, material = cloth) {
    const mesh = new InstancedMesh(geometry, material, capacity * pieces);
    mesh.name = name;
    mesh.frustumCulled = false; // streamed by player distance
    mesh.receiveShadow = material !== shade; mesh.castShadow = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }
  const cut = batch('Tailored panels', plain(new BoxGeometry()), 26);
  const round = batch('Rounded cloth', ball(), 14);
  const taper = batch('Sleeves and legs', limb(), 14);
  const body = batch('Coats', torso(), 2), pleat = batch('Skirts', skirt(), 4);
  const band = batch('Bindings', hoop(), 22);
  const boot = batch('Boots', shoe(), 2, hide);
  const stud = batch('Brass', ball(8, 6), 14, metal);
  const face = { m: batch('Heads', headForm('m'), 1, flesh), f: batch('Heads, women', headForm('f'), 1, flesh) }, fist = batch('Hands', hand(), 2, flesh), bare = batch('Skin', ball(), 8, flesh), eye = batch('Eyes', ball(8, 6), 6, flesh);
  const locks = { m: batch('Hair', hairCap('m'), 1, fibre), f: batch('Hair, long', hairCap('f', .16), 1, fibre) }, tuft = batch('Hair, gathered', ball(), 8, fibre);
  const shadeDisc = batch('Foot shadows', new CircleGeometry(.5, 12).rotateX(-Math.PI/2), 2, shade);

  const colors = new Map(), pose = new Object3D();
  const [root, chest, head, thigh, shin, arm, forearm, prop, item] =
    Array.from({length: 9}, () => new Matrix4());
  function joint(out, parent, x, y, z, rx=0, ry=0, rz=0, sx=1, sy=1, sz=1) {
    pose.position.set(x,y,z);
    pose.rotation.set(rx,ry,rz);
    pose.scale.set(sx,sy,sz);
    pose.updateMatrix();
    if (parent) out.multiplyMatrices(parent,pose.matrix);
    else out.copy(pose.matrix);
  }
  function piece(mesh, parent, color, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    joint(item,parent,x,y,z,rx,ry,rz,w,h,d);
    if (!colors.has(color)) colors.set(color, new Color(color));
    mesh.setColorAt(mesh.count,colors.get(color));
    mesh.setMatrixAt(mesh.count++,item);
  }

  function draw(person, time, reduced) {
    const {x,y,z,yaw,scale,width,skin,hair,job,phase,distance} = person;
    const {coat,lining,trim} = person.worn ??= {coat:worn(person.coat).getHex(),lining:worn(person.lining).getHex(),trim:worn(person.trim).getHex()};
    const sex = person.beard || person.seed % 2 ? 'm' : 'f';
    const close = distance < 19;
    const porter = job === 'porter', baker = job === 'baker', bard = job === 'minstrel';
    const scholar = job === 'scribe', pilgrim = job === 'pilgrim';
    const robe = scholar || pilgrim || (baker && !person.beard);
    const t = time + phase;
    const walk = person.stride;
    const beat = Math.sin(person.steps) * walk;
    const idle = reduced ? 0 : Math.sin(t * 2.3);
    const fear = reduced ? 0 : person.fear;
    const bow = reduced ? 0 : Math.max(0, person.greeting - .6);
    const wave = reduced ? 0 : Math.sin(Math.PI * Math.min(1,person.greeting / 2));
    const lift = .062 * beat * beat;
    joint(root,null,x,y,z,0,yaw,0,scale*width,scale,scale*width);
    piece(shadeDisc,root,0xffffff,0,.024,0,1.08,1,.75);
    if (close) piece(shadeDisc,root,0xffffff,0,.026,0,.69,1,.47);

    const hip = .88 - lift - fear*.11;
    for (const s of sides) {
      const swing = beat*s;
      const knee = .11 + Math.max(0,s * Math.cos(person.steps)) * walk*.53 + .8*fear;
      joint(thigh,root,s*.101,hip,0,-swing*.42 - knee*.5,0,.034*s);
      joint(shin,thigh,0,-.39,0,knee);
      piece(taper,thigh,ink,0,-.19,0,.2,.5,.21);
      piece(taper,shin,leather,0,-.17,0,.158,.44,.17);
      piece(boot,shin,leather,0,-.415,.045,.125,.13,.29,swing*.42-knee*.5);
      if (close) piece(band,shin,0x2e2018,0,-.05,0,.166,.035,.18);
    }
    const skirt = robe ? .64 : .32;
    const flare = robe ? .46+Math.abs(beat)*.24 : .46;
    piece(pleat,root,coat,0,hip+.13-skirt/2,0,robe ? .6 : .52,skirt,flare);
    if (close) piece(pleat,root,trim,0,hip+.142-skirt,0,robe ? .604 : .524,.035,flare+.004);
    joint(chest,root,0,hip+.08,0, .035 + idle*.014 + fear*.36 + bow*.074, beat*.12, .026*beat);
    piece(body,chest,coat,0,.245,0,.44,.54,.3);
    piece(band,chest,leather,0,.015,0,.345,.055,.25);
    piece(stud,chest,brass,0,.016,.122,.058,.05,.016);
    piece(body,chest,lining,0,.42,-.006,.46,.25,.33);           // short mantle over the shoulders
    piece(stud,chest,brass,-.075,.43,.115,.036,.036,.022);
    piece(band,chest,lining,0,.51,-.004,.165,.05,.16,.12);
    piece(taper,chest,skin,0,.53,0,.142,.2,.142,Math.PI);
    if (baker) {
      piece(cut,chest,linen,0,.189,.155,.234,.296,.026,.051);
      piece(cut,root,linen,0,hip-(robe ? .163 : .024),flare*.44,.25,robe ? .53 : .238,.016,robe ? -.15 : -.3);
    } else if (robe) {
      piece(cut,chest,lining,0,.21,.157,.089,.38,.025,.049);
      if (close) {
        piece(cut,root,lining,0,hip-.185,flare*.41,.098,.585,.025,-flare*.26);
        for (const y of [.288,.203,.118]) piece(stud,chest,brass,0,y,.166,.02,.02,.014);
      }
    } else if (close && bard) {
      for (const s of sides) piece(cut,chest,trim,s*.067,.33,.153,.026,.189,.028,0,0,-s*.72);
    }
    if (robe || job === 'courier') {
      // The hem trails the step, attached at the shoulder.
      piece(pleat,chest,lining,0,.03,-.15,.6,.86,.2,.1 + beat*.055);
    }
    if (job === 'courier' || porter) {
      piece(cut,chest,leather,0,.226,.15,.04,.5,.014,0,0,-.68);
      piece(cut,chest,leather,-.19,-.06,.11,.17,.15,.075,0,-.5,.08);
      piece(cut,chest,0x33231a,-.192,-.02,.118,.175,.075,.08,0,-.5,.08);
      piece(stud,chest,brass,-.21,-.05,.156,.02,.02,.014);
    }
    if (porter) {
      piece(round,chest,0x5e4530,0,.24,-.245,.42,.56,.29);
      piece(band,chest,trim,0,.545,-.265,.205,.57,.205,0,0,Math.PI/2);
      for (const s of sides) {
        piece(cut,chest,leather,s*.1,.24,-.375,.03,.4,.02);
        piece(band,chest,leather,s*.13,.545,-.265,.212,.03,.212,0,0,Math.PI/2);
      }
    }

    joint(head,chest,0,.639,.018,scholar ? .26 : idle*.04,person.look + idle*.108,.025*idle);
    piece(face[sex],head,skin,0,.01,0,.27,.3,.262);
    piece(locks[sex],head,hair,0,.012,0,.27,.302,.262);
    for (const s of sides) piece(bare,head,skin,s*.091,0,-.008,.022,.062,.036,0,s*.4,0);
    if (close) for (const s of sides) {
      piece(eye,head,white,s*.041,.0085,.0815,.032,.0165,.016,0,s*.25,0);
      piece(eye,head,0x2a1c14,s*.0402,.0085,.0878,.0135,.0145,.0075,0,s*.2,0);
      piece(tuft,head,hair,s*.043,.0305,.0935,.042,.0065,.009,0,s*.42,-s*.1);
    }
    if (person.beard) {
      piece(tuft,head,hair,0,-.115,.052,.142,.1,.125,.25);
      piece(tuft,head,hair,0,-.066,.098,.062,.013,.02);
      for (const s of sides) piece(tuft,head,hair,s*.072,-.072,.028,.04,.13,.1);
    } else if (sex === 'f' && !pilgrim) piece(tuft,head,hair,0,.03,-.142,.125,.12,.1);
    if (pilgrim) {
      piece(round,head,lining,0,.03,-.052,.262,.34,.262);
      piece(pleat,head,lining,0,-.13,-.05,.36,.2,.27);
    } else if (baker || porter) {
      const straw = baker ? linen : 0xa98649;
      piece(band,head,straw,0,.092,0,.44,.014,.43,0,0,-.06);
      piece(round,head,straw,0,.112,0,.226,.17,.222);
      piece(band,head,lining,0,.112,0,.238,.03,.234);
    } else {
      piece(round,head,lining,-.022,.13,-.02,.285,.115,.27,-.1,0,.14);
      piece(band,head,trim,0,.096,-.004,.226,.026,.222,-.1);
      if (bard || job === 'courier') {
        piece(round,head,linen,.125,.2,-.06,.03,.22,.012,-.6,0,-.4);
        piece(stud,head,brass,.103,.11,.04,.026,.026,.02);
      }
    }

    for (const s of sides) {
      const greeting = (s === 1 && !scholar && !bard && !baker) ? wave : 0;
      const play = bard && s === -1;
      const hold = bard || baker || scholar;
      const gesture = hold ? .267 : .06 + beat*s*.38 + greeting*.95 + fear*1.05;
      joint(arm,chest,s*.215,.401,0, -gesture,0,s*(.111+greeting*.58));
      piece(taper,arm,coat,0,-.118,0,.165,.38,.175);
      const bend = hold ? (scholar ? 1.47 : baker ? 1.24 : play ? 1.32 + idle*.17 : 1.85) :
        .24 + greeting*1.67 + fear*.95 + (walk ? 0 : .14*(1+idle));
      // Grip the prop's two edges in the chest frame. Swing inward about
      // local Z before the elbow bends. The lute player's fingers sweep the strings.
      const grip = baker ? .16 : scholar ? .294 : play ? .466 : .136;
      joint(forearm,arm,0,-.272,0,-bend,0,hold ? -s*grip : greeting*Math.sin(11*t)*.41);
      piece(taper,forearm,coat,0,-.105,0,.13,.3,.14);
      if (close) piece(band,forearm,trim,0,-.232,0,.1,.028,.108);
      piece(fist,forearm,skin,0,-.312,.004,.092,.165,.1);
    }
    if (baker) {
      piece(taper,chest,0x7a4c2a,0,.098,.335,.438,.24,.31,Math.PI);
      piece(band,chest,0x8d6236,0,.204,.335,.45,.036,.322);
      for (const s of sides) piece(round,chest,0xa8703a,s*.081,.252,.335,.154,.281,.139,.19,0,s*-.31);
    } else if (scholar) {
      for (const s of sides) {
        joint(prop,chest,s*.1,.213,.343,-.58,0,.25*s);
        piece(cut,prop,leather,0,0,0,.21,.03,.256);
        piece(cut,prop,linen,0,.024,0,.195,.023,.24);
        if (close) piece(cut,prop,trim,.041*s,.041,.025,.023,.014,.263);
      }
    } else if (bard) {
      joint(prop,chest,-.075,.135,.292,0,0,-1.05);
      piece(round,prop,0x9a6b3a,0,0,0,.327,.449,.178);
      piece(round,prop,ink,0,.066,.08,.098,.098,.034);
      piece(cut,prop,leather,0,.334,0,.065,.401,.063);
      piece(cut,prop,brass,0,.52,0,.103,.097,.074);
      if (close) for (const s of sides) piece(cut,prop,linen,.012*s,.185,.093,.005,.623,.006);
    }
  }
  function begin() {
    for (const mesh of group.children) mesh.count = 0;
  }
  function end() {
    for (const mesh of group.children) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  function dispose() {
    group.removeFromParent();
    for (const mesh of group.children) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const m of [cloth, flesh, hide, metal, fibre]) m.dispose();
    shade.dispose();
  }
  return { begin, draw, end, dispose };
}
