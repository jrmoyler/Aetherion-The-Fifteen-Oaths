/*! Eteru-ThreeJS-VFX by SunneV | 3b8ed653adbe334631e3e8b8bbf98122016b8641 | Apache-2.0
* Adapted for Ability Matrix: procedural renderer only, split ESM, host Three.js.
* Full attribution and licenses: public/licenses/eteru.txt (see tools/vendor-eteru.mjs).
*/
//#region src/shared/forceScore.js
function forceStage() {
	const { sin, cos, PI } = Math, tau = 2 * PI;
	const C = [
		0,
		2.24,
		0
	], G = [
		0,
		.07,
		0
	], H = [
		0,
		4.6,
		0
	], L = [
		-2.85,
		2.1,
		0
	], R = [
		2.85,
		2.1,
		0
	], A = [
		-2.34,
		.08,
		0
	], B = [
		2.34,
		.08,
		0
	];
	const both = (fn) => {
		fn(-1);
		fn(1);
	};
	const many = (n, fn) => {
		for (let j = 0; j < n; j++) fn(tau * j / n, j);
	};
	const plus = (origin, dx, dy, dz = 0) => [
		origin[0] + dx,
		origin[1] + dy,
		origin[2] + dz
	];
	const ring = (origin, angle, radius, height = 0) => plus(origin, cos(angle) * radius, height, sin(angle) * radius);
	const face = (origin, angle, radius, depth = 0) => plus(origin, cos(angle) * radius, sin(angle) * radius, depth);
	const mix = (start, end, fraction) => start.map((value, i) => value + (end[i] - value) * fraction);
	const bend = (start, end, offset) => (u) => plus(mix(start, end, u), ...offset.map((x) => 4 * u * (1 - u) * x));
	return {
		C,
		G,
		H,
		L,
		R,
		A,
		B,
		both,
		many,
		plus,
		ring,
		face,
		mix,
		bend,
		sin,
		cos,
		PI,
		tau
	};
}
function frontierScore(i, tools) {
	const { C, G, H, L, R, A, B, both, many, plus, ring, face, mix, bend, path, arc, line, circle, spiral, zap, puff, solid, rock, dust, hit, fissure, burst, wall, roar, lasso, eddy, slide, panel, sin, cos, PI, tau, random } = tools;
	switch (i) {
		case 0:
			wall(6, C, 1.63, 3, PI / 2);
			both((s) => arc(19, face(C, s > 0 ? 0 : PI, 3.8), C, 0, 1.2, .3, .28, 18, 4));
			hit(37, C);
			roar(43, C, G, 1.2);
			burst(59);
			break;
		case 1:
			wall(4, C, 1.34, 5);
			line(14, [
				-4,
				3.9,
				.4
			], C, .07, 17);
			hit(31, C, .81);
			arc(32, C, B, 0, 1.1, 1, .087, 18);
			hit(51, B);
			break;
		case 2:
			rock(6, A, [
				2,
				1.1,
				0
			], .72);
			arc(15, A, G, 0, .76, 0, .24);
			hit(32, G);
			arc(33, G, R, .1, .76, 0, .35);
			hit(51, R, 1, [
				3,
				1,
				0
			]);
			break;
		case 3:
			many(5, (a, j) => wall(6 + j * 2, face(C, a, 1.29), .88, 5, a));
			many(8, (a) => line(25, face(C, a, 4), face(C, a, 1.4), .06, 22));
			hit(47, C, 1.49);
			circle(47, C, 2.31, PI / 2, 13, .19);
			break;
		case 4:
			wall(4, C, 1.51, 8);
			both((s) => {
				const p = [
					s * 3,
					2,
					0
				];
				lasso(8, p, C, .58);
				arc(34, C, p, 0, -1.3, 1, .22, 19, 1);
				hit(52, p, .82);
			});
			break;
		case 5:
			both((s) => arc(7, G, [
				s * 1.72,
				3.49,
				.4
			], -s * .68, .5, .7, .25, 28));
			roar(30, [
				0,
				1.9,
				-2
			], [
				0,
				2.1,
				1.8
			], 1.28);
			burst(51, G, 1.47);
			break;
		case 6:
			wall(4, C, 1.88, 5, -PI * .5);
			line(16, C, G, .34, 13);
			burst(30);
			arc(34, G, [
				0,
				.2,
				-2.5
			], -.4, 4.24, 2.2, .21, 27);
			hit(61, [
				0,
				.2,
				-2.5
			]);
			break;
		case 7:
			arc(5, L, C, 0, -.8, 1, .2, 18);
			line(10, R, C, .08, 16);
			wall(22, C, .69, 4);
			circle(24, C, 1.04, 1.52, 20, .14, 1);
			roar(46, C, R);
			break;
		case 8:
			both((s) => wall(3, plus(C, 1.13 * s, 0), 1.18, 7));
			many(6, (a) => spiral(11, face(C, a, 2.46), C, .7, 0, 1, 30, .09, 0, a));
			roar(43, C, [
				0,
				2.7,
				3
			], 1.61);
			break;
		case 9:
			both((s) => many(5, (a, j) => rock(3 + j * 3, [
				s * 1.16,
				.06,
				j * .67 - 1.6
			], [
				s * .55,
				2 + j * .25,
				0
			], .36)));
			slide(22, [
				0,
				.08,
				-2
			], [
				0,
				.08,
				2
			]);
			both((s) => roar(36, C, [
				s * 3,
				1,
				1
			]));
			burst(54);
			break;
		case 10:
			arc(4, L, G, .36, -.62, .6, .18);
			arc(22, G, B, .63, 3.46, -.57, .45, 35);
			hit(56, B, 1.31, [
				1,
				1,
				0
			]);
			break;
		case 11:
			slide(3, A, G);
			lasso(13, G, C, .44, 15);
			arc(28, C, A, 1.48, 2.2, -.37, .35, 29);
			burst(57, A, 1.21);
			break;
		case 12:
			both((s) => lasso(5, [
				s * 2.7,
				2.1,
				0
			], C, s * .62, 23));
			circle(27, C, .73, 1.43, 18, .18, 1);
			hit(44, C);
			arc(44, C, H, 1.16, .3, 1, .28, 12);
			break;
		case 13:
			spiral(5, G, C, 2.41, .2, 1.6, 32, .31);
			line(36, C, H, .24, 9);
			arc(46, H, G, -.65, .45, .82, .39, 15);
			burst(61, G, 1.55);
			break;
		case 14:
			arc(3, A, G, .63, 1.23, .3, .13, 14, 1);
			line(19, R, [
				0,
				1,
				0
			], .28, 17);
			hit(36, [
				0,
				1,
				0
			]);
			roar(40, [
				0,
				1,
				0
			], G);
			break;
		case 15:
			both((s) => arc(4, plus(C, s * 2, -1.64), C, s * .79, .42, 1, .19, 22, 1));
			roar(26, C, H);
			many(5, (a) => line(46, H, face(H, a, .91), .082));
			break;
		case 16:
			lasso(4, A, R, .74, 23);
			line(30, R, A, .11, 29, 1);
			slide(30, B, A, 29);
			hit(59, A, 1.26, [
				-3,
				.28,
				0
			]);
			break;
		case 17:
			circle(3, [
				-1.42,
				1.52,
				0
			], 1.42, PI / 2, 29, .26);
			line(28, A, B, .19, 17, 1);
			rock(45, B, [
				-1.4,
				2.8,
				0
			]);
			fissure(51, B, A, 1.32);
			break;
		case 18:
			arc(4, A, [
				-.4,
				2.24,
				0
			], 0, 1.28, .6, .27, 13);
			dust(18, C, [
				0,
				-.1,
				0
			], 1.65);
			arc(36, R, G, -1.45, .65, 1, .32, 17);
			hit(53, G, 1.34);
			break;
		case 19:
			both((s) => {
				const p = [
					2.5 * s,
					.1,
					0
				];
				hit(9, p, .74);
				arc(10, p, C, -1.79 * s, 2.5, 1.16 * s, .22, 39);
			});
			hit(49, C, 1.7);
			circle(49, C, 2.15, PI / 2, 12);
			break;
		case 20:
			hit(4, A, .79);
			arc(7, A, [
				1.5,
				3.84,
				.7
			], -.26, 1.25, 1, .17, 24);
			arc(31, [
				1.5,
				3.84,
				.7
			], B, .72, -.16, .31, .29, 14);
			hit(46, B, 1.26);
			break;
		case 21:
			both((s) => wall(3, plus(C, 1.25 * s, 0), 1.13, 4));
			many(6, (a) => arc(11, face(C, a, 1.87), C, .26 * cos(a), .33 * sin(a), .32, .08, 18));
			roar(31, C, [
				0,
				2.24,
				-3.3
			], 1.5);
			break;
		case 22:
			line(4, G, [
				-1,
				2.66,
				0
			], .22);
			hit(17, [
				-1,
				2.66,
				0
			], .83);
			arc(19, [
				-1,
				2.66,
				0
			], [
				1.5,
				2.35,
				.8
			], .1, .4, .7, .26, 16);
			roar(35, [
				1.5,
				2.35,
				.8
			], G);
			break;
		case 23:
			both((s) => path(5, 48, .23, (u) => face(plus(G, 0, 1.14 + 2.32 * u), s * u * tau * 1.43, 1.15 + u * .36, s * sin(PI * u))));
			dust(12, G, [
				0,
				.78,
				0
			], 1.7, 44);
			hit(53, H, 1.08);
			break;
		case 24:
			both((s) => line(7, [
				3 * s,
				2,
				0
			], C, .31, 18, 4));
			dust(24, C, [
				0,
				0,
				0
			], 1.4);
			wall(24, C, .58, 5);
			roar(42, C, R, 1.49);
			break;
		case 25:
			slide(5, A, G, 18);
			arc(21, G, R, -.56, .54, .39, .39, 23);
			many(6, (a, j) => rock(22 + j * 4, [
				.32 * j,
				.06,
				0
			], [
				.5,
				.51 + .31 * j,
				0
			], .28));
			hit(46, R);
			break;
		case 26:
			arc(2, L, C, .2, .9, .13, .12, 17);
			line(11, B, C, .11, 9);
			hit(20, C, .72);
			arc(23, C, R, -.12, -1.22, 1.38, .29, 22);
			hit(45, R);
			break;
		case 27:
			both((s) => {
				hit(5, plus(G, .46 * s, 0), .61);
				path(7, 42, .22, (u) => face(C, PI * (2.44 * u + (s + 1) / 2), 1.74 + .28 * s, .87 * s * sin(u * tau)));
			});
			burst(50);
			break;
		case 28:
			wall(5, C, 1.27, 5);
			line(7, [
				0,
				1.9,
				-2
			], C, .38, 16);
			hit(23, C);
			spiral(25, C, B, .58, 1.86, .94, 26, .27);
			hit(53, B);
			break;
		case 29:
			rock(5, G, [
				0,
				3.51,
				0
			], .88, 54);
			line(12, G, H, .31, 24);
			roar(26, L, plus(H, 0, -.73), 1.2);
			many(6, (a) => arc(44, [
				0,
				3.7,
				0
			], ring(G, a, 2.5), 0, .55, .3, .08, 24));
			break;
		case 30:
			arc(5, L, R, 0, -2.01, .71, .13, 27, 1);
			hit(18, G, .63);
			arc(32, R, A, .5, -.88, 1, .16, 25, 1);
			hit(57, A);
			break;
		case 31:
			spiral(5, R, C, 1.14, .28, 3, 35, .12, 1);
			arc(40, C, [
				-2,
				.1,
				-1.7
			], .78, 2.7, .3, .25, 24, 1);
			burst(63, [
				-2,
				.1,
				-1.7
			]);
			break;
		case 32:
			line(5, H, G, .18, 17, 1);
			hit(22);
			rock(26, G, [
				-1.2,
				1.53,
				.61
			], .59);
			lasso(29, G, L, .54, 24);
			dust(42, L);
			break;
		case 33:
			line(7, L, R, .11, 25, 1);
			hit(31, C);
			both((s) => arc(34, C, [
				s * 2.6,
				.06,
				0
			], s * .71, .94, 1, .16, 17, 1));
			both((s) => hit(51, [
				s * 2.6,
				.06,
				0
			]));
			break;
		case 34:
			spiral(2, G, plus(G, 0, .24), 2.72, .38, 1.7, 30, .096, 1);
			lasso(32, G, H, .61, 22);
			hit(54, H, 1.22);
			break;
		case 35:
			panel(3, A);
			panel(8, B);
			line(6, H, L, .14, 15);
			hit(21, L, .74);
			lasso(22, L, R, .83, 26);
			line(48, R, B, .14, 11, 1);
			hit(59, B);
			break;
		case 36:
			both((s) => {
				arc(5, C, [
					s * 2.62,
					3.1,
					0
				], .1, 1, .7, .14, 20, 1);
				arc(25, [
					s * 2.62,
					3.1,
					0
				], [
					-s * 1.82,
					.38,
					.4
				], s * 1.12, -.36, 1, .14, 28, 1);
			});
			hit(43, [
				0,
				.91,
				.26
			], 1.4);
			break;
		case 37:
			line(4, A, H, .089, 15, 1);
			arc(18, L, B, -.11, -.81, .39, .25, 22);
			slide(40, B, A);
			hit(60, A);
			break;
		case 38:
			many(4, (a, j) => {
				const p = ring(G, a, 1.78);
				rock(2 + j * 3, p, [
					0,
					3.68,
					0
				], .19);
				line(12 + j * 4, p, ring(G, a + PI / 2, 1.78, 3), .11, 18, 1);
			});
			hit(39, plus(G, 1.78, 3));
			spiral(39, H, G, 1.91, 2.52, 1, 29, .11, 1);
			break;
		case 39:
			line(1, A, L, .12, 14, 1);
			lasso(13, L, R, .7, 21);
			line(34, R, B, .12, 10, 1);
			zap(20, L, R);
			zap(31, R, B);
			zap(43, H, G, 1.8);
			burst(52);
			break;
		case 40:
			for (let j = 0; j < 9; j++) {
				const p = [
					sin(j * 3.1) * .52,
					.07,
					j * .66 - 2.7
				];
				hit(4 + j * 5, p, .37 + .04 * j, [
					0,
					.2,
					1.5
				]);
			}
			rock(41, [
				0,
				.12,
				1.91
			], [
				0,
				1.2,
				1.58
			], .84);
			dust(49, G, [
				0,
				2,
				2
			], 2.12, 49);
			break;
		case 41:
			slide(4, A, G);
			line(7, [
				-4,
				.68,
				.1
			], C, .17, 24);
			hit(31, C);
			both((s) => arc(33, C, plus(R, .4, s * 1.4), 0, s * .44, 1, .123, 22));
			break;
		case 42:
			both((s) => {
				const p = [
					s * 1.07,
					.08,
					-.9
				], q = plus(p, 0, 0, 2.21);
				slide(5, plus(p, 0, 0, -2), p);
				rock(11, p, [
					0,
					.58,
					.2
				], .54);
				arc(25, p, q, .1, 1.31, 0, .127, 24);
				hit(49, q, 1.04);
			});
			break;
		case 43:
			arc(4, A, [
				.82,
				3,
				0
			], -.44, 2.1, .52, .24, 32);
			hit(36, [
				.82,
				3,
				0
			], 1.38);
			many(8, (a, j) => {
				const p = ring(G, a, 2.54);
				arc(37 + j, [
					.82,
					3,
					0
				], p, 0, .4, .4, .089, 16);
				hit(53 + j, p, .5);
			});
			break;
		case 44:
			both((s) => {
				const p = plus(C, 0, s * 1.62);
				arc(5, L, p, -.7, .28, 1, .11, 18, 1);
				line(23, p, C, .17, 9);
			});
			panel(5, [
				1,
				.1,
				0
			]);
			panel(5, B);
			line(31, L, R, .24, 22);
			hit(45, [
				1,
				2.1,
				0
			]);
			hit(52, R);
			break;
		case 45:
			many(7, (a, j) => {
				const p = [
					(j - 3) * .65,
					.07,
					-.18
				];
				rock(4, p, [
					0,
					.55 + random(),
					0
				]);
				line(15 + j * 3, plus(p, 0, .2, -3), p, .115, 16);
				hit(32 + j * 3, p, .72, [
					0,
					.7,
					2
				]);
			});
			burst(53);
			break;
		case 46:
			wall(5, C, 1.74, 4, PI / 4);
			arc(4, A, L, -.87, .47, .23, .17, 15, 1);
			arc(18, L, B, 0, 3.93, -1, .29, 34);
			burst(52, B, 1.44);
			arc(55, B, G, 0, 1.2, .1, .12, 14);
			break;
		case 47:
			circle(5, [
				-1.5,
				1,
				0
			], 1, 1.56, 19, .14);
			both((s) => {
				const p = [
					2.55,
					.09,
					1.34 * s
				];
				arc(22, A, p, 0, .06, .26 * s, .15, 18, 2);
				line(40, p, A, .19, 25);
				many(5, (a, j) => dust(42 + 4 * j, mix(p, A, j * .2), [
					0,
					1.12,
					0
				], .88, 7));
			});
			break;
		case 48:
			both((s) => {
				const p = plus(C, 1.56 * s, -.62);
				circle(4, p, 1.5, 1.51, 28, .2, 1);
				slide(5, plus(G, 1.55 * s, 0, -2), plus(G, 1.55 * s, 0, 2), 32);
				arc(34, p, C, -s, .52, .84, .19, 23);
			});
			hit(57, C, 1.55);
			break;
		case 49:
			wall(4, C, 2.1, 4, PI * .25);
			for (let j = 0; j < 3; j++) {
				line(6 + j * 18, [
					0,
					1,
					-3
				], C, .36, 13);
				hit(19 + j * 18, C, .72 + j * .4);
			}
			both((s) => zap(55, C, [
				s * 1.74,
				3.52,
				0
			]));
			burst(64);
			break;
		case 50:
			for (let j = -5; j <= 5; j++) {
				const p = [
					j * .52,
					.05,
					0
				];
				dust(5 + 3 * Math.abs(j), p, [
					.32,
					2.1,
					0
				], 1.22, 15);
				arc(18, p, [
					j * .52 + Math.sign(j),
					3.7,
					0
				], .25, .25, 1, .084, 29);
			}
			roar(46, C, [
				0,
				1.1,
				2.52
			]);
			break;
		case 51:
			path(5, 53, .13, (u) => [
				7 * u - 3.5,
				.15 + .66 * sin(PI * u),
				1.27 * sin(2 * tau * u)
			], 2, 31, 86);
			many(19, (a, j) => dust(6 + 2.7 * j, [
				7 * j / 19 - 3.5,
				.1,
				1.27 * sin(a * 2)
			], [
				0,
				.93,
				0
			], .87, 5));
			burst(57, B, .86);
			break;
		case 52:
			for (let j = -6; j <= 6; j++) {
				const a = j / 12 * PI, p = [
					3 * sin(a),
					.08,
					0
				];
				rock(3 + 2 * (6 - Math.abs(j)), p, [
					-sin(a) * .52,
					.55 + cos(a) * 3.49,
					0
				], .47, 56);
				hit(46 + 2 * Math.abs(j), plus(p, 0, .62 + cos(a) * 3.49), .57);
			}
			break;
		case 53:
			slide(2, B, A);
			dust(9, G, [
				-3,
				.66,
				0
			], 2.08, 28);
			many(8, (a, j) => rock(29 + 3 * j, [
				-2.2 + .63 * j,
				.07,
				0
			], [
				1,
				.55 + .42 * j,
				0
			], .34));
			line(33, A, [
				3,
				3.8,
				0
			], .27, 29);
			break;
		case 54:
			spiral(4, [
				0,
				.6,
				0
			], G, 3, .12, 2.41, 40, .16);
			many(9, (a, j) => {
				const p = ring(G, a, 2.11);
				fissure(24 + j, p, ring(G, a, 3.35));
				line(35 + j, p, G, .087, 19);
				dust(42 + j, p, [
					-1.3 * cos(a),
					.29,
					-1.3 * sin(a)
				]);
			});
			break;
		case 55:
			both((s) => {
				const p = plus(G, 2.04 * s, 0);
				dust(2, p, [
					0,
					1.7,
					0
				], 1.63);
				spiral(6, p, C, 1.04, .45, s * 1.52, 33, .2);
			});
			eddy(33, C, 2.8, 1.24);
			break;
		case 56:
			both((s) => {
				const p = plus(G, 0, 0, .77 * s);
				panel(4, p, 1.22);
				slide(17, p, plus(p, 3 * s, 0), 24);
				fissure(19, p, plus(p, -2.61 * s, 0));
				hit(38, p, .98, [
					3 * s,
					.55,
					0
				]);
			});
			burst(48);
			break;
		case 57:
			eddy(3, G, 4.2, 1.66);
			many(7, (a, j) => {
				const p = [
					(j - 3) * .65,
					.11,
					0
				];
				line(32 + 3 * j, plus(p, .31, 4.9), p, .047, 16, 2);
				hit(49 + 3 * j, p, .61);
			});
			break;
		case 58:
			dust(3, A, [
				3,
				1.2,
				0
			], 1.82, 40);
			for (let j = -4; j <= 4; j++) {
				rock(18 + Math.abs(j), G, [
					j * .82,
					3.61 - .5 * Math.abs(j),
					0
				], .31, 46);
				arc(39, [
					j * .82,
					3.61 - .5 * Math.abs(j),
					0
				], C, 0, .72, .24, .086, 19);
			}
			hit(58, C, 1.34);
			break;
		case 59:
			fissure(5, [
				0,
				.1,
				-3
			], [
				0,
				.1,
				3
			], 1.4);
			both((s) => many(6, (a, j) => {
				const p = [
					s * 2,
					.09,
					j * .78 - 2
				];
				rock(11 + j * 5, p, [
					-s * .81,
					1.51 + j * .53,
					.18
				], .49);
				arc(18 + j * 5, p, [
					0,
					2.26 + .54 * j,
					p[2]
				], s * .61, .27, .12, .17, 26);
			}));
			break;
		case 60:
			both((s) => dust(4, [
				s * 2,
				.18,
				0
			], [
				-s * 2,
				.73,
				0
			], 1.22));
			line(14, H, G, .31, 22);
			hit(36, G, 1.39, [
				2.7,
				.3,
				0
			]);
			many(9, (a, j) => arc(36, G, [
				3.17,
				.35 + j * .39,
				0
			], 0, .47, .21, .068, 25));
			break;
		case 61:
			wall(4, C, .94, 6);
			both((s) => arc(19, C, [
				s * 2.7,
				.1,
				.4
			], .13, 1.4, .1, .3, 27));
			both((s) => hit(46, [
				s * 2.7,
				.1,
				.4
			], 1.16));
			break;
		case 62:
			path(3, 27, .24, (u) => ring(G, -1.13 + u * 5.38, 1.97));
			both((s) => {
				const p = ring(G, s * 1.13, 1.97);
				spiral(29, p, plus(p, .32, 4), .84, .12, 1.45, 25, .16);
				hit(53, plus(p, .32, 4));
			});
			break;
		case 63:
			circle(3, G, 1.83, 0, 18, .06);
			arc(6, H, G, -1.33, -.32, .37, .31, 27);
			hit(33);
			many(12, (a) => dust(38, ring(G, a, 1.23), [
				0,
				2.38,
				0
			], 1.23, 7));
			break;
		case 64:
			arc(5, A, B, .16, 4.41, 0, .32, 29);
			hit(34, H, 1.22);
			both((s) => arc(37, H, [
				s * 2.42,
				.09,
				0
			], 0, -1.23, .3, .2, 19));
			both((s) => hit(56, [
				s * 2.42,
				.09,
				0
			]));
			break;
		case 65:
			fissure(4, A, B);
			roar(14, G, C);
			line(30, L, R, .13, 11);
			many(7, (a) => arc(32, C, plus(R, .4, 1 + sin(a), cos(a)), 0, 1, .14, .098, 23));
			dust(42, C, [
				3,
				1,
				.1
			], 1.4);
			break;
		case 66:
			both((s) => path(5, 38, .22, (u) => face(plus(C, 0, s * .99), s * u * tau * 1.5, .96)));
			line(23, L, C, .16, 20, 1);
			roar(41, C, R, 1.35);
			break;
		case 67:
			line(4, L, G, .18, 15);
			hit(19);
			for (let j = 0; j < 5; j++) {
				const p = [
					(j - 2) * .91,
					.1,
					0
				];
				fissure(20 + j * 6, G, p);
				spiral(23 + j * 6, p, plus(p, .2, 1.43 + j * .76), .44, .15, 1.16, 22, .17);
				hit(28 + j * 6, p, .64);
			}
			break;
		case 68:
			many(4, (a) => {
				const p = ring(G, a, 2.52);
				dust(3, p, [
					-cos(a),
					1,
					-sin(a)
				], 1.26);
				arc(8, p, C, .94 * cos(a), 0, .87 * sin(a), .19, 29);
			});
			hit(37, C, 1.45, [
				0,
				3.71,
				0
			]);
			line(36, C, H, .21, 14);
			break;
		case 69:
			many(8, (a, j) => {
				const p = ring(G, a, 1.93);
				rock(3 + j, p, [
					-.54 * cos(a),
					2.37,
					-.54 * sin(a)
				], .23);
				arc(19 + j, ring(G, a, 1.39, 2.37), H, .44 * cos(a), .2, .44 * sin(a), .17, 23);
			});
			hit(49, H, 1.52);
			both((s) => line(51, H, plus(H, 3.9 * s, 0), .19, 16));
			break;
		case 70:
			many(8, (a, j) => {
				const p = [
					(j - 3.5) * .81,
					.06,
					0
				];
				rock(4, p, [
					0,
					2.52,
					0
				], .65);
				zap(20 + j * 2, plus(p, 0, 2.52), plus(p, .81, 2.66));
			});
			line(34, H, G, .25, 14);
			burst(49, G, 1.23);
			break;
		case 71:
			wall(4, C, 1.74, 7);
			arc(12, L, R, 0, 1.61, 1.2, .067, 21, 3);
			zap(32, R, plus(C, 0, -.34, -2));
			hit(44, plus(C, 0, 0, -2), 1.24);
			break;
		case 72:
			arc(5, G, L, -.47, .74, 0, .29);
			path(22, 25, .2, (u) => plus(C, -2.85 + 5.7 * u, 1.72 * sin(u * tau), 1.31 * cos(u * tau)));
			both((s) => hit(47, plus(R, 0, s * .87), 1.04));
			break;
		case 73:
			both((s) => line(3, [
				0,
				2.1,
				-1.34
			], [
				s * 2.44,
				2.1,
				0
			], .09, 26, 1));
			hit(29, C, 1.11);
			many(9, (a) => line(32, C, face(C, a, 2.18), .102, 18, 3));
			break;
		case 74:
			for (let j = -2; j <= 2; j++) {
				const p = [
					j * 1.23,
					.11,
					0
				];
				rock(4, p, [
					0,
					2.92,
					0
				], .22);
				if (j < 2) zap(18 + (j + 2) * 7, plus(p, 0, 3), plus(p, 1.23, 3));
			}
			both((s) => {
				zap(49, [
					s * 2.46,
					3,
					0
				], [
					s * 2.46,
					.08,
					0
				]);
				hit(57, [
					s * 2.46,
					.08,
					0
				]);
			});
			break;
		case 75:
			solid(4, [
				0,
				5.1,
				0
			], [
				0,
				-3.3,
				0
			], .64, 1, 39);
			line(24, L, C, .26, 16);
			hit(40, C, 1.44, [
				2,
				0,
				0
			]);
			many(8, (a) => zap(40, C, face(C, a, 1.94), .48));
			break;
		case 76:
			both((s) => many(6, (a, j) => {
				const p = [
					s * (1.41 + .36 * j),
					.51 + .65 * j,
					0
				];
				arc(6 + j * 2, p, C, s * .33, .94, s, .091, 26);
			}));
			roar(42, C, [
				0,
				2.34,
				4
			], 1.52);
			break;
		case 77:
			rock(3, G, [
				0,
				2.33,
				1.26
			], .83);
			many(6, (a, j) => line(7, [
				-1.53 + .61 * j,
				1.21,
				-3
			], C, .133, 19));
			both((s) => spiral(28, C, [
				2.64 * s,
				.17,
				1.7
			], .44, 1.54, s * 1.27, 31, .27));
			break;
		case 78:
			zap(9, H, C, 1.64);
			hit(19, C);
			both((s) => {
				const p = [
					s * 1.4,
					.34,
					.38
				];
				zap(23, C, p);
				many(5, (a) => zap(34, p, ring(p, a, 1.67), .77));
				hit(48, p);
			});
			break;
		case 79:
			circle(4, G, 2.3, .01, 18, .15);
			many(11, (a, j) => {
				const p = ring(G, a, 2.1);
				rock(8 + 1.6 * j, p, [
					-cos(a),
					3.28 + .61 * sin(3 * a),
					-sin(a)
				], .4);
				line(39, C, ring(G, a, 1.1, 3.27), .106, 13);
			});
			hit(49, C, 1.72);
			break;
		case 80:
			rock(7, G, [
				.77,
				3.87,
				0
			], .61);
			many(6, (a) => spiral(17, ring(G, a, 2.26), H, 1.14, .11, 1.63, 38, .068, 1, a));
			dust(22, G, [
				0,
				2.29,
				0
			], 1.46);
			break;
		case 81:
			circle(5, G, 1.45);
			dust(12, G, [
				0,
				1.81,
				0
			], 1.79, 46);
			many(5, (a) => circle(13, [
				0,
				1.34,
				0
			], 1.26, a, 23, .063));
			line(28, H, C, .11, 14);
			hit(43, C, 1.7);
			break;
		case 82:
			line(4, L, B, .11, 21, 1);
			hit(25, B, .91);
			lasso(26, B, L, .34, 31);
			arc(35, B, L, .15, 1.65, .33, .2, 20);
			hit(56, L);
			break;
		case 83:
			for (let j = 0; j < 5; j++) {
				const p = [
					(j - 2) * 1.13,
					.14,
					(j % 2 - .5) * .71
				];
				dust(4 + j * 9, p, [
					0,
					1,
					0
				], 1.36);
				puff(4 + j * 9, p, [
					0,
					0,
					0
				], 1, 3, 16);
			}
			line(44, B, C, .14, 9);
			hit(54, C);
			break;
		case 84:
			arc(4, L, B, 0, 2.6, .4, .12, 32);
			hit(36, B, 1.08);
			many(8, (a) => dust(39, ring(B, a, .83, 1.4), [
				0,
				-1.54,
				0
			], 1.13, 7));
			break;
		case 85:
			many(7, (a, j) => {
				const p = ring(G, a, 1.42);
				rock(3, p, [
					.44,
					.72,
					0
				], .16);
				spiral(5 + j * 3, p, G, 1.29, .21, -1.63, 39, .117, 1, a);
			});
			burst(51, G, .82);
			break;
		case 86:
			both((s) => {
				line(7, [
					-3,
					2.1 + s * 1.82,
					0
				], [
					3,
					2.1 - s * 1.82,
					0
				], .19, 17);
				dust(23, C, [
					1.72,
					0,
					0
				], .84);
				hit(44 + 5 * s, [
					3,
					2.1 - s * 1.82,
					0
				], 1.13);
			});
			break;
		case 87:
			spiral(3, G, H, .4, 1.27, 2.36, 41, .16);
			dust(11, C, [
				0,
				1.74,
				0
			], 1.51, 30);
			many(11, (a, j) => arc(36 + j, H, ring(G, a, 2.69), 1.12 * cos(a), .42, 1.12 * sin(a), .094, 21));
			break;
		case 88:
			arc(7, A, B, .1, .58, .64, .22, 27, 1);
			line(31, G, H, .17, 13);
			hit(42, C, 1.63, [
				1,
				3,
				0
			]);
			many(8, (a) => line(39, C, ring(H, a, 1.51), .052, 19));
			break;
		case 89:
			both((s) => {
				many(7, (a, j) => arc(6 + j, plus(G, .37 * s, 0), [
					s * (1.84 + .23 * j),
					4.47 - .22 * j,
					.2
				], s * .8, .58, .14, .14, 28));
				arc(39, [
					s * 3,
					3.7,
					.12
				], G, -.1, -.66, .3, .31, 22);
			});
			burst(60, G, 1.23);
			break;
		case 90:
			line(3, G, H, .17, 23, 1);
			for (let j = 0; j < 3; j++) path(23 + j * 5, 25, .21, (u) => [
				3.28 * u,
				4.63 - .43 * j + .23 * sin(8 * u),
				.47 * cos(6 * u)
			], 0, 43);
			circle(41, G, 1.86, .02, 15, .17);
			break;
		case 91:
			many(5, (a, j) => circle(5 + j * 5, C, 2.06, a, 28, .067, 1));
			line(47, H, G, .43, 11);
			burst(57, G, 1.38);
			break;
		case 92:
			for (let j = -3; j <= 3; j++) for (let k = -2; k <= 2; k++) circle(3 + 2 * (j + 3), [
				j * .67,
				2.24 + .72 * k,
				.11 * (k % 2)
			], .42, 1.38, 19, .05, 1);
			both((s) => roar(31, C, [
				3.41 * s,
				2.24,
				.21
			], 1.03));
			break;
		case 93:
			wall(4, C, 1.94, 8);
			many(8, (a, j) => line(7 + j, face(C, a, 3.55, -1), face(C, a, .92), .083, 16));
			puff(24, C, [
				0,
				0,
				0
			], 1.32, 4, 26);
			roar(48, C, [
				0,
				1.86,
				3.55
			], 1.8);
			break;
		case 94:
			panel(4, B);
			many(3, (a, j) => arc(7 + j * 3, [
				-3,
				1.45 + j * 1.19,
				0
			], G, .2, .29, .8, .171, 24));
			roar(36, G, R, 1.22);
			zap(55, R, B);
			break;
		case 95:
			spiral(4, G, H, 2.8, .33, 2.21, 36, .26);
			both((s) => spiral(37, H, G, .34, 2.24, 2.04 * s, 25, .16, 0, s * PI * .52));
			burst(60);
			break;
		case 96:
			circle(4, C, 1.19, 1.49, 21, .11);
			many(11, (a) => line(8, face(H, a, 1.83), C, .046, 27));
			roar(35, C, A);
			fissure(51, A, B, 1.33);
			break;
		case 97:
			rock(5, G, [
				0,
				4.51,
				0
			], .39);
			both((s) => {
				zap(19, [
					4 * s,
					3.13,
					0
				], H, 1.15);
				zap(32, [
					3 * s,
					1.13,
					0
				], C, .96);
			});
			zap(44, H, G, 1.55);
			burst(56);
			break;
		case 98:
			both((s) => spiral(4, [
				0,
				2.27 + s * 2.16,
				0
			], C, 2.31, .08, 2 * s, 36, .19));
			line(36, [
				2.77,
				4.32,
				.68
			], [
				-2.77,
				.16,
				.68
			], .27, 15);
			hit(44, C, 1.71);
			break;
		case 99:
			both((s) => {
				panel(2, [
					1.68 * s,
					.12,
					0
				], 4.23);
				many(3, (a, j) => {
					const p = [
						1.62 * s,
						1.13 + j,
						0
					];
					arc(4 + j * 9, [
						-3.4 * s,
						1.36,
						0
					], p, 0, 2.12, -.41, .11, 25);
					hit(29 + j * 9, p, .69);
				});
			});
			line(6, [
				-1.7,
				4.21,
				0
			], [
				1.7,
				4.21,
				0
			], .17, 18, 1);
			burst(55, G, 1.55);
			eddy(52, G, 4.25, 2.2);
			break;
	}
}
//#endregion
export { frontierScore as n, forceStage as t };
