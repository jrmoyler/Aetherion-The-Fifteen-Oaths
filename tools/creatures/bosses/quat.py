"""Quaternions as [..., 4] arrays, x y z w, as glTF stores them."""
import numpy as np


def mul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0)
    bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)


def inv(q):
    return np.asarray(q, float) * [-1, -1, -1, 1]


def unit(q):
    return q / np.maximum(1e-12, np.linalg.norm(q, axis=-1, keepdims=True))


def rotate(q, v):
    q, v = np.broadcast_arrays(np.asarray(q, float), np.concatenate([np.asarray(v, float), np.zeros(np.shape(v)[:-1] + (1,))], -1))
    return mul(mul(q, v), inv(q))[..., :3]


def between(a, b):
    """The shortest turn that takes direction a to direction b."""
    a, b = np.broadcast_arrays(unit(np.asarray(a, float)), unit(np.asarray(b, float)))
    w = 1 + (a * b).sum(-1, keepdims=True)
    side = np.where(np.abs(a[..., :1]) < .9, [1., 0, 0], [0, 1., 0])
    return unit(np.where(w < 1e-6, np.concatenate([np.cross(a, side), 0 * w], -1), np.concatenate([np.cross(a, b), w], -1)))


def part(q, k):
    """The turn q, taken only k of the way."""
    q = np.where(q[..., 3:] < 0, -q, q)
    half = np.arccos(np.clip(q[..., 3:], -1, 1))
    s = np.sin(half)
    axis = np.where(s > 1e-7, q[..., :3] / np.where(s > 1e-7, s, 1), 0)
    return np.concatenate([axis * np.sin(half * k), np.cos(half * k)], -1)


def about(axis, angle):
    angle = np.asarray(angle, float)[..., None]
    return np.concatenate([unit(np.asarray(axis, float)) * np.sin(angle / 2), np.cos(angle / 2)], -1)


def matrix(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0)
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)
