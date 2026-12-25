/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
import { r as stream, t as sat } from "./math.js";
import { n as reactions$1, r as readReactions } from "./reactionSettings.js";
//#region src/combat/behavior.js
function randomizeEnemies(c, enemies) {
	if (c.behavior !== "random" && c.behavior !== "wild") return enemies;
	const seed = c.brainSeed ?? c.seed;
	const random = stream(seed, 0);
	const order = [
		"hit",
		"ward",
		"guard",
		"evade"
	];
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		const prev = order[i];
		order[i] = order[j];
		order[j] = prev;
	}
	const first = random() < .5 ? -1 : 1;
	const dodge = order.indexOf("evade");
	if (dodge > 0 && dodge < enemies.length - 1) {
		const outside = first < 0 ? 0 : Math.min(order.length, enemies.length) - 1;
		order[dodge] = order[outside];
		order[outside] = "evade";
	}
	const spacing = 2.28 + .18 * random();
	const rank = 3.96 + .61 * random();
	const sky = c.type === "meteor" || c.variant === "thunder" || c.variant === "rain";
	for (const enemy of enemies) {
		const i = enemy.i, lane = i - (enemies.length - 1) / 2;
		const rng = stream(seed, i + 1);
		const protector = c.protector === i + 1;
		const flank = i === 0 || i === enemies.length - 1;
		let defense = order[i % order.length];
		if (protector || sky && defense === "guard") defense = "ward";
		if (!flank && defense === "evade") defense = "hit";
		const choices = [defense];
		const preference = rng();
		for (let beat = 1; beat < c.count; beat++) {
			const n = rng();
			if (protector || defense === "guard") choices.push(defense);
			else if (n < .3 + .28 * preference) choices.push(defense);
			else if (flank && defense !== "evade" && n > .76) choices.push("evade");
			else choices.push(defense === "hit" ? "ward" : "hit");
		}
		const stagger = (i % 2 ? first : -first) * (.19 + .26 * rng());
		if (c.type === "meteor" && enemies.length > 2) {
			const angle = lane * Math.PI * 2 / enemies.length + (rng() - .5) * .14;
			const radius = 1.84 + .24 * rng();
			enemy.home = [
				rank + first * radius * Math.cos(angle),
				0,
				radius * Math.sin(angle)
			];
		} else enemy.home = [
			rank + stagger + (rng() - .5) * .49,
			0,
			lane * spacing + (rng() - .5) * .24
		];
		enemy.phase = rng() * Math.PI * 2;
		enemy.defense = defense;
		enemy.brain = {
			choices,
			protector,
			evadeSide: Math.sign(lane) || first,
			tempo: 1.55 + 1.58 * rng(),
			phase: rng() * Math.PI * 2,
			reach: .32 + .24 * rng(),
			sidestep: .25 + .2 * rng(),
			lead: rng() < .5 ? -1 : 1,
			feintAt: .18 + .5 * rng()
		};
	}
	return enemies;
}
function chooseDefense(enemy, beat) {
	const index = typeof beat === "number" ? beat : beat.i;
	return enemy.brain?.choices[index] ?? enemy.defense;
}
//#endregion
//#region src/combat/mistSettings.js
const mistControls = {
	mistDensity: {
		label: "Density",
		min: 0,
		max: 200
	},
	mistHeight: {
		label: "Height",
		min: 40,
		max: 180
	},
	mistGust: {
		label: "Gust strength",
		min: 0,
		max: 200
	},
	mistGlow: {
		label: "Impact glow",
		min: 0,
		max: 200
	}
};
function mistSettings(input = {}) {
	const values = { mist: ![
		false,
		0,
		"0",
		"false",
		"off"
	].includes(input.mist) };
	for (const [key, { min, max }] of Object.entries(mistControls)) {
		const raw = input[key];
		values[key] = raw != null && raw !== "" && Number.isFinite(+raw) ? Math.max(min, Math.min(max, Math.round(+raw))) : 100;
	}
	return values;
}
//#endregion
//#region src/combat/plan.js
const attacks = {
	slash: "Sword",
	wave: "Blade wave",
	beam: "Beam",
	orb: "Fireball",
	volley: "Sky volley",
	bow: "Bow",
	crossbow: "Crossbow",
	lightning: "Lightning",
	meteor: "Meteor",
	special: "Special"
};
const variants = {
	slash: {
		chain: "Chain",
		rise: "Rising",
		plunge: "Dive",
		drive: "Thrust"
	},
	wave: {
		direct: "Straight",
		sway: "Swerve",
		spiral: "Corkscrew",
		furrows: "Crescent Furrows"
	},
	beam: {
		channel: "Channel",
		pulse: "Pulse",
		vortex: "Vortex",
		sweep: "Sweep",
		pillar: "Sky pillar"
	},
	meteor: {
		fall: "Skyfall",
		comet: "Comet",
		cataclysm: "Cataclysm"
	},
	lightning: {
		arc: "Arc",
		chain: "Chain",
		thunder: "Sky strike",
		cloud: "Storm cloud",
		urchin: "Arc Urchin",
		tempest: "Thunder Kiln"
	},
	orb: {
		direct: "Straight",
		lob: "High arc",
		spiral: "Spiral",
		detonate: "Blast",
		supernova: "Supernova",
		orchard: "Glass Orchard"
	},
	volley: {
		crown: "Crown",
		fan: "Fan",
		rain: "Rain"
	},
	bow: {
		direct: "Hunter",
		lob: "High arc",
		spiral: "Seeker"
	},
	crossbow: {
		direct: "Bolt",
		pierce: "Rail shot",
		burst: "Triple"
	},
	special: { angelic: "Angelic Strike" }
};
const shells = {
	hex: "Hex",
	glass: "Glass",
	prism: "Prism",
	tide: "Tide"
};
const powers = {
	quick: "Quick",
	normal: "Normal",
	heavy: "Heavy",
	ultimate: "Ultimate"
};
const wingMotions = {
	falcon: "Falcon dive",
	flutter: "Wing beats",
	butterfly: "Butterfly"
};
const behaviors = {
	scripted: "Custom",
	random: "Random",
	wild: "Every loop"
};
const explosive = (v) => v === "detonate" || v === "supernova";
const breaksGround = (power) => power === "heavy" || power === "ultimate";
const isRanged = (type) => type === "bow" || type === "crossbow";
const movements = {
	step: "Step",
	dash: "Dash",
	blink: "Blink",
	teleport: "Teleport"
};
const reactions = {
	hit: "Take hit",
	guard: "Block",
	ward: "Barrier",
	evade: "Time dodge",
	fracture: "Crack",
	shatter: "Break"
};
const impacts = {
	recoil: "Stagger",
	push: "Knockback",
	launch: "Launch"
};
const patterns = {
	cycle: "Rotate",
	focus: "Focus",
	scatter: "Scatter",
	tactical: "Tactical"
};
const waves = {
	arc: "Crescent",
	cross: "Cross",
	rift: "Rift"
};
const elements = {
	fire: {
		name: "Fire",
		colors: [
			"#551022",
			"#ed3214",
			"#ff9e1d",
			"#fff3ae",
			"#ff6432",
			"#ffcf80"
		]
	},
	wind: {
		name: "Wind",
		colors: [
			"#064352",
			"#00bc96",
			"#94ffcd",
			"#effffa"
		]
	},
	light: {
		name: "Light",
		colors: [
			"#785127",
			"#ffab26",
			"#ffe59a",
			"#fffce9",
			"#ffc865"
		]
	},
	ice: {
		name: "Ice",
		colors: [
			"#192f82",
			"#128eda",
			"#60e7ff",
			"#f4ffff",
			"#9daaff"
		]
	},
	eclipse: {
		name: "Eclipse",
		colors: [
			"#150b23",
			"#8a093d",
			"#ff1746",
			"#ffe9dc",
			"#ca1745",
			"#a05dff"
		]
	},
	lunar: {
		name: "Moon",
		colors: [
			"#1c126c",
			"#594ae4",
			"#45caff",
			"#e9ffff",
			"#539fff",
			"#ba7cff"
		]
	}
};
const arenaRange = {
	min: 4,
	max: 50,
	default: 15
};
const choose = (map, key, def) => typeof key === "string" && Object.hasOwn(map, key) ? key : def;
const clamp = (v, min, max, d) => Number.isFinite(+v) && v !== "" ? Math.max(min, Math.min(max, Math.round(+v))) : d;
const isBlade = (type) => type === "wave" || type === "slash";
const defaultSkin = (type) => ({
	slash: "fire",
	wave: "eclipse",
	beam: "light",
	orb: "fire",
	volley: "ice",
	bow: "wind",
	crossbow: "light",
	meteor: "fire",
	lightning: "lunar",
	special: "light"
})[type];
function combatConfig(input = {}) {
	const type = choose(attacks, input.type, "wave");
	const skin = choose(elements, input.skin, defaultSkin(type));
	const colors = elements[skin].colors.map((c, i) => typeof input.colors?.[i] === "string" && /^#[0-9a-f]{6}$/i.test(input.colors?.[i]) ? input.colors[i] : c);
	const special = type === "special";
	const furrows = type === "wave" && input.variant === "furrows";
	const shots = clamp(input.shots, 1, furrows ? 10 : 24, furrows ? 3 : 7);
	const enemies = clamp(input.enemies, 1, 10, furrows ? shots : special ? 1 : type === "meteor" ? 4 : 2);
	const seed = clamp(input.seed, 0, 2147483647, 731);
	const variant = choose(variants[type], input.variant, Object.keys(variants[type])[0]);
	const settings = {
		lightning: reactions$1.conduct,
		meteor: reactions$1.shore,
		slash: reactions$1.cuts,
		beam: reactions$1.drain,
		volley: reactions$1.bloom
	}[type];
	const compact = input.compact ?? Number(input.lod) >= 2;
	return {
		type,
		variant,
		compact: compact === true || compact === "true" || compact === "1" || compact === 1,
		...special ? {
			wingMotion: choose(wingMotions, input.wingMotion, "falcon"),
			wingPitch: clamp(input.wingPitch, 0, 60, 29)
		} : {},
		...readReactions(input, settings?.defaults ?? {}),
		camera: choose({
			cinema: 1,
			side: 1
		}, input.camera, special || type === "meteor" ? "cinema" : "side"),
		shell: choose(shells, input.shell, "hex"),
		barrierId: clamp(input.barrierId, 0, 999999, 0),
		fractureMs: clamp(input.fractureMs, 350, 3e3, 1600),
		durability: input.durability === "hp" ? "hp" : "hits",
		wardHp: clamp(input.wardHp, 50, 1500, 240),
		protector: clamp(input.protector, 0, enemies, 0),
		fortitude: clamp(input.fortitude, 1, 40, 12),
		behavior: choose(behaviors, input.behavior, "scripted"),
		brainSeed: clamp(input.brainSeed, 0, 2147483647, seed),
		power: choose(powers, input.power, special ? "ultimate" : type === "meteor" ? "heavy" : "normal"),
		count: clamp(input.count, 1, 6, isBlade(type) && !furrows ? 3 : 1),
		wave: choose(waves, input.wave, "arc"),
		enemies,
		shots,
		distance: clamp(input.distance, arenaRange.min, arenaRange.max, arenaRange.default),
		motion: choose(movements, input.motion, "step"),
		aim: choose(patterns, input.aim, "cycle"),
		focus: clamp(input.focus, 0, enemies - 1, 0),
		defenses: Array.from({ length: enemies }, (_, i) => choose(reactions, input.defenses?.[i], "hit")),
		impact: choose(impacts, input.impact, "push"),
		force: clamp(input.force, 30, 180, 100),
		...mistSettings(input),
		seed,
		skin,
		colors
	};
}
const yawTo = (a, b) => Math.atan2(b[0] - a[0], b[2] - a[2]);
const offset = (v, yaw, forward, side = 0) => [
	v[0] + Math.sin(yaw) * forward + Math.cos(yaw) * side,
	v[1],
	v[2] + Math.cos(yaw) * forward - Math.sin(yaw) * side
];
const angelTimings = {
	quick: {
		step: .32,
		open: .43,
		rise: .65,
		hang: 1.92,
		dive: .45,
		brace: .14,
		land: .78,
		height: 4.9,
		force: .74
	},
	normal: {
		step: .36,
		open: .52,
		rise: .76,
		hang: 2.16,
		dive: .51,
		brace: .18,
		land: .96,
		height: 6.1,
		force: 1
	},
	heavy: {
		step: .39,
		open: .61,
		rise: .85,
		hang: 2.38,
		dive: .56,
		brace: .21,
		land: 1.15,
		height: 7.2,
		force: 1.45
	},
	ultimate: {
		step: .42,
		open: .7,
		rise: .92,
		hang: 2.58,
		dive: .62,
		brace: .24,
		land: 1.32,
		height: 8.4,
		force: 1.83
	}
};
function alignAngelPath({ angel, from, stance, yaw, bend }) {
	const reach = (stance[0] - from[0]) * Math.sin(yaw) + (stance[2] - from[2]) * Math.cos(yaw);
	const step = Math.min(1.09, Math.max(-.55, reach * .32));
	angel.takeoff = offset(from, yaw, step, bend * .56);
	const forward = Math.min(reach - 3.1, step + Math.max(0, reach - step) * .24);
	angel.apex = offset(from, yaw, forward, bend * 1.72);
	angel.apex[1] += angel.height;
}
function angelBeat({ power, motion }, victim, { i, start, from, lane }, rand) {
	const timing = angelTimings[power], defense = chooseDefense(victim, i);
	const ready = start + timing.step, lift = ready + timing.open, hover = lift + timing.rise;
	const release = hover + timing.hang, flight = timing.dive, slow = defense === "evade" ? .23 : 0;
	const contact = release + flight + slow, yaw = yawTo(from, victim.home);
	const beat = {
		i,
		start,
		ready,
		release,
		angel: {
			lift,
			hover,
			launch: release,
			flight,
			slow,
			contact,
			recover: contact + timing.brace,
			height: timing.height,
			motion
		},
		from,
		yaw,
		lane,
		main: victim.i,
		reverse: false,
		clip: "sword_overhead_cleave",
		stance: offset(victim.home, yaw, -1.62),
		bend: lane * (.16 + rand() * .38),
		power: timing.force,
		end: contact + timing.land
	};
	alignAngelPath(beat);
	return {
		beat,
		event: {
			variant: "angelic",
			id: i,
			beat: i,
			index: 0,
			target: victim.i,
			launch: release,
			flight,
			slow,
			contact,
			defense,
			hold: 0,
			radius: beat.power * (.91 + rand() * .16),
			curve: (rand() - .5) * 1.2,
			roll: (rand() - .5) * .55,
			seed: Math.floor(rand() * 2147483647)
		}
	};
}
function formation(c) {
	const rand = stream(c.seed, 0);
	return c.defenses.map((defense, i) => {
		const lane = i - (c.enemies - 1) * .5;
		return {
			i,
			defense,
			phase: rand() * Math.PI * 2,
			home: [
				3.35 + rand() * 2.2 + i % 2 * .55,
				0,
				lane * 2.03 + (rand() - .5) * .51
			]
		};
	});
}
function planCombat(input = {}, player = null) {
	const { skin, colors, mist, mistDensity, mistHeight, mistGust, mistGlow, ...c } = combatConfig(input);
	const enemies = randomizeEnemies(c, formation(c)), heavy = breaksGround(c.power), blade = isBlade(c.type);
	const fast = c.power === "quick", ultimate = c.power === "ultimate", blast = explosive(c.variant);
	const rand = stream(c.seed, 1), order = stream(c.seed, 2);
	const beats = [], events = [];
	const offsetZ = (rand() - .5) * 1.8;
	const spawn = [
		-c.distance / 2,
		0,
		c.behavior === "scripted" ? offsetZ : 0
	];
	const start = player ? player.slice() : spawn;
	const burst = c.type === "crossbow" && c.variant === "burst";
	const meteor = c.type === "meteor", chain = c.type === "lightning" && c.variant === "chain", sweep = c.variant === "sweep";
	const all = meteor || chain || sweep || c.variant === "thunder";
	const furrows = c.variant === "furrows";
	const count = all ? c.enemies : furrows || c.type === "volley" ? c.shots : burst ? 3 : 1;
	if (meteor && c.enemies > 4) {
		const radius = 1.8 + .15 * (c.enemies - 4), angle = enemies[0].phase;
		for (const enemy of enemies) {
			const a = angle + enemy.i * Math.PI * 2 / c.enemies;
			enemy.home = [
				radius * Math.cos(a),
				0,
				radius * Math.sin(a)
			];
		}
	} else if (c.enemies > 4) for (const enemy of enemies) {
		const lane = 2 * enemy.i / (c.enemies - 1) - 1;
		enemy.home = [
			4.9 - 2.95 * lane * lane,
			0,
			lane * (c.enemies - 1) * .84
		];
	}
	const mean = enemies.reduce((p, o) => [p[0] + o.home[0] / c.enemies, p[1] + o.home[2] / c.enemies], [0, 0]);
	for (const enemy of enemies) {
		enemy.home[0] += c.distance / 2 - mean[0];
		enemy.home[2] += spawn[2] - mean[1];
	}
	const epicenter = enemies.reduce((p, o) => p.map((x, k) => x + o.home[k] / c.enemies), [
		0,
		0,
		0
	]);
	const hits = enemies.map(() => 0);
	function tactical() {
		const score = (o) => {
			const n = hits[o.i];
			if (o.defense === "shatter" && n <= (heavy ? 1 : 2)) return 20 + n;
			if (o.defense === "fracture" && n === 0) return 13;
			return {
				hit: 9,
				guard: 7,
				ward: 6,
				evade: 5,
				fracture: 4,
				shatter: 9
			}[o.defense] - 9 * n;
		};
		const best = enemies.reduce((a, b) => score(a) >= score(b) ? a : b);
		hits[best.i]++;
		return best.i;
	}
	const side = rand() < .5 ? 1 : -1;
	const skyCast = c.variant === "cloud" || c.variant === "pillar";
	let time = 0, from = start;
	for (let i = 0; i < c.count; i++) {
		const select = (j) => c.aim === "tactical" ? tactical() : c.aim === "focus" ? c.focus : c.aim === "scatter" ? Math.floor(order() * c.enemies) : (i * count + j) % c.enemies;
		const first = all ? select(0) : 0;
		const targets = Array.from({ length: count }, (_, j) => all ? (first + j) % c.enemies : select(j));
		const victim = enemies[targets[0]], melee = c.type === "slash";
		const lane = side * (i % 2 === 0 ? 1 : -1);
		if (c.type === "special") {
			const { beat, event } = angelBeat(c, victim, {
				i,
				start: time,
				from,
				lane
			}, rand);
			beats.push(beat);
			events.push(event);
			time = beat.end;
			from = beat.stance;
			continue;
		}
		let center = melee ? victim.home : [
			-c.distance / 2 + .24 + rand() * 1.05,
			0,
			lane * (.9 + rand() * 1.7)
		];
		if (!melee && !player && c.distance < 10) {
			const front = Math.min(...enemies.map((o) => o.home[0]));
			center[0] = Math.min(center[0], front - 3.1);
		}
		if (player && !melee) {
			const advance = {
				step: .2,
				dash: 1.75,
				blink: 2.1,
				teleport: 2.65
			}[c.motion];
			const space = Math.max(0, Math.hypot(victim.home[0] - from[0], victim.home[2] - from[2]) - 3.5);
			center = offset(from, yawTo(from, victim.home), Math.min(advance, space), lane * (c.motion === "step" ? .08 : .72));
		}
		const yaw = melee ? Math.PI * .5 + lane * (.13 + .33 * rand()) : yawTo(center, victim.home);
		const stance = melee ? offset(center, yaw, -(1.48 + (chooseDefense(victim, i) === "ward" ? .83 : chooseDefense(victim, i) === "guard" ? .61 : 0))) : center;
		const run = Math.hypot(stance[0] - from[0], stance[2] - from[2]);
		const travel = (fast ? .76 : 1) * {
			step: .23 + run * .083,
			dash: .14 + run * .033,
			blink: .215,
			teleport: .43
		}[c.motion];
		const charge = (c.variant === "cloud" ? .69 : c.variant === "pillar" ? .56 : 0) + (fast ? .62 : ultimate ? 1.38 : 1) * (meteor ? heavy ? 2.05 : 1.68 : (heavy ? .82 : .4) + (blade ? 0 : .18) + rand() * .082 + ({
			plunge: .41,
			drive: -.1,
			rise: .07,
			vortex: .22,
			lob: .14,
			pierce: .24,
			pulse: -.09
		}[c.variant] ?? 0));
		const ready = time + travel, release = ready + charge;
		const clip = skyCast ? "water_serpent_summon" : meteor ? "ultimate_sun_charge" : c.type === "lightning" ? c.variant === "thunder" ? "water_serpent_summon" : "staff_cast_beam" : isRanged(c.type) ? "bow_draw_release" : c.variant === "drive" ? "sword_thrust" : c.variant === "plunge" ? "sword_overhead_cleave" : c.variant === "rise" ? "sword_rising_cut" : c.variant === "vortex" ? "ultimate_cannon_charge" : c.variant === "lob" ? "aerial_dive_cast" : c.variant === "rain" ? "water_serpent_summon" : c.variant === "fan" ? "twin_vortex_brace" : blade ? (heavy ? [
			"sword_overhead_cleave",
			"sword_rising_cut",
			"sword_horizontal_slash"
		] : [
			"sword_horizontal_slash",
			"sword_rising_cut",
			"sword_overhead_cleave"
		])[i % 3] : c.type === "beam" ? "staff_cast_beam" : c.type === "orb" ? "staff_thrust_fire" : "orbit_chant_poise";
		const beat = {
			i,
			clip,
			start: time,
			from,
			stance,
			yaw,
			ready,
			release,
			lane,
			reverse: i % 2 === 1,
			main: victim.i,
			bend: lane * (.16 + rand() * .38),
			power: ultimate ? 1.83 : heavy ? 1.45 : fast ? .74 : 1
		};
		const interval = furrows ? .034 : meteor || c.variant === "thunder" ? 0 : sweep ? .56 : chain ? .24 : burst ? .119 : (heavy ? .115 : .078) + rand() * .024;
		let finish = release;
		for (const [j, target] of targets.entries()) {
			const enemy = enemies[target], defense = chooseDefense(enemy, i), dodge = defense === "evade";
			const launch = chain && j ? events.at(-1).contact + .046 : sweep && j ? events.at(-1).contact + .36 : release + j * interval;
			const path = Math.hypot(enemy.home[0] - stance[0], enemy.home[2] - stance[2]);
			const travelScale = melee || c.variant === "rain" || chain && j ? 1 : 1 + Math.max(0, path - 10) * (isRanged(c.type) ? .042 : c.type === "beam" || c.type === "lightning" ? .014 : .052);
			const flight = c.variant === "pillar" ? .34 : c.variant === "cloud" ? .245 : meteor ? 2.45 : c.variant === "thunder" ? .21 : sweep ? .12 : {
				lightning: .155,
				slash: 0,
				beam: .12,
				wave: .54,
				orb: .76,
				volley: .67,
				bow: .46,
				crossbow: .33
			}[c.type] * travelScale * (.92 + rand() * .16) * (fast ? .74 : ultimate ? 1.13 : 1) * ({
				lob: 1.75,
				spiral: 1.36,
				rain: 1.22,
				pierce: .6,
				furrows: 1.65
			}[c.variant] ?? 1);
			const slow = meteor ? enemies.length === 1 && dodge ? .49 : 0 : dodge ? melee ? .23 : .49 : 0;
			const contact = launch + flight + slow;
			const event = {
				variant: c.variant,
				id: events.length,
				beat: i,
				index: j,
				target,
				launch,
				contact,
				slow,
				flight,
				hold: c.variant === "pillar" ? 1.09 : c.variant === "cloud" ? .48 : chain ? .215 : c.type === "lightning" ? .23 : sweep ? .32 : c.type === "beam" ? c.variant === "pulse" ? .94 : c.variant === "vortex" ? 1.1 : heavy ? .72 : .42 : 0,
				defense,
				radius: beat.power * (.91 + rand() * .16),
				curve: (rand() - .5) * 1.2,
				roll: (rand() - .5) * .55,
				seed: Math.floor(rand() * 2147483647)
			};
			if (furrows) {
				event.fan = count === 1 ? 0 : 2 * j / (count - 1) - 1;
				event.radius *= .89;
			}
			if (meteor) {
				event.strike = contact;
				event.center = epicenter;
			}
			events.push(event);
			finish = Math.max(finish, contact + event.hold);
		}
		if (blast) {
			const primary = events.at(-1);
			primary.blastRadius = (c.variant === "supernova" ? 5.22 : 3.58) * Math.min(1.21, .7 + .3 * beat.power);
			if (!(c.protector > 0 && c.durability === "hits" && i < c.fortitude) && primary.defense !== "evade") {
				const source = enemies[primary.target].home;
				for (const other of enemies) {
					if (other.i === primary.target) continue;
					const d = Math.hypot(source[0] - other.home[0], source[2] - other.home[2]);
					if (d > primary.blastRadius) continue;
					const flight = d / 12;
					events.push({
						...primary,
						id: events.length,
						index: events.length - primary.id,
						secondary: true,
						center: source,
						target: other.i,
						launch: primary.contact,
						contact: primary.contact + flight,
						flight,
						slow: 0,
						radius: primary.radius * (1 - .64 * d / primary.blastRadius),
						defense: chooseDefense(other, i),
						seed: Math.floor(stream(primary.seed, other.i + 123)() * 2147483647)
					});
				}
			}
		}
		beat.end = finish + (meteor ? 1.86 : blast ? 1.24 : ultimate ? .72 : heavy ? .54 : fast ? .26 : .38);
		beats.push(beat);
		time = beat.end;
		from = stance;
	}
	const tail = c.protector ? Math.max(.68, c.fractureMs / 1e3) : .68;
	return {
		config: c,
		enemies,
		start,
		beats,
		events,
		duration: time + tail
	};
}
function flightPhase(e, t) {
	if (t >= e.contact) return 1;
	const dt = t - e.launch;
	if (!e.flight) return dt >= e.slow ? 1 : 0;
	if (!e.slow) return sat(dt / e.flight);
	const a = e.flight * .48, b = e.flight * .62 + e.slow;
	if (dt < a) return sat(dt / e.flight);
	if (dt < b) return .48 + .14 * (dt - a) / (b - a);
	return sat(.62 + (dt - b) / e.flight);
}
//#endregion
export { mistControls as a, planCombat as i, flightPhase as n, mistSettings as o, isRanged as r, combatConfig as t };
