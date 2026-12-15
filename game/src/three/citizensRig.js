// The crowd shares a wardrobe of instanced solids. Only the current pose is
// submitted, so adding fingers of trim or a prop doesn't add another draw.
import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, DodecahedronGeometry,
  DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshBasicMaterial,
  MeshStandardMaterial, Object3D,
} from 'three';

const leather = 0x503326, ink = 0x231d26, brass = 0xe1ab59, linen = 0xf3dfb7;
const sides = [-1, 1];

export function makeCrowd(scene, capacity) {
  const group = new Group();
  group.name = 'Citizens of the Fifteen Oaths';
  scene.add(group);
  const cloth = new MeshStandardMaterial({ roughness: .91, flatShading: true });
  const shade = new MeshBasicMaterial({
    color: 0x161024, transparent: true, opacity: .2, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3,
  });
  function batch(name, geometry, pieces, material = cloth) {
    const mesh = new InstancedMesh(geometry, material, capacity * pieces);
    mesh.name = name;
    mesh.frustumCulled = false; // streamed by player distance
    mesh.receiveShadow = material === cloth;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.setColorAt(0, new Color());
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }
  const cut = batch('Tailored panels', new BoxGeometry(), 24);
  const round = batch('Faceted details', new DodecahedronGeometry(.5), 32);
  const taper = batch('Drapery', new CylinderGeometry(.33, .5, 1, 9), 26);
  const band = batch('Bindings', new CylinderGeometry(.5, .5, 1, 9), 18);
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
    const {x,y,z,yaw,scale,width,skin,hair,coat,lining,trim,job,phase,distance} = person;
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
      piece(taper,thigh,ink,0,-.21,0,.162,.44,.19,Math.PI);
      piece(taper,shin,leather,0,-.17,0,.142,.4,.16,Math.PI);
      piece(round,shin,leather,0,-.42,.039,.167,.16,.285,swing*.42-knee*.5);
      if (close) piece(band,shin,lining,0,-.068,0,.156,.05,.173);
    }
    const skirt = robe ? .64 : .32;
    const flare = robe ? .46+Math.abs(beat)*.24 : .46;
    piece(taper,root,coat,0,hip+.13-skirt/2,0,robe ? .58 : .52,skirt,flare);
    if (close) piece(band,root,trim,0,hip+.15-skirt,0,robe ? .58 : .52,.028,flare);
    joint(chest,root,0,hip+.08,0, .035 + idle*.014 + fear*.36 + bow*.074, beat*.12, .026*beat);
    piece(taper,chest,coat,0,.222,0,.45,.46,.32,Math.PI);
    piece(band,chest,leather,0,.023,0,.36,.08,.294);
    piece(cut,chest,brass,0,.026,.151,.09,.066,.018);
    piece(taper,chest,lining,0,.431,-.013,.57,.131,.377);
    piece(round,chest,trim,-.11,.414,.14,.075,.075,.042);
    piece(band,chest,skin,0,.506,0,.139,.135,.135);
    if (baker) {
      piece(cut,chest,linen,0,.189,.155,.234,.296,.026,.051);
      piece(cut,root,linen,0,hip-(robe ? .163 : .024),flare*.425,.279,robe ? .53 : .238,.029,robe ? -.15 : -.3);
      piece(band,chest,lining,0,.02,0,.415,.052,.351);
    } else if (robe) {
      piece(cut,chest,lining,0,.21,.157,.089,.38,.025,.049);
      if (close) {
        piece(cut,root,lining,0,hip-.185,flare*.41,.098,.585,.025,-flare*.26);
        for (const y of [.288,.203,.118]) piece(round,chest,brass,0,y,.174,.032,.032,.021);
      }
    } else if (close && bard) {
      for (const s of sides) piece(cut,chest,trim,s*.067,.33,.153,.026,.189,.028,0,0,-s*.72);
    }
    if (robe || job === 'courier') {
      // The hem trails the step, attached at the shoulder.
      piece(taper,chest,lining,0,.07,-.226,.565,.805,.155,.14 + beat*.055);
    }
    if (job === 'courier' || porter) {
      piece(cut,chest,leather,0,.226,.145,.055,.556,.03,0,0,-.68);
      piece(cut,chest,leather,-.18,-.031,.121,.195,.196,.124,0,-.34,.16);
      piece(round,chest,brass,-.2,-.01,.18,.036,.036,.028);
    }
    if (porter) {
      piece(cut,chest,0x9a5c35,0,.26,-.265,.435,.50,.26);
      piece(band,chest,trim,0,.545,-.265,.205,.57,.205,0,0,Math.PI/2);
      for (const s of sides) {
        piece(cut,chest,leather,s*.13,.26,-.401,.046,.5,.028);
        piece(band,chest,leather,s*.13,.545,-.265,.218,.05,.218,0,0,Math.PI/2);
      }
    }

    joint(head,chest,0,.639,.018,scholar ? .26 : idle*.04,person.look + idle*.108,.025*idle);
    piece(round,head,skin,0,0,0,.259,.323,.278);
    piece(round,head,hair,0,.077,-.042,.288,.236,.275);
    piece(round,head,hair,0,-.016,-.082,.255,.27,.16);
    if (close) {
      piece(round,head,skin,0,-.017,.132,.045,.068,.061);
      piece(cut,head,0x7a3c36,0,-.067,.116,.048,.009,.01);
      for (const s of sides) {
        piece(round,head,skin,s*.121,-.008,-.01,.051,.081,.045);
        piece(round,head,ink,s*.05,.008,.124,.028,.024,.017);
        piece(cut,head,hair,s*.05,.037,.124,.054,.011,.012,0,0,s*(.077*idle-.033));
        piece(round,head,hair,s*.111,.041,.033,.05,.131,.113);
      }
    }
    if (person.beard) piece(taper,head,hair,0,-.134,.066,.189,.124,.157,Math.PI);
    else {
      piece(round,head,hair,0,.023,-.154,.158,.154,.144);
      if (baker || scholar) {
        for (const s of sides) {
          piece(round,head,hair,s*.127,-.077,-.039,.074,.244,.132);
          if (close) piece(round,head,brass,s*.141,-.064,.016,.034,.052,.035);
        }
      }
    }
    if (pilgrim) {
      piece(round,head,lining,0,.053,-.061,.36,.385,.315);
      piece(taper,head,lining,0,-.123,-.088,.4,.23,.22);
    } else if (baker || porter) {
      const straw = baker ? linen : 0xdba65a;
      piece(band,head,straw,0,.106,0,.482,.025,.46,0,0,-.078);
      piece(taper,head,straw,0,.17,0,.324,.127,.313);
      piece(band,head,lining,0,.13,0,.311,.033,.301);
    } else {
      piece(round,head,lining,-.043,.143,-.016,.383,.174,.327,0,0,.215);
      piece(band,head,trim,0,.105,0,.294,.035,.297);
      if (bard || job === 'courier') {
        piece(round,head,linen,.175,.245,-.03,.068,.32,.037,-.49,0,-.43);
        piece(round,head,brass,.127,.125,.052,.062,.068,.053);
      }
    }

    for (const s of sides) {
      const greeting = (s === 1 && !scholar && !bard && !baker) ? wave : 0;
      const play = bard && s === -1;
      const hold = bard || baker || scholar;
      const gesture = hold ? .267 : .06 + beat*s*.38 + greeting*.95 + fear*1.05;
      joint(arm,chest,s*.215,.401,0, -gesture,0,s*(.111+greeting*.58));
      piece(round,arm,coat,0,-.058,0,.19,.213,.205);
      piece(taper,arm,coat,0,-.146,0,.161,.32,.178,Math.PI);
      const bend = hold ? (scholar ? 1.47 : baker ? 1.24 : play ? 1.32 + idle*.17 : 1.85) :
        .24 + greeting*1.67 + fear*.95 + (walk ? 0 : .14*(1+idle));
      // Grip the prop's two edges in the chest frame. Swing inward about
      // local Z before the elbow bends. The lute player's fingers sweep the strings.
      const grip = baker ? .16 : scholar ? .294 : play ? .466 : .136;
      joint(forearm,arm,0,-.272,0,-bend,0,hold ? -s*grip : greeting*Math.sin(11*t)*.41);
      piece(taper,forearm,lining,0,-.116,0,.124,.257,.145);
      if (close) piece(band,forearm,trim,0,-.222,0,.134,.04,.154);
      piece(round,forearm,skin,0,-.303,0,.121,.161,.114);
      if (close && hold) piece(round,forearm,skin,-s*.05,-.298,.02,.049,.087,.06);
    }
    if (baker) {
      piece(taper,chest,0xad6937,0,.098,.335,.438,.24,.31,Math.PI);
      piece(band,chest,0xe0ae72,0,.204,.335,.45,.036,.322);
      for (const s of sides) piece(round,chest,0xe5a64e,s*.081,.252,.335,.154,.281,.139,.19,0,s*-.31);
    } else if (scholar) {
      for (const s of sides) {
        joint(prop,chest,s*.1,.213,.343,-.58,0,.25*s);
        piece(cut,prop,leather,0,0,0,.21,.043,.256);
        piece(cut,prop,linen,0,.024,0,.195,.023,.24);
        if (close) piece(cut,prop,trim,.041*s,.041,.025,.023,.014,.263);
      }
    } else if (bard) {
      joint(prop,chest,-.075,.135,.292,0,0,-1.05);
      piece(round,prop,0xe8ba77,0,0,0,.327,.449,.178);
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
    cloth.dispose();
    shade.dispose();
  }
  return { begin, draw, end, dispose };
}
