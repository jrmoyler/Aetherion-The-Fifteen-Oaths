"""Clip library for the Aetherion heroes (see anim_forge.py for channel conventions).

Every clip is (duration_s, loop, fn(t) -> pose) plus metadata (contact time for combat clips).
Contact fractions of the clips the runtime already retimes (game/src/three/combat-clips.js
COMBAT_TIMING.authoredContact) are kept exactly, so the existing retiming stays valid.

Discipline styles
  Ninja    : fast, low, bladed. Short anticipations, big hip-led spins and lunges, the blade hand
             trails (drag) then whips through; the off hand counterbalances.
  Sorcerer : grounded, wide base, weight transfer through the legs into the staff hand; the focus
             hand shapes the spell (open palm, claw, push), slower holds, longer follow-through.
"""
import math
from anim_forge import (Keys, P, add, relaxed, guard, gait_clip, strafe_clip, sstep, TAU)

# authored contact fraction for clips the runtime retimes (must equal COMBAT_TIMING.authoredContact)
RETIMED = {'attack_1': 0.35, 'attack_2': 0.35, 'attack_3': 0.38, 'cast_release': 0.40, 'cast_aoe': 0.43,
           'hit': 0.25, 'land': 0.20, 'jump_start': 11 / 14, 'dodge': 0.40}

CLIP_ORDER = ['idle', 'idle_combat', 'walk', 'run', 'sprint', 'strafe_l', 'strafe_r', 'backpedal', 'jump_start', 'jump_loop',
              'land', 'dodge', 'attack_1', 'attack_2', 'attack_3', 'attack_4', 'heavy_slam', 'dash_strike',
              'cast_channel', 'cast_release', 'cast_aoe', 'cast_projectile', 'cast_buff',
              'hit', 'hit_heavy', 'stagger', 'death', 'interact', 'emote_bow', 'sit', 'victory']
NEW_CLIPS = ['attack_4', 'heavy_slam', 'dash_strike', 'cast_projectile', 'cast_buff', 'hit_heavy', 'stagger', 'victory']
LOOPS = {'idle', 'idle_combat', 'walk', 'run', 'sprint', 'strafe_l', 'strafe_r', 'backpedal', 'jump_loop', 'cast_channel', 'sit'}
UNGROUNDED = {'jump_loop', 'death', 'sit'}   # feet may leave the floor / body lies down


def clips(cls, sc):
    """name -> dict(duration, loop, fn, contact (s) or None)."""
    nin = cls == 'ninja'
    R = relaxed(cls, sc)
    G = guard(cls, sc)
    C = {}

    def keyed(name, dur, keys, contact=None, loop=False, **kw):
        k = Keys([(t * dur if t <= 1.0 else t, p) for t, p in keys], dur, loop=loop, **kw)
        C[name] = dict(duration=dur, loop=loop, fn=k, contact=None if contact is None else contact * dur)

    # ------------------------------------------------------------------ idles (breathing, weight shift)
    def idle(t, n=4.0):
        b = math.sin(TAU * t / n * 2)            # ~2 breaths per loop... slow and calm
        w = math.sin(TAU * t / n)                # weight shift L <-> R once per loop
        g = math.sin(TAU * t / n * 3 + 0.7)
        p = dict(R)
        p['hip'] = (0.012 * sc * w, -0.006 * sc - 0.003 * sc * (1 + w * w), 0.0)
        p['hipr'] = (2, 1.5 * w, 2.2 * w)
        p['sp'] = (0.3 * b, -0.8 * w, -1.2 * w)
        p['sp1'] = (1 + 0.8 * b, -0.4 * w, -0.6 * w)
        p['sp2'] = (1 + 1.3 * b, 0, 0)
        p['clavL'] = (1.2 * (b + 1) * 0.5, 0)
        p['clavR'] = (1.2 * (b + 1) * 0.5, 0)
        p['neck'] = (-1 - 0.5 * b, 1.5 * math.sin(TAU * t / n + 1.1), 0.6 * w)
        p['head'] = (1 + 0.4 * g, 3.5 * math.sin(TAU * t / n * 0.5 + 0.4) * (1 if nin else 0.6), 0.8 * w)
        p['armL'] = add({'a': R['armL']}, a=(1.2 * b, 0.8 * b + 1.5 * w, 0))['a']
        p['armR'] = add({'a': R['armR']}, a=(1.2 * b, 0.8 * b - 1.5 * w, 0))['a']
        p['foreL'] = R['foreL'] + 2 * b
        p['foreR'] = R['foreR'] + 2 * b
        p['gripL'] = 0.3 + 0.08 * g
        # weight on the left foot: left knee straighter, right knee soft (contrapposto)
        p['footL'] = R['footL']
        p['footR'] = R['footR']
        p['kneeL'] = 4 + 2 * w
        p['kneeR'] = 6 - 2 * w
        return p
    C['idle'] = dict(duration=4.0, loop=True, fn=idle, contact=None)

    def idle_c(t, n=2.0):
        b = math.sin(TAU * t / n)
        s = math.sin(TAU * t / n * 2 + 0.5)
        p = dict(G)
        bounce = (0.010 if nin else 0.005) * sc
        p['hip'] = add({'h': G['hip']}, h=(0.004 * sc * math.sin(TAU * t / n), -bounce * (1 + b) * 0.5, 0))['h']
        p['hipr'] = add({'h': G['hipr']}, h=(0.8 * b, 2.0 * math.sin(TAU * t / n * 0.5), 0))['h']
        p['sp1'] = add({'h': G['sp1']}, h=(1.4 * b, 0, 0))['h']
        p['sp2'] = add({'h': G['sp2']}, h=(1.6 * b, 0, 0))['h']
        p['clavL'] = add({'h': G['clavL']}, h=(1.0 * b, 0))['h']
        p['clavR'] = add({'h': G['clavR']}, h=(1.0 * b, 0))['h']
        p['armL'] = add({'h': G['armL']}, h=(2 * b, 0, 0))['h']
        p['armR'] = add({'h': G['armR']}, h=(1.5 * b, 0, 0))['h']
        p['handR'] = add({'h': G['handR']}, h=(4 * s if nin else 1.5 * s, 0, 0))['h']
        p['head'] = add({'h': G['head']}, h=(0, 2.5 * math.sin(TAU * t / n * 0.5 + 1.0), 0))['h']
        return p
    C['idle_combat'] = dict(duration=2.0, loop=True, fn=idle_c, contact=None)

    # ------------------------------------------------------------------ locomotion
    for k in ('walk', 'run', 'sprint', 'backpedal'):
        T, fn = gait_clip(k, cls, sc)
        C[k] = dict(duration=T, loop=True, fn=fn, contact=None)
    for k in ('strafe_l', 'strafe_r'):
        T, fn = strafe_clip(k, cls, sc)
        C[k] = dict(duration=T, loop=True, fn=fn, contact=None)

    # ------------------------------------------------------------------ jump
    feet0 = {'footL': (0.01, 0, 0.02 * sc, 0, 6), 'footR': (0.01, 0, -0.02 * sc, 0, 8)}
    crouch = P(R, hip=(0, -0.20 * sc, -0.03 * sc), hipr=(18, 0, 0), sp=(6, 0, 0), sp1=(6, 0, 0), sp2=(4, 0, 0), neck=(-10, 0, 0), head=(-12, 0, 0),
               armL=(-34, 16, 0), armR=(-30, 16, 0), foreL=24, foreR=30, gripL=0.4, **feet0)
    extend = P(R, hip=(0, 0.02 * sc, 0.02 * sc), hipr=(-6, 0, 0), sp=(-4, 0, 0), sp1=(-4, 0, 0), sp2=(-2, 0, 0), head=(-6, 0, 0),
               armL=(150, 18, 0), armR=(140, 18, 0), foreL=24, foreR=30, gripL=0.1,
               footL=(0.01, 0.0, 0.03 * sc, -38, 6), footR=(0.01, 0.0, -0.02 * sc, -42, 8), toeL=34, toeR=38)
    keyed('jump_start', 14 / 30, [(0, P(R, **feet0)), (0.15, P(R, hip=(0, -0.05 * sc, 0), **feet0)), (0.45, crouch), (11 / 14, extend),
                                  (1.0, P(extend, footL=(0.01, 0.06 * sc, 0.06 * sc, -20, 6), footR=(0.01, 0.03 * sc, -0.02 * sc, -30, 8)))],
          contact=11 / 14, lag=0.6)
    air_a = P(R, hip=(0, 0.0, 0), hipr=(4, 0, 0), sp=(2, 0, 0), sp1=(4, 0, 0), head=(-2, 0, 0),
              armL=(70, 40, 0), armR=(60, 42, 0), foreL=40, foreR=40, gripL=0.2,
              footL=(0.01, 0.26 * sc, 0.12 * sc, -10, 6), footR=(0.01, 0.12 * sc, -0.10 * sc, -26, 8), toeL=0, toeR=10, kneeL=8, kneeR=8)
    air_b = add(air_a, armL=(10, 4, 0), armR=(-8, 2, 0), sp1=(2, 0, 0), footL=(0, -0.03 * sc, -0.03 * sc, 0, 0), footR=(0, 0.04 * sc, 0.03 * sc, 0, 0))
    keyed('jump_loop', 0.8, [(0, air_a), (0.5, air_b), (1.0, air_a)], loop=True)
    land_imp = P(crouch, hip=(0, -0.24 * sc, -0.04 * sc), hipr=(22, 0, 0), armL=(50, 34, 0), armR=(45, 34, 0), foreL=40, foreR=40, **feet0)
    keyed('land', 0.40, [(0, P(air_a, footL=(0.01, 0.06 * sc, 0.04 * sc, 8, 6), footR=(0.01, 0.06 * sc, -0.03 * sc, 8, 8))),
                         (0.20, land_imp), (0.45, P(crouch, hip=(0, -0.12 * sc, -0.02 * sc))), (0.75, P(R, hip=(0, -0.03 * sc, 0), **feet0)),
                         (1.0, P(R, **feet0))], contact=0.20, lag=0.8)

    # ------------------------------------------------------------------ dodge (in place; controller moves the body)
    if nin:
        low = P(G, hip=(0, -0.30 * sc, 0.06 * sc), hipr=(34, -6, 0), sp=(14, 0, 0), sp1=(14, 0, 0), sp2=(10, 0, 0), neck=(-18, 0, 0), head=(-20, 0, 0),
                armL=(70, 26, 10), foreL=100, armR=(-18, 34, -10), foreR=60, handR=(-40, 0, 0),
                footL=(0.02 * sc, 0, 0.30 * sc, 0, 10), footR=(-0.02 * sc, 0.02 * sc, -0.30 * sc, -40, 20), toeR=40, kneeL=8, kneeR=10)
        keyed('dodge', 0.55, [(0, G), (0.12, add(G, hip=(0, 0.02 * sc, -0.02 * sc), hipr=(-6, 0, 0))), (0.40, low),
                              (0.62, add(low, hip=(0, 0.05 * sc, 0), hipr=(-6, 0, 0))), (1.0, G)], contact=0.40, lag=0.7)
    else:
        low = P(G, hip=(-0.05 * sc, -0.18 * sc, 0.0), hipr=(16, -20, 8), sp=(8, 6, 0), sp1=(8, 6, 0), sp2=(6, 4, 0), head=(-12, 10, 0),
                armL=(40, 50, 10), foreL=60, armR=(30, 30, -10), foreR=55, gripL=0.0,
                footL=(0.10 * sc, 0, 0.12 * sc, 0, 20), footR=(-0.12 * sc, 0.04 * sc, -0.18 * sc, -30, 30), toeR=30)
        keyed('dodge', 0.55, [(0, G), (0.14, add(G, hip=(0, 0.02 * sc, 0), hipr=(-4, 6, 0))), (0.40, low),
                              (0.65, add(low, hip=(0, 0.06 * sc, 0))), (1.0, G)], contact=0.40, lag=0.7)

    # ------------------------------------------------------------------ attacks
    lagA = {'armR': 0.0, 'foreR': 0.016, 'handR': 0.03}
    if nin:
        # attack_1: horizontal fore-hand slash, right to left, hips lead, blade trails then snaps
        a1_wind = P(G, hip=(0.02 * sc, -0.10 * sc, -0.04 * sc), hipr=(6, -42, 2), sp=(4, -12, 0), sp1=(5, -12, 0), sp2=(4, -10, 0), head=(-8, 30, 0),
                    armR=(55, 80, 35), foreR=95, handR=(-15, 20, 30), armL=(70, 12, 10), foreL=80, handL=(0, 0, -10))
        a1_hit = P(G, hip=(-0.01 * sc, -0.12 * sc, 0.08 * sc), hipr=(10, 18, -3), sp=(6, 12, 0), sp1=(6, 14, 0), sp2=(4, 12, 0), head=(-8, -8, 0),
                   armR=(85, 20, -20), foreR=15, handR=(-10, 0, -15), armL=(20, 30, 0), foreL=60, gripL=0.7,
                   footL=(0.03 * sc, 0, 0.26 * sc, 0, 20), footR=(-0.04 * sc, 0, -0.16 * sc, -10, 30), toeR=10)
        a1_thru = P(a1_hit, hipr=(10, 34, -3), sp1=(6, 22, 0), sp2=(5, 20, 0), armR=(70, -25, -40), foreR=30, handR=(-20, 0, -35), head=(-8, -14, 0))
        keyed('attack_1', 0.66, [(0, G), (0.20, a1_wind), (0.35, a1_hit), (0.52, a1_thru), (0.75, add(a1_thru, armR=(-15, 15, 10), foreR=25, hipr=(0, -8, 0))),
                                 (1.0, G)], contact=0.35, lag_over=lagA)
        # attack_2: backhand horizontal cut, left to right. The blade hand is driven by IK along a
        # flat arc (cross-body load at the left hip -> extended right-front at contact -> wrapped behind)
        ikw = (-0.36, -0.30, 0.20, 0.3, -1.0, 0.0)
        ikc = (0.20, -0.10, 0.50, 0.2, -1.0, -0.4)
        ikf = (0.30, -0.12, 0.42, 0.0, -1.0, -0.5)
        a2_wind = P(G, hip=(0.01 * sc, -0.13 * sc, -0.02 * sc), hipr=(10, 18, 0), sp=(6, 8, 0), sp1=(6, 8, 0), sp2=(5, 8, 0), head=(-10, -12, 0),
                    ikR=ikw + (1.0,), handR=(10, 20, -30), armL=(40, 40, 0), foreL=70)
        a2_hit = P(G, hip=(-0.01 * sc, -0.12 * sc, 0.07 * sc), hipr=(6, -24, 2), sp=(2, -10, 0), sp1=(2, -12, 0), sp2=(2, -10, 0), head=(-8, 12, 0),
                   ikR=ikc + (1.0,), handR=(-60, -10, -20), armL=(10, 45, 0), foreL=40, gripL=0.7,
                   footL=(0.08 * sc, 0, 0.26 * sc, 0, 26), footR=(0.08 * sc, 0, -0.18 * sc, -14, 40), toeR=14)
        a2_thru = P(a2_hit, hipr=(4, -30, 2), sp1=(2, -14, 0), sp2=(2, -12, 0), ikR=ikf + (1.0,), handR=(-20, -10, -10))
        keyed('attack_2', 0.66, [(0, P(G, ikR=ikw + (0.0,))), (0.20, a2_wind), (0.35, a2_hit), (0.50, a2_thru),
                                 (0.74, add(P(a2_thru, ikR=ikf + (0.5,)), hipr=(0, 10, 0))), (1.0, P(G, ikR=ikf + (0.0,)))],
              contact=0.35, lag_over=lagA)
        # attack_3: leaping overhead cut, both hands over the head, body folds into the impact
        a3_up = P(G, hip=(0, 0.04 * sc, 0.0), hipr=(-10, -6, 0), sp=(-8, 0, 0), sp1=(-10, -6, 0), sp2=(-8, -4, 0), head=(4, 0, 0),
                  armR=(175, 22, 0), foreR=60, handR=(-50, 0, 0), armL=(160, 16, 0), foreL=70, handL=(20, 0, 0), gripL=0.6,
                  footL=(0.02 * sc, 0.10 * sc, 0.14 * sc, -20, 10), footR=(-0.04 * sc, 0.0, -0.18 * sc, -40, 25), toeR=40)
        a3_hit = P(G, hip=(0, -0.24 * sc, 0.10 * sc), hipr=(26, 0, 0), sp=(14, 0, 0), sp1=(16, 4, 0), sp2=(12, 4, 0), head=(-16, 0, 0),
                   armR=(62, 10, 0), foreR=8, handR=(25, 0, 0), armL=(48, 26, 0), foreL=60, gripL=0.8,
                   footL=(0.03 * sc, 0, 0.34 * sc, 0, 14), footR=(-0.04 * sc, 0, -0.26 * sc, -24, 25), toeR=24, kneeL=10)
        keyed('attack_3', 29 / 30, [(0, G), (0.14, add(G, hip=(0, -0.05 * sc, -0.02 * sc), hipr=(8, 0, 0))), (0.28, a3_up), (0.38, a3_hit),
                                    (0.52, add(a3_hit, hip=(0, -0.02 * sc, 0), armR=(-8, 0, 0), sp1=(3, 0, 0))), (0.72, add(a3_hit, hip=(0, 0.05 * sc, -0.04 * sc), armR=(-10, 0, 0), hipr=(-10, 0, 0))),
                                    (1.0, G)], contact=0.38, lag_over=lagA)
        # attack_4 (finisher): full 360 spin cut -> planted lunge thrust. Spin is hip-led.
        s1 = P(G, hip=(0, -0.12 * sc, 0), hipr=(6, -60, 0), sp1=(4, -20, 0), sp2=(4, -16, 0), head=(-6, 50, 0),
               armR=(70, 85, 20), foreR=60, handR=(-10, 10, 10), armL=(40, 50, 0), foreL=60)
        s2 = P(G, hip=(0, -0.10 * sc, 0.02 * sc), hipr=(6, -200, 0), sp1=(6, -10, 0), sp2=(4, -10, 0), head=(-6, 30, 0),
               armR=(80, 90, 0), foreR=10, handR=(-10, 0, -20), armL=(20, 70, 0), foreL=30,
               footL=(0.0, 0.0, 0.10 * sc, 0, -160), footR=(0.0, 0.04 * sc, -0.10 * sc, -20, -150), toeR=20)
        s3 = P(G, hip=(0, -0.14 * sc, 0.02 * sc), hipr=(6, -340, 0), sp1=(6, 10, 0), sp2=(4, 8, 0), head=(-8, 0, 0),
               armR=(80, 40, -20), foreR=15, handR=(-10, 0, -30), armL=(30, 40, 0), foreL=50,
               footL=(0.02 * sc, 0, 0.17 * sc, 0, -342), footR=(-0.04 * sc, 0, -0.20 * sc, 0, -326))
        lunge = P(G, hip=(0, -0.26 * sc, 0.16 * sc), hipr=(18, -368, 0), sp=(10, 0, 0), sp1=(10, 4, 0), sp2=(8, 4, 0), head=(-14, 0, 0),
                  armR=(92, 8, -80), foreR=4, handR=(0, 0, -60), armL=(-30, 40, 0), foreL=20, gripL=0.0,
                  footL=(0.03 * sc, 0, 0.42 * sc, 0, -345), footR=(-0.05 * sc, 0, -0.30 * sc, -30, -330), toeR=30, kneeL=8)
        keyed('attack_4', 1.0, [(0, G), (0.10, P(G, hip=(0, -0.14 * sc, -0.02 * sc), hipr=(10, 10, 0), armR=(50, 40, 0), foreR=100, head=(-8, -10, 0))),
                                (0.22, s1), (0.32, s2), (0.42, s3), (0.52, P(lunge, armR=(60, 10, -60), foreR=80, hip=(0, -0.2 * sc, 0.06 * sc))), (0.58, lunge),
                                (0.74, add(lunge, hip=(0, 0.02 * sc, 0), armR=(-6, 0, 0))), (1.0, P(G, hipr=(8, -382, 0), footL=(0.03 * sc, 0, 0.17 * sc, 0, -342), footR=(-0.04 * sc, 0, -0.20 * sc, 0, -326)))],
              contact=0.58, lag_over=lagA)
    else:
        # attack_1: staff jab, weight onto the front foot, focus hand pulls back (counter)
        a1_wind = P(G, hip=(0, -0.06 * sc, -0.06 * sc), hipr=(0, -20, 0), sp=(-2, -10, 0), sp1=(-4, -10, 0), sp2=(-2, -8, 0), head=(-4, 16, 0),
                    armR=(30, 20, -10), foreR=110, handR=(10, 0, 0), armL=(50, 30, 0), foreL=70)
        a1_hit = P(G, hip=(0, -0.08 * sc, 0.08 * sc), hipr=(8, 12, 0), sp=(4, 6, 0), sp1=(6, 8, 0), sp2=(4, 6, 0), head=(-6, -6, 0),
                   armR=(92, 10, 0), foreR=8, handR=(-60, 0, 0), armL=(15, 25, 0), foreL=90, gripL=0.8,
                   footL=(0.03 * sc, 0, 0.20 * sc, 0, 14), footR=(-0.03 * sc, 0, -0.14 * sc, -8, 26), toeR=8)
        keyed('attack_1', 0.70, [(0, G), (0.22, a1_wind), (0.35, a1_hit), (0.55, add(a1_hit, armR=(-6, 0, 0), foreR=12)), (1.0, G)], contact=0.35, lag_over=lagA)
        # attack_2: off-hand palm strike, hips rotate through, staff hand swings back
        a2_wind = P(G, hipr=(0, 20, 0), sp1=(0, 14, 0), sp2=(0, 12, 0), armL=(60, 60, 20), foreL=120, handL=(40, 0, 0), gripL=0.2, head=(-4, -10, 0))
        a2_hit = P(G, hip=(0, -0.07 * sc, 0.06 * sc), hipr=(6, -18, 0), sp1=(6, -14, 0), sp2=(6, -12, 0), head=(-6, 6, 0),
                   armL=(92, 12, 0), foreL=5, handL=(-70, 0, 0), gripL=0.0, thumbL=0.0, armR=(15, 30, 0), foreR=50,
                   footL=(0.03 * sc, 0, 0.20 * sc, 0, 14), footR=(-0.03 * sc, 0, -0.15 * sc, -6, 26))
        keyed('attack_2', 0.70, [(0, G), (0.22, a2_wind), (0.35, a2_hit), (0.58, add(a2_hit, armL=(-6, 0, 0), foreL=15)), (1.0, G)], contact=0.35, lag_over={'armL': 0, 'foreL': 0.016, 'handL': 0.03})
        # attack_3: two-handed overhead staff smash
        a3_up = P(G, hip=(0, 0.02 * sc, -0.02 * sc), sp=(-6, 0, 0), sp1=(-10, 0, 0), sp2=(-8, 0, 0), head=(-6, 0, 0), hipr=(-4, -4, 0),
                  armR=(165, 20, 0), foreR=40, armL=(160, 25, 0), foreL=50, gripL=0.8,
                  footL=(0.03 * sc, 0, 0.13 * sc, 0, 14), footR=(-0.03 * sc, 0, -0.15 * sc, -16, 26), toeR=16)
        a3_hit = P(G, hip=(0, -0.20 * sc, 0.06 * sc), hipr=(20, 0, 0), sp=(14, 0, 0), sp1=(16, 0, 0), sp2=(10, 0, 0), head=(-16, 0, 0),
                   armR=(70, 12, 0), foreR=25, handR=(60, 0, 0), armL=(65, 18, 0), foreL=40, gripL=0.9,
                   footL=(0.04 * sc, 0, 0.24 * sc, 0, 14), footR=(-0.04 * sc, 0, -0.18 * sc, -10, 26), toeR=10, kneeL=10)
        keyed('attack_3', 29 / 30, [(0, G), (0.18, add(G, hip=(0, -0.04 * sc, 0), hipr=(6, 0, 0))), (0.30, a3_up), (0.38, a3_hit),
                                    (0.56, add(a3_hit, hip=(0, -0.02 * sc, 0))), (0.75, add(a3_hit, hip=(0, 0.06 * sc, -0.03 * sc), hipr=(-10, 0, 0))), (1.0, G)],
              contact=0.38, lag_over=lagA)
        # attack_4 (finisher): staff whirl overhead then a sweeping ground strike
        w1 = P(G, hipr=(0, -30, 0), sp1=(-4, -10, 0), sp2=(-4, -8, 0), armR=(150, 60, 40), foreR=30, armL=(140, 40, 0), foreL=60, head=(-4, 10, 0))
        w2 = P(G, hipr=(0, 30, 0), sp1=(-4, 10, 0), sp2=(-4, 8, 0), armR=(160, 30, -60), foreR=30, armL=(150, 30, 0), foreL=50, head=(-4, -10, 0))
        sweep = P(G, hip=(0, -0.26 * sc, 0.10 * sc), hipr=(22, -30, 4), sp=(12, -10, 0), sp1=(14, -12, 0), sp2=(10, -10, 0), head=(-14, 14, 0),
                  armR=(55, -10, -20), foreR=10, armL=(40, 30, 0), foreL=40, gripL=0.9,
                  footL=(0.04 * sc, 0, 0.30 * sc, 0, 20), footR=(-0.05 * sc, 0, -0.22 * sc, -20, 30), toeR=20, kneeL=12)
        keyed('attack_4', 1.0, [(0, G), (0.14, w1), (0.30, w2), (0.42, P(w1, hip=(0, 0.02 * sc, 0), hipr=(-6, -40, 0))), (0.56, sweep),
                                (0.72, add(sweep, hipr=(0, -12, 0), armR=(0, -15, 0))), (1.0, G)], contact=0.56, lag_over=lagA)

    # heavy_slam: big two-handed jump slam (both disciplines), long anticipation, held impact
    hs_load = P(G, hip=(0, -0.22 * sc, -0.06 * sc), hipr=(24, 0, 0), sp=(10, 0, 0), sp1=(8, 0, 0), sp2=(4, 0, 0), head=(-14, 0, 0),
                armR=(-30, 30, 0), foreR=40, armL=(-30, 30, 0), foreL=40,
                footL=(0.06 * sc, 0, 0.12 * sc, 0, 14), footR=(-0.06 * sc, 0, -0.12 * sc, 0, 20))
    hs_top = P(G, hip=(0, 0.06 * sc, 0.02 * sc), hipr=(-12, 0, 0), sp=(-8, 0, 0), sp1=(-12, 0, 0), sp2=(-10, 0, 0), head=(-2, 0, 0),
               armR=(178, 16, 0), foreR=50, armL=(172, 16, 0), foreL=60, gripL=0.9,
               footL=(0.06 * sc, 0.16 * sc, 0.16 * sc, -20, 14), footR=(-0.06 * sc, 0.10 * sc, -0.08 * sc, -30, 20), toeR=20)
    hs_hit = P(G, hip=(0, -0.34 * sc, 0.10 * sc), hipr=(30, 0, 0), sp=(16, 0, 0), sp1=(18, 0, 0), sp2=(12, 0, 0), head=(-20, 0, 0),
               armR=(55, 12, 0), foreR=10, handR=(-45, 0, 0), armL=(52, 16, 0), foreL=20, gripL=0.95,
               footL=(0.10 * sc, 0, 0.26 * sc, 0, 20), footR=(-0.10 * sc, 0, -0.22 * sc, -16, 28), toeR=16, kneeL=14, kneeR=14)
    keyed('heavy_slam', 1.30, [(0, G), (0.22, hs_load), (0.40, hs_top), (0.50, hs_hit), (0.66, add(hs_hit, hip=(0, -0.02 * sc, 0))),
                               (0.82, add(hs_hit, hip=(0, 0.08 * sc, -0.04 * sc), hipr=(-14, 0, 0), armR=(-20, 0, 0), armL=(-20, 0, 0))), (1.0, G)],
          contact=0.50, lag=1.2)
    # dash_strike: explosive low lunge with a forward cut (ninja) / staff thrust (sorcerer)
    ds_set = P(G, hip=(0, -0.18 * sc, -0.06 * sc), hipr=(14, -20, 0), sp1=(6, -10, 0), sp2=(6, -8, 0), head=(-10, 14, 0),
               armR=(30, 60, 30) if nin else (30, 20, 0), foreR=100, armL=(60, 30, 0), foreL=80)
    ds_hit = P(G, hip=(0, -0.30 * sc, 0.22 * sc), hipr=(28, 14, 0), sp=(10, 6, 0), sp1=(12, 8, 0), sp2=(8, 6, 0), head=(-18, -6, 0),
               armR=(90, -10, -50) if nin else (95, 6, 0), foreR=6, handR=(-6, 0, -30) if nin else (-12, 0, 0),
               armL=(-40, 40, 0), foreL=30, gripL=0.0,
               footL=(0.03 * sc, 0, 0.44 * sc, 0, 10), footR=(-0.05 * sc, 0.03 * sc, -0.34 * sc, -46, 25), toeR=46, kneeL=6)
    keyed('dash_strike', 0.80, [(0, G), (0.18, ds_set), (0.40, ds_hit), (0.58, add(ds_hit, hip=(0, 0.02 * sc, -0.02 * sc), armR=(-10, 0, 0))), (1.0, G)],
          contact=0.40, lag_over=lagA)

    # ------------------------------------------------------------------ casts
    if nin:
        chp = P(G, armL=(68, 6, 40), foreL=118, handL=(10, 0, -10), gripL=0.0, thumbL=0.1, armR=(52, 8, -20), foreR=110, handR=(-50, 0, 0),
                sp1=(6, 0, 0), sp2=(5, 0, 0), head=(6, 0, 0), hip=(0, -0.11 * sc, -0.02 * sc))
    else:
        chp = P(G, armR=(62, 16, 0), foreR=70, handR=(-12, 0, 0), armL=(78, 22, 30), foreL=30, handL=(-62, 0, 0), gripL=0.25, thumbL=0.1,
                sp1=(-3, 0, 0), sp2=(-2, 0, 0), head=(-4, 0, 0))

    def channel(t, n=1.2):
        w = math.sin(TAU * t / n)
        j = math.sin(TAU * t / n * 5)
        p = dict(chp)
        p['sp1'] = add({'x': chp['sp1']}, x=(0.8 * w, 0, 0))['x']
        p['sp2'] = add({'x': chp['sp2']}, x=(1.2 * w, 0, 0))['x']
        p['armL'] = add({'x': chp['armL']}, x=(1.2 * j, 1.0 * w, 0))['x']
        p['armR'] = add({'x': chp['armR']}, x=(-0.8 * j, 0, 0))['x']
        p['handL'] = add({'x': chp['handL']}, x=(3 * j, 2 * w, 0))['x']
        p['gripL'] = chp['gripL'] + 0.08 * (1 + w)
        p['hip'] = add({'x': chp['hip']}, x=(0, -0.006 * sc * (1 + w), 0))['x']
        p['head'] = add({'x': chp['head']}, x=(0.8 * w, 1.2 * math.sin(TAU * t / n * 0.5), 0))['x']
        return p
    C['cast_channel'] = dict(duration=1.2, loop=True, fn=channel, contact=None)

    push = P(G, armL=(90, 12, 0), foreL=4, handL=(-62, 0, 0), gripL=0.0, thumbL=0.0, armR=(86, 14, 0) if nin else (60, 14, 0), foreR=10 if nin else 40,
             handR=(-30, 0, 0), sp=(4, 0, 0), sp1=(8, 0, 0), sp2=(6, 0, 0), hip=(0, -0.08 * sc, 0.06 * sc), head=(-6, 0, 0),
             footL=(0.03 * sc, 0, 0.22 * sc, 0, 16), footR=(-0.04 * sc, 0, -0.16 * sc, -10, 28), toeR=10)
    gather = add(chp, sp1=(-8, 0, 0), sp2=(-6, 0, 0), armL=(-20, 6, 0), armR=(-20, 6, 0), foreL=20, hip=(0, 0.0, -0.04 * sc), gripL=0.5)
    keyed('cast_release', 0.66, [(0, chp), (0.22, gather), (0.40, push), (0.58, add(push, armL=(-4, 0, 0), sp1=(-2, 0, 0), foreL=8)), (1.0, G)], contact=0.40)
    up = P(G, armL=(168, 30, 0), foreL=20, armR=(165, 30, 0), foreR=24, sp=(-6, 0, 0), sp1=(-8, 0, 0), sp2=(-6, 0, 0), head=(-12, 0, 0),
           hip=(0, 0.03 * sc, 0), gripL=0.0, footL=(0.04 * sc, 0, 0.13 * sc, 0, 16), footR=(-0.04 * sc, 0, -0.15 * sc, -10, 26), toeR=10)
    slam = P(G, hip=(0, -0.28 * sc, 0.04 * sc), hipr=(22, 0, 0), sp=(14, 0, 0), sp1=(14, 0, 0), sp2=(10, 0, 0), head=(-20, 0, 0),
             armL=(58, 36, 0), foreL=10, handL=(-70, 0, 0), armR=(58, 36, 0), foreR=14, handR=(-50, 0, 0), gripL=0.0, thumbL=0.0,
             footL=(0.08 * sc, 0, 0.22 * sc, 0, 20), footR=(-0.08 * sc, 0, -0.18 * sc, -6, 28), kneeL=14, kneeR=14)
    keyed('cast_aoe', 1.0, [(0, G), (0.12, add(G, hip=(0, -0.06 * sc, 0), hipr=(8, 0, 0), armL=(-20, 10, 0), armR=(-20, 10, 0))), (0.33, up), (0.43, slam),
                            (0.62, add(slam, hip=(0, 0.02 * sc, 0))), (1.0, G)], contact=0.43)
    # cast_projectile: overhand throw with the focus (left) hand on IK: wrist cocked behind the ear,
    # hips and chest open first, the hand whips through last and finishes low across the body
    ikb = (0.10, 0.22, -0.18, 0.7, 0.1, -0.5)
    ikr = (-0.02, 0.12, 0.56, 0.4, -0.7, 0.0)
    ikt = (-0.20, -0.22, 0.42, 0.5, -0.8, 0.0)
    pj_back = P(G, hip=(0, -0.09 * sc, -0.03 * sc), hipr=(2, -38, 0), sp=(-2, -10, 0), sp1=(-4, -14, 0), sp2=(-4, -10, 0), head=(-4, 30, 0),
                ikL=ikb + (1.0,), handL=(30, 0, 0), gripL=0.5, armR=(50, 30, 0), foreR=60,
                footL=(0.06 * sc, 0, 0.15 * sc, 0, 22), footR=(0.08 * sc, 0, -0.18 * sc, 0, 40))
    pj_rel = P(G, hip=(0, -0.08 * sc, 0.09 * sc), hipr=(8, 16, 0), sp=(4, 8, 0), sp1=(8, 10, 0), sp2=(6, 10, 0), head=(-8, -10, 0),
               ikL=ikr + (1.0,), handL=(-40, 0, 0), gripL=0.0, thumbL=0.0, armR=(10, 30, 0), foreR=60,
               footL=(0.07 * sc, 0, 0.26 * sc, 0, 22), footR=(0.08 * sc, 0, -0.16 * sc, -16, 40), toeR=16)
    pj_thru = P(pj_rel, hipr=(10, 24, 0), sp1=(10, 14, 0), ikL=ikt + (1.0,), handL=(-20, 0, 0))
    keyed('cast_projectile', 0.70, [(0, P(G, ikL=ikb + (0.0,))), (0.26, pj_back), (0.40, pj_rel), (0.56, pj_thru),
                                    (0.80, P(add(pj_thru, hipr=(-4, -10, 0)), ikL=ikt + (0.4,))), (1.0, P(G, ikL=ikt + (0.0,)))],
          contact=0.40, lag_over={'ikL': 0.0, 'handL': 0.03})
    # cast_buff: draw energy in to the chest, then open and rise (self-empowerment)
    bf_in = P(R, hip=(0, -0.08 * sc, 0), hipr=(6, 0, 0), sp=(6, 0, 0), sp1=(8, 0, 0), sp2=(8, 0, 0), head=(10, 0, 0),
              armL=(50, -8, 30), foreL=130, handL=(10, 0, -40), armR=(50, -8, 30) if not nin else (40, 10, 0), foreR=130 if not nin else 100,
              gripL=0.7, footL=(0.06 * sc, 0, 0.04 * sc, 0, 14), footR=(-0.06 * sc, 0, -0.04 * sc, 0, 16))
    bf_out = P(R, hip=(0, 0.02 * sc, 0), hipr=(-6, 0, 0), sp=(-6, 0, 0), sp1=(-8, 0, 0), sp2=(-8, 0, 0), head=(-14, 0, 0),
               armL=(70, 70, 0), foreL=14, handL=(-20, 0, 0), armR=(70, 70, 0), foreR=20, handR=(-20, 0, 0), gripL=0.0, thumbL=0.0,
               footL=(0.06 * sc, 0, 0.04 * sc, 0, 14), footR=(-0.06 * sc, 0, -0.04 * sc, 0, 16), clavL=(6, 0), clavR=(6, 0))
    keyed('cast_buff', 1.10, [(0, G), (0.25, bf_in), (0.40, add(bf_in, sp1=(3, 0, 0), hip=(0, -0.02 * sc, 0))), (0.52, bf_out),
                              (0.72, add(bf_out, armL=(-10, -6, 0), armR=(-10, -6, 0))), (1.0, G)], contact=0.52, lag=1.2)

    # ------------------------------------------------------------------ reactions
    hitp = P(G, hip=(0, -0.10 * sc, -0.06 * sc), hipr=(-6, 8, -4), sp=(-8, 6, 0), sp1=(-12, 8, 4), sp2=(-10, 6, 0), neck=(-10, 0, 0), head=(-16, 12, 6),
             armL=(30, 42, 0), foreL=70, armR=(30, 36, 0) if nin else (20, 30, 0), foreR=60)
    keyed('hit', 0.5, [(0, G), (0.25, hitp), (0.50, add(hitp, sp1=(8, -2, 0), head=(10, -4, 0))), (1.0, G)], contact=0.25, lag=0.7)
    hh = P(G, hip=(0, -0.14 * sc, -0.14 * sc), hipr=(-14, 16, -8), sp=(-12, 10, 0), sp1=(-16, 10, 6), sp2=(-14, 8, 0), neck=(-12, 0, 0), head=(-22, 16, 8),
           armL=(50, 60, 0), foreL=40, armR=(40, 50, 0), foreR=40, gripL=0.0,
           footL=(0.03 * sc, 0.06 * sc, 0.02 * sc, -10, 18), footR=(-0.04 * sc, 0, -0.24 * sc, 0, 34))
    keyed('hit_heavy', 0.9, [(0, G), (0.12, hh), (0.30, P(hh, footL=(0.03 * sc, 0, -0.06 * sc, 6, 18))),
                             (0.50, add(hh, sp1=(10, -4, 0), head=(12, -6, 0), hip=(0, 0.02 * sc, 0.04 * sc))), (1.0, G)], contact=0.12, lag=0.8)
    st1 = P(R, hip=(0.04 * sc, -0.12 * sc, -0.10 * sc), hipr=(-8, 10, -10), sp=(-6, 4, -6), sp1=(-8, 6, -8), sp2=(-6, 4, -4), head=(-10, 14, -8),
            armL=(20, 60, 0), foreL=30, armR=(30, 45, 0), foreR=40, gripL=0.0,
            footL=(0.0, 0.0, 0.04 * sc, 0, 10), footR=(-0.04 * sc, 0.08 * sc, -0.14 * sc, -10, 30))
    st2 = P(R, hip=(-0.05 * sc, -0.16 * sc, -0.16 * sc), hipr=(4, -6, 8), sp=(8, -4, 4), sp1=(10, -4, 4), sp2=(8, -4, 0), head=(-4, -10, 6),
            armL=(-10, 40, 0), foreL=50, armR=(10, 40, 0), foreR=50,
            footL=(0.02 * sc, 0.0, -0.10 * sc, 0, 10), footR=(-0.04 * sc, 0, -0.30 * sc, 0, 30), kneeL=8, kneeR=8)
    keyed('stagger', 1.4, [(0, G), (0.10, st1), (0.28, P(st1, footR=(-0.04 * sc, 0, -0.30 * sc, 0, 30))), (0.44, st2),
                           (0.62, add(st2, hip=(0, 0.04 * sc, 0), sp1=(-6, 0, 0))), (0.80, add(R, hip=(0, -0.04 * sc, -0.04 * sc))), (1.0, G)], contact=0.10)
    dz = 0.80 * sc  # hips drop to the floor
    d_keys = [(0, G), (0.08, hitp),
              (0.30, P(R, hip=(0, -0.36 * sc, -0.08 * sc), hipr=(10, 14, 6), sp=(-12, 0, 0), sp1=(-12, 0, 0), head=(-22, 12, 0),
                       armL=(40, 50, 0), armR=(60, 50, 0), foreL=40, foreR=30, gripL=0.4,
                       footL=(0.02 * sc, 0, 0.10 * sc, 0, 20), footR=(-0.03 * sc, 0, -0.10 * sc, 0, 24), kneeL=20, kneeR=20)),
              (0.50, P(R, hip=(0, -(dz - 0.17 * sc), -0.24 * sc), hipr=(-72, 12, 6), sp=(-6, 0, 0), sp1=(-4, 0, 0), neck=(6, 0, 0), head=(10, 25, 0),
                       armL=(40, 80, 0), foreL=20, armR=(20, 75, 0), foreR=30,
                       footL=(0.04 * sc, 0.02 * sc, 0.30 * sc, 20, 30), footR=(-0.02 * sc, 0.02 * sc, 0.16 * sc, 24, 30), kneeL=20, kneeR=24)),
              (0.62, P(R, hip=(0, -(dz - 0.13 * sc), -0.26 * sc), hipr=(-88, 12, 6), sp=(2, 0, 0), sp1=(2, 0, 0), neck=(8, 0, 0), head=(14, 35, 0),
                       armL=(30, 85, 0), foreL=15, armR=(10, 80, 0), foreR=25, gripL=0.5,
                       footL=(0.06 * sc, 0.03 * sc, 0.60 * sc, 40, 30), footR=(0.0, 0.03 * sc, 0.56 * sc, 44, 30), kneeL=6, kneeR=8)),
              (0.70, P(R, hip=(0, -(dz - 0.12 * sc), -0.26 * sc), hipr=(-90, 12, 6), sp=(3, 0, 0), sp1=(3, 0, 0), neck=(9, 0, 0), head=(15, 37, 0),
                       armL=(30, 86, 0), foreL=14, armR=(10, 81, 0), foreR=24, gripL=0.45,
                       footL=(0.06 * sc, 0.03 * sc, 0.62 * sc, 42, 30), footR=(0.0, 0.03 * sc, 0.58 * sc, 46, 30), kneeL=6, kneeR=8)),
              (1.0, P(R, hip=(0, -(dz - 0.12 * sc), -0.26 * sc), hipr=(-90, 12, 6), sp=(3, 0, 0), sp1=(3, 0, 0), neck=(10, 0, 0), head=(16, 40, 0),
                      armL=(30, 88, 0), foreL=12, armR=(10, 84, 0), foreR=22, gripL=0.4,
                      footL=(0.06 * sc, 0.03 * sc, 0.62 * sc, 42, 30), footR=(0.0, 0.03 * sc, 0.58 * sc, 46, 30), kneeL=6, kneeR=8))]
    keyed('death', 1.8, d_keys, contact=0.08 * 1.0, lag=1.0)

    # ------------------------------------------------------------------ social
    reach = P(R, hip=(0, -0.12 * sc, 0.02 * sc), hipr=(18, 0, 0), sp=(12, 0, 0), sp1=(10, 0, 0), head=(-6, 0, 0),
              armR=(80, 10, 0), foreR=15, handR=(-20, 0, 0), gripR=0.0,
              footL=(0.02 * sc, 0, 0.10 * sc, 0, 8), footR=(0.0, 0, -0.08 * sc, 0, 12), kneeL=8, kneeR=8)
    keyed('interact', 1.1, [(0, R), (0.32, reach), (0.44, P(reach, handR=(20, 0, 0), foreR=25, gripR=0.8)), (0.60, P(reach, gripR=0.8)), (1.0, R)])
    bow = P(R, hip=(0, -0.01 * sc, -0.05 * sc), hipr=(28, 0, 0), sp=(14, 0, 0), sp1=(10, 0, 0), sp2=(6, 0, 0), neck=(8, 0, 0), head=(10, 0, 0),
            armL=(40, -2, 0), foreL=95, armR=(40, -2, 0), foreR=95, handL=(0, 0, -30), handR=(0, 0, -30), gripL=0.0,
            footL=(0.0, 0, 0.0, 0, 4), footR=(0.0, 0, 0.0, 0, 4))
    keyed('emote_bow', 1.6, [(0, R), (0.16, P(R, armL=(30, 0, 0), foreL=80, armR=(30, 0, 0), foreR=80, footL=(0.0, 0, 0.0, 0, 4), footR=(0.0, 0, 0.0, 0, 4))),
                             (0.38, bow), (0.62, add(bow, hipr=(2, 0, 0))), (1.0, R)], lag=1.3)
    sitp = P(R, hip=(0, -(0.64 * sc), -0.12 * sc), hipr=(-6, 0, 0), sp=(8, 0, 0), sp1=(6, 0, 0), sp2=(4, 0, 0), head=(-6, 0, 0),
             armL=(30, 8, 0), foreL=45, armR=(30, 8, 0), foreR=45, handL=(-20, 0, 0), handR=(-20, 0, 0), gripL=0.2,
             footL=(-0.12 * sc, 0.0, 0.26 * sc, 0, 40), footR=(-0.12 * sc, 0.0, 0.20 * sc, 0, 40), kneeL=50, kneeR=50)

    def sit(t, n=3.0):
        b = math.sin(TAU * t / n)
        p = dict(sitp)
        p['sp1'] = add({'x': sitp['sp1']}, x=(1.2 * b, 0, 0))['x']
        p['sp2'] = add({'x': sitp['sp2']}, x=(1.2 * b, 0, 0))['x']
        p['head'] = add({'x': sitp['head']}, x=(0, 4 * math.sin(TAU * t / n * 0.5), 0))['x']
        p['clavL'] = (0.8 * b, 0)
        p['clavR'] = (0.8 * b, 0)
        return p
    C['sit'] = dict(duration=3.0, loop=True, fn=sit, contact=None)
    # victory: settle, then a discipline flourish ending in a held pose
    if nin:
        v1 = P(G, hipr=(4, -30, 0), armR=(70, 90, 40), foreR=40, handR=(-10, 0, 40), head=(-6, 20, 0))
        v2 = P(R, hip=(0, -0.02 * sc, 0), hipr=(-2, 10, 0), sp1=(-4, 4, 0), sp2=(-4, 4, 0), head=(-10, -6, 0),
               armR=(170, 20, 30), foreR=10, handR=(10, 0, 0), armL=(10, 20, 0), foreL=95, handL=(40, 0, 0), gripL=0.9,
               footL=(0.03 * sc, 0, 0.06 * sc, 0, 14), footR=(-0.03 * sc, 0, -0.06 * sc, 0, 20))
    else:
        v1 = P(G, armR=(90, 20, 0), foreR=40, armL=(80, 30, 30), foreL=40, head=(-8, 0, 0))
        v2 = P(R, hip=(0, -0.01 * sc, 0), hipr=(-4, 0, 0), sp1=(-6, 0, 0), sp2=(-6, 0, 0), head=(-14, 0, 0),
               armR=(150, 25, 0), foreR=30, armL=(60, 60, 0), foreL=20, handL=(-40, 0, 0), gripL=0.0, thumbL=0.0,
               footL=(0.04 * sc, 0, 0.04 * sc, 0, 14), footR=(-0.04 * sc, 0, -0.06 * sc, 0, 20))
    keyed('victory', 2.2, [(0, G), (0.15, v1), (0.36, add(v1, hipr=(0, 40, 0), armR=(10, -40, -20))), (0.52, v2),
                           (0.62, add(v2, armR=(4, 0, 0), sp1=(-1, 0, 0))), (1.0, add(v2, armR=(2, 0, 0)))], lag=1.2)
    return C
