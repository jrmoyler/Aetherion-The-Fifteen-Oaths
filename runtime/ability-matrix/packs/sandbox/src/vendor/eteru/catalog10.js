/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/packs/psyche/score.js
function psycheScore(script, tools) {
	const { C, G, H, L, R, A, B, both, many, plus, ring, face, mix, path, arc, line, circle, spiral, zap, puff, solid, rock, dust, hit, fissure, burst, roar, eddy, slide, sin, cos, PI, tau, random } = tools;
	function brush(t, dt, w, fn) {
		path(t, dt, w, fn, 4, 32, 63);
		both((s) => path(t + 1, dt, w * .19, (u) => plus(fn(u), w * s * .52, w * s * (.42 + .45 * sin(u * 6)), .03), 0, 29, 53));
	}
	function aura(t, o, radius, radial = 0) {
		many(3, (a, j) => brush(t + j * 4, 19, .17, (u) => {
			const angle = tau * u + a, r = radius * (.79 + .1 * j + .061 * sin(7 * angle + a) + .024 * cos(26 * angle));
			return plus(o, r * cos(angle), r * sin(angle) * cos(radial), r * sin(angle) * sin(radial));
		}));
	}
	const raise = (start, origin, tip, width = .41, life = 52) => rock(start, origin, tip.map((value, i) => value - origin[i]), width, life);
	const field = {
		A: (t) => {
			aura(t, C, 1.87);
			many(12, (a) => arc(t + 4, ring(G, a, .94), ring(H, a, .53), .53 * cos(a), 0, .41 * sin(a), .106, 21, 4));
		},
		B: (t) => many(14, (a, j) => {
			const p = ring(G, a, 1.72 + .43 * random());
			rock(t + .48 * j, p, [
				.41 * cos(a),
				.86 + 1.79 * random(),
				.43 * sin(a)
			], .24 + .27 * random());
			dust(t + j * .51, p, [
				0,
				.4,
				0
			], .49, 4);
		}),
		C: (t) => both((s) => many(5, (a, j) => arc(t + j, [
			3.79 * s,
			1.07 + j * .58,
			0
		], [
			.19 * s,
			1.67 + j * .3,
			0
		], -.21 * s, .31, .52, .13, 19))),
		D: (t) => {
			many(6, (a) => path(t, 25, .15, (u) => face(C, a + u * 5.36, (1 - u) * 2.59, sin(a) * u)));
			puff(t + 14, C, [
				0,
				0,
				0
			], 1.28, 4, 31);
		},
		E: (t) => {
			both((s) => brush(t, 18, .21, (u) => plus(mix(L, R, u), 0, s * 1.36 * sin(PI * u), .6 * sin(PI * u))));
			aura(t + 5, plus(C, 0, 0, .63), 1.01);
		},
		F: (t) => many(9, (a, j) => brush(t + j, 20, .14, (u) => plus(H, .67 * (j - 4) + .22 * cos(6 * u + a), -4.47 * u, sin(a + u)))),
		G: (t) => {
			many(10, (a) => arc(t, face(C, a, 2.52), C, .4 * cos(a), -.25, .71, .18, 14, 4));
			hit(t + 15, C, .81);
		},
		H: (t) => {
			brush(t, 19, .53, (u) => plus(mix(L, R, u), 0, .28 * sin(u * 11), 0));
			hit(t + 19, R, .73, [
				3,
				0,
				0
			]);
		},
		I: (t) => many(3, (a, j) => {
			puff(t + 5 * j, C, [
				0,
				0,
				0
			], 1.47 + j * .78, 4, 29);
			circle(t + 4 * j, C, .62 + .71 * j, PI / 2, 13, .117);
		}),
		J: (t) => {
			roar(t, G, H, 1.02);
			many(6, (a) => raise(t + 2, ring(G, a, 1.26), ring(H, a, .87, -.71), .24, 29));
		},
		K: (t) => many(4, (a) => brush(t, 27, .119, (u) => ring(mix(G, H, u), a + u * 7.58, .63 + 1.79 * u))),
		L: (t) => brush(t, 28, .26, (u) => plus(C, 2.8 * sin(tau * u), 1.4 * sin(2 * tau * u), .98 * cos(tau * u))),
		M: (t) => many(15, (a, j) => rock(t + Math.floor(j / 5) * 3, plus(G, .98 * (j % 5 - 2), 0), [
			0,
			.62 + Math.floor(j / 5) * 1.21,
			.13 * sin(a)
		], .48, 47)),
		N: (t) => both((s) => path(t, 22, .169, (u) => plus(mix(L, R, u), 0, s * (.42 + .32 * cos(u * 21)) * sin(45 * u), s * .32), 3, 24, 90)),
		O: (t) => {
			many(13, (a, j) => raise(t + j * .63, ring(G, a, .82), ring(C, a, 2.12, .7 * sin(a)), .3));
			circle(t + 5, C, 2.13, .37, 23, .115);
		},
		P: (t) => {
			aura(t, L, .9);
			roar(t + 4, L, [
				1.34,
				2.24,
				0
			], 1.27);
		},
		Q: (t) => {
			fissure(t, A, B, 1.79);
			both((s) => fissure(t + 7, G, [
				1.61 * s,
				.09,
				-2.62 * s
			], 1.2));
		},
		R: (t) => {
			many(13, (a) => arc(t, C, face(C, a, 3.54), .43 * sin(a), -.26 * cos(a), 1.24, .177, 19));
			hit(t, C, 1.19);
		},
		S: (t) => {
			many(7, (a) => arc(t, ring(G, a, 1.96), H, .9 * cos(a), .26, .9 * sin(a), .149, 24));
			hit(t + 23, H, .78);
		},
		T: (t) => many(6, (a, j) => circle(t + j * 2, plus(C, 0, 0, -2.96 + 1.09 * j), 1.24 + .11 * j, PI / 2, 15, .158)),
		U: (t) => {
			many(7, (a) => zap(t + random() * 5, face(C, a, 2.57), C, 1.8));
			hit(t + 12, C, .83);
		},
		V: (t) => both((s) => brush(t, 23, .41, (u) => plus(mix(G, H, u), s * 2.35 * sin(PI * u), 0, .53 * cos(tau * u)))),
		W: (t) => brush(t, 24, .33, (u) => face(H, PI + .21 + (PI - .42) * u, 3.67, .43 * sin(PI * u))),
		X: (t) => both((s) => brush(t + 2 * s, 17, .29, (u) => plus(mix(G, H, u), s * 5.41 * (.5 - u), 0, .63 * sin(PI * u)))),
		Y: (t) => many(7, (a, j) => arc(t + j, ring(H, a, .94, .87), ring(G, a, 1.76), -.7 * cos(a), 0, .6 * sin(a), .19, 16, 4)),
		Z: (t) => {
			arc(t, R, C, 0, -.74, .47, .21, 11);
			aura(t + 7, C, .86);
			arc(t + 11, C, R, 0, .89, .54, .27, 13);
		},
		a: (t) => many(9, (a) => path(t, 23, .12, (u) => ring(G, a, 2.47 * cos(PI * u / 2), 3.7 * sin(PI * u / 2)))),
		b: (t) => both((s) => many(5, (a, j) => rock(t + 1.6 * j, [
			2.28 * s,
			.09,
			0
		], [
			s * .21 * sin(a),
			.48 + j * .86,
			.32 * cos(a)
		], .44, 49))),
		c: (t) => {
			dust(t, C, [
				0,
				.19,
				0
			], 1.66, 35);
			many(9, (a, j) => dust(t + .68 * j, ring(G, a, 1.8), [
				0,
				1.81,
				0
			], .59, 6));
		},
		d: (t) => {
			both((s) => spiral(t, C, G, 2.97, .18, 1.74, 24, .29, 4, s * PI / 2));
			dust(t + 19, G, [
				0,
				.31,
				0
			], 1.34, 24);
		},
		e: (t) => {
			zap(t, L, H, 1.37);
			zap(t + 7, H, R, 1.27);
			zap(t + 14, R, G, 1.47);
		},
		f: (t) => many(5, (a, j) => brush(t + 2 * j, 17, .19, (u) => plus(mix(L, R, u), -.48 * cos(a), .66 * (j - 2) + .55 * sin(6 * u + a), .56 * sin(a)))),
		g: (t) => burst(t, G, 1.35),
		h: (t) => many(18, (a, j) => raise(t + j * .55, G, face(C, a, 1.78 + .38 * random(), random() - .5), .13 + .28 * random())),
		i: (t) => {
			slide(t, A, B);
			many(6, (a, j) => hit(t + 3 * j, mix(A, B, j / 5), .69));
		},
		j: (t) => both((s) => brush(t, 26, .29, (u) => ring(mix(A, R, u), u * 9.46 + s * PI / 2, 1.19, u * 1.56))),
		k: (t) => both((s) => path(t, 23, .234, (u) => ring(mix(G, H, u), u * 9.36 * s, 1.63 * Math.abs(2 * u - 1) + .28))),
		l: (t) => many(10, (a) => brush(t, 19, .19, (u) => face(C, a + u * 1.23, .31 + u * 1.98, .52 * sin(u * PI)))),
		m: (t) => {
			many(5, (a, j) => {
				const p = plus(A, .27 * j, 0, j * .43 - .86);
				raise(t + j, p, plus(L, 0, cos(a), sin(a)), .31, 26);
				arc(t + j + 6, plus(L, 0, cos(a), sin(a)), B, 0, 1.64, .72 * sin(a), .12, 18);
			});
			hit(t + 25, B, 1.12);
		},
		n: (t) => brush(t, 27, .16, (u) => plus(mix(L, R, u), 0, 1.18 * cos(u * 7 * PI), sin(u * 7 * PI))),
		o: (t) => {
			aura(t, plus(H, 0, -.51), 1.42, 1.26);
			puff(t + 6, H, [
				0,
				0,
				0
			], 1.64, 2, 31);
		},
		p: (t) => {
			hit(t, C, 1.57);
			aura(t, C, 2.11);
		},
		q: (t) => {
			raise(t, G, C, 1.02, 44);
			many(3, (a) => circle(t, C, 1.42, a, 17, .123));
		},
		r: (t) => many(6, (a, j) => arc(t + 2 * j, ring(C, a, 2.8), G, .26, -1.62, .74, .19, 20, 4)),
		s: (t) => {
			puff(t, C, [
				0,
				0,
				0
			], 1.82, 2, 18);
			puff(t + 8, C, [
				0,
				0,
				0
			], 1.19, 4, 22);
			brush(t, 21, .14, (u) => plus(mix(L, R, u), 0, 1.85 * sin(u * 22) * Math.exp(-65 * (u - .5) ** 2), 0));
		},
		t: (t) => both((s) => brush(t, 26, .175, (u) => plus(mix(G, H, u), 1.52 * sin(PI * 3 * u + s * .5), 0, s * cos(u * 8)))),
		u: (t) => {
			zap(t, H, G, 2.36);
			both((s) => brush(t + 6, 18, .16, (u) => plus(mix(G, H, u), s * .57 * sin(u * PI) + .17 * cos(26 * u), 0)));
		},
		v: (t) => many(16, (a, j) => solid(t + .75 * j, ring(H, a, 2.11), [
			-1.42,
			random() - 2,
			.21
		], .21 + .19 * random(), 0, 44)),
		w: (t) => {
			roar(t, H, G, 1.26);
			aura(t + 14, G, 2.43, PI / 2);
		},
		x: (t) => both((s) => {
			arc(t, [
				s * 3.1,
				.07,
				0
			], C, -.81 * s, .29, .12, .17);
			zap(t + 7, C, [
				s * 2.96,
				4.52,
				0
			], 1.47);
		}),
		y: (t) => many(14, (a) => arc(t + random() * 6, C, ring(H, a, 2.55), -.38, 1.11, .42, .086, 23)),
		z: (t) => {
			many(9, (a) => zap(t + random() * 5, ring(G, a, 1.87), C, 1.12));
			puff(t + 9, C, [
				0,
				0,
				0
			], 1.76, 2, 21);
		}
	};
	for (const cue of script.split(" ")) field[cue[0]](Number(cue.slice(1)));
}
//#endregion
//#region src/packs/psyche/catalog.js
function psycheCatalog() {
	const pigments = {
		p: ["Arcane", "321045 fd42be 64ffff"],
		b: ["Lightning", "251649 43cdff fffc85"],
		g: ["Nature", "0f3828 6deb63 ffea69"],
		m: ["Metal", "101c46 c160ef adffed"],
		s: ["Shadow", "110730 8b57ff ff6488"],
		k: ["Cosmos", "231758 777bff 4afae2"],
		e: ["Earth", "49223c ff725a ffd882"],
		w: ["Air", "131450 21efb4 fdd0ff"],
		l: ["Light", "60273d ffe454 ffe6da"],
		r: ["Fire", "4a124c ff354e ffeb5f"]
	};
	const phrases = {
		A: "Aura flash",
		B: "Pavement lift",
		C: "Side pressure",
		D: "Gravity point",
		E: "Eye opening",
		F: "Paint cascade",
		G: "Compression",
		H: "Translation",
		I: "Impulse ripple",
		J: "Upthrow",
		K: "Vortex",
		L: "Thought loop",
		M: "Block wall",
		N: "Tremor",
		O: "Orbit",
		P: "Palm pulse",
		Q: "Fault",
		R: "Repulsion",
		S: "Ascent",
		T: "Tunnel",
		U: "Discharge",
		V: "Divide",
		W: "Pendulum",
		X: "Crossing",
		Y: "Descent",
		Z: "Reflection",
		a: "Dome",
		b: "Towers",
		c: "Cloud",
		d: "Black well",
		e: "Spark leap",
		f: "Brush strokes",
		g: "Fracture",
		h: "Levitation",
		i: "Quake",
		j: "Wind surge",
		k: "Torsion",
		l: "Aperture",
		m: "Launch",
		n: "Spring",
		o: "Halo",
		p: "Explosion",
		q: "Cube",
		r: "Ebb",
		s: "Heartbeat",
		t: "Distortion",
		u: "Rip",
		v: "Avalanche",
		w: "Immersion",
		x: "Strain",
		y: "Dispersion",
		z: "Charge"
	};
	return `p32|Emotional Threshold|s3 A11 B19 l31 U42 p54
s39|Mind’s Eye|o4 E10 l23 D32 G43 p58
k33|Zero Gravity|Q4 B10 h21 O33 R51
w34|Breath of Silence|c4 a12 A23 j33 r49
r29|Anger Spark|e3 N12 s20 U32 J42 p58
b28|Echo of Fear|N5 W10 E21 X32 I48
p36|Spiral of Emotions|A4 K11 L21 n36 l48 y58
s37|Sudden Numbness|s4 G9 q19 h28 d39 w54
l30|Clarity of Thought|f4 o11 A20 S34 R51
g33|Relief|B4 c11 s18 a27 F39 y56
e32|Flying Street|Q4 M11 H20 m36 g53
k36|City in Orbit|i3 b11 O21 K30 J46 v59
m34|Defensive Formation|M3 a13 x21 C33 Z49
e29|Cobblestone Strike|B4 P15 m23 G35 g49
k36|Sun of Debris|Q5 h10 O17 D32 o41 p54
m33|Freight Lift|q4 J12 S20 Y38 i54
e35|Fallen Viaduct|b4 M12 Q23 V36 v51
w30|Shard Dance|h4 W11 t19 k32 m48
e37|Basement Level|g4 d12 B22 w33 i45 c56
p32|Kinetic Cushion|J3 B11 a17 Y28 I43 R55
s37|Spatial Hunger|u4 d13 O23 G33 D46 p61
k40|Red Gravity|o4 h11 S19 D30 w45 g59
p35|Great Attraction|C4 x11 L19 G33 J43 y61
s36|Singularity Valley|b5 Q9 d21 C35 p49
k34|Stellar Tide|f4 O10 K23 t34 r51
w31|Pole Shift|N3 U10 Z21 Y34 S46
m30|Center of Mass|q3 B12 C21 h29 H46
s38|Maze of Weight|M4 T12 L23 d32 R48 u58
k35|Retrograde Orbit|o3 O11 X20 k33 w45 I57
l34|Constellation|h4 e10 z17 o30 S42 y59
b29|Repelling Palm|s3 P10 H19 Z33 R50
p26|Phantom Elbow|x4 t10 X21 J30 G49
r31|Straight Punch|A4 n10 P22 m31 p45
e32|Giant Heel|J5 o11 Y21 w30 i45 g56
w28|Leg Sweep|j4 W8 Q21 B31 R46
m30|Lever|x3 q11 W18 m32 Z52
l29|Wrist Barrier|P4 l13 a19 G31 I47
r33|Racing Pulse|s4 n12 s23 X29 P41 p56
b32|Lightning in Hand|C3 e11 z18 U31 P43 Z57
p26|Distant Grip|L4 C12 G21 H33 g51
g38|Spilled Paint|c5 F11 f23 t33 I46 y59
p33|Funhouse Mirror|E4 Z12 t21 X36 u49
w34|Air Brush|f3 j12 F20 k35 S49
l37|Chromatic Rain|o4 c11 e22 F31 Y42 I57
s34|Ink Shadow|f4 u10 E22 d34 G49
g32|Crown Sketch|N4 f10 b20 a28 o41 y54
r34|Emotional Lava|i4 A10 f18 F28 g40 p55
p36|Memory Ribbon|s3 L10 t21 n33 W46 r59
b30|Neon Noise|N3 z10 f16 U31 X47
k40|Portrait of the Sky|c4 o10 F18 l31 E40 S52
w31|Silence Tube|r3 T10 G24 P33 c51
p37|Protection Sphere|s4 a11 l19 x29 C41 Z57
m32|Mind Vault|q4 M9 z24 G36 R49
s34|Well Cover|d4 B11 a20 w33 g51
b36|Discharge Cage|b4 z13 e24 U32 l43 J56
k33|Vacuum Pipe|T4 n12 m22 D35 y52
l32|Circle of Refuge|I3 x12 A18 C33 a43 o56
m35|Deadlock|M4 C12 q20 P33 X42 g55
s38|Spatial Pocket|u3 T10 q19 h33 G42 w58
w33|Reflected Wave|j4 P13 Z24 I30 H44 r56
b28|Short Fuse|e4 N10 z18 s30 p43
p30|Interwoven Thoughts|L4 k12 X23 t37 g49
l37|Golden Synapse|o4 e10 L18 S31 I47 R58
s34|Neuralgia|x3 N11 u24 U33 W47
m32|Paving Induction|Q4 z11 B21 e32 m47
b34|Relay|b4 H12 e20 T33 P51
r29|Burnout|A4 z11 X23 G33 i47
k35|Two Minds|W4 L10 C19 E30 Z44 V57
b32|Cloudless Thunder|l3 U11 Y23 g38 H49
p36|Memory Flash|s4 E9 f21 z33 l41 p57
e37|Seismic Wave|i4 Q11 M24 j34 v49 I58
w32|Overpressure|c3 n11 k21 G33 R46
g35|Typhoon Wall|j4 K13 B19 O34 c49
r33|Storm Tongue|z4 U12 f18 H31 V48
e31|Divided Street|Q4 i11 V20 b30 H45
w34|Updrafts|r4 j9 S20 h28 k42 y58
m36|Landslide|M4 b12 t22 v34 Q48 i58
g33|Boulder Shower|h4 o11 Y19 v29 B42 p55
s38|Dream Epicenter|E3 N11 d19 i31 R46 F56
k35|Inverted World|B3 J10 O19 X30 D42 g57
s36|Perception Crack|E4 u15 V24 F38 Z52
p32|Ambiguity|t4 L12 E21 G33 R48
b34|Signal From Below|d4 z10 N21 S30 e44 o58
w34|First Awakening|s4 c11 A19 B27 J41 F55
g35|Mirror Grove|f5 b11 Z23 O34 y47
l38|Hypnotic Wheel|o4 K11 l20 E31 t45 r56
m32|Door Torn Free|q4 x12 u21 H34 p51
r30|Street Frenzy|B4 m12 s23 P31 v44 g56
p36|Broken Loop|L4 n12 t19 X29 u42 J53
s37|Signal Loss|N3 z11 E20 W31 d43 r58
k41|Weight of a City|b4 B11 S20 M29 D41 v57
g39|Calm Restored|i4 c11 j18 a30 o43 y56
m38|Steel Solstice|q3 O11 b20 C33 X44 m57
r39|Burning Psyche|s4 z9 A17 U29 K41 p56
w38|Warped Horizon|f4 t11 W21 V32 T44 R59
l40|Dawn of Awareness|I4 L10 o21 E30 S44 F57
s42|Hour of Silence|r4 G12 d22 O32 l45 u57
p40|Soul Color|A4 f11 s20 F28 E42 y58
b42|Storm Nexus|N3 K11 x18 h26 U39 z46 p59
p44|Past the Limit|s3 A10 B17 D26 l39 V47 R58`.split("\n").map((row, variant) => {
		const [spec, short, script] = row.split("|");
		const [element, colors] = pigments[spec[0]];
		const describe = script.split(" ").map((key) => phrases[key[0]]).join(" · ");
		const entry = {
			id: 4001 + variant,
			cat: "psychic-force",
			kind: "psyche",
			short,
			name: describe,
			variant,
			script,
			duration: Number(spec.slice(1)) / 10,
			loop: false,
			size: 1,
			energy: 1,
			mods: [],
			element,
			inspiration: "Psychic Force",
			scaleTag: Number(spec.slice(1)) >= 35 ? "epic" : "medium",
			colors: colors.split(" ").map((c) => "#" + c)
		};
		if (variant === 72) entry.typhoon = true;
		return entry;
	});
}
//#endregion
export { psycheScore as n, psycheCatalog as t };
