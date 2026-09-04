"""Extract joint positions from Quaternius's CC0 Husky glTF; no mesh or 3D runtime.

Usage: python3 scripts/extract-canine-motion.py /path/to/Husky.gltf
The source URL and SHA256 are recorded alongside the generated curves.
"""
import base64
import bisect
import hashlib
import json
import math
from pathlib import Path
import struct
import sys

source = Path(sys.argv[1])
data = json.loads(source.read_text())
nodes = data['nodes']
parents = {child: i for i, node in enumerate(nodes) for child in node.get('children', [])}
names = {node.get('name'): i for i, node in enumerate(nodes)}
buffers = [base64.b64decode(b['uri'].split(',', 1)[1]) for b in data['buffers']]


def accessor(index):
    a = data['accessors'][index]
    assert a['componentType'] == 5126
    width = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    view = data['bufferViews'][a['bufferView']]
    offset = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', width * 4)
    return [list(struct.unpack_from('<' + 'f' * width, buffers[view['buffer']], offset + i * stride))
            for i in range(a['count'])]


def qmul(a, b):
    x, y, z, w = a
    X, Y, Z, W = b
    return [w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X,
            w*Z+x*Y-y*X+z*W, w*W-x*X-y*Y-z*Z]


def rotate(q, v):
    return qmul(qmul(q, [*v, 0]), [-q[0], -q[1], -q[2], q[3]])[:3]


def slerp(a, b, t):
    dot = sum(x*y for x, y in zip(a, b))
    if dot < 0:
        b, dot = [-v for v in b], -dot
    if dot > 0.9995:
        result = [x+(y-x)*t for x, y in zip(a, b)]
        norm = math.sqrt(sum(v*v for v in result))
        return [v/norm for v in result]
    angle = math.acos(min(1, dot))
    return [(x*math.sin((1-t)*angle)+y*math.sin(t*angle))/math.sin(angle) for x, y in zip(a, b)]


def clip_frames(clip, count=32):
    channels = []
    for channel in clip['channels']:
        sampler = clip['samplers'][channel['sampler']]
        assert sampler.get('interpolation', 'LINEAR') == 'LINEAR'
        channels.append((channel['target'], [v[0] for v in accessor(sampler['input'])], accessor(sampler['output'])))
    duration = max(times[-1] for _, times, _ in channels)
    frames = []
    torso = []
    for frame in range(count):
        time = frame / count * duration
        local = [{'translation': n.get('translation', [0, 0, 0]),
                  'rotation': n.get('rotation', [0, 0, 0, 1]),
                  'scale': n.get('scale', [1, 1, 1])} for n in nodes]
        for target, times, values in channels:
            i = max(0, min(len(times)-2, bisect.bisect_right(times, time)-1))
            t = max(0, min(1, (time-times[i]) / max(1e-9, times[i+1]-times[i])))
            a, b = values[i], values[i+1]
            local[target['node']][target['path']] = slerp(a, b, t) if target['path'] == 'rotation' else [x+(y-x)*t for x, y in zip(a, b)]
        cache = {}

        def world(i):
            if i in cache:
                return cache[i]
            n = local[i]
            p, q, s = n['translation'], n['rotation'], n['scale']
            if i in parents:
                pp, pq, ps = world(parents[i])
                offset = rotate(pq, [x*y for x, y in zip(p, ps)])
                p = [x+y for x, y in zip(pp, offset)]
                q = qmul(pq, q)
                s = [x*y for x, y in zip(ps, s)]
            cache[i] = p, q, s
            return cache[i]

        joints = {}
        for key, chain in {
            'frontL': ['FrontUpperLeg.L', 'FrontLowerLeg.L', 'FF.L'],
            'frontR': ['FrontUpperLeg.R', 'FrontLowerLeg.R', 'FF.R'],
            'rearL': ['BackLeg.L', 'BackUpperLeg.L', 'BackLowerLeg.L', 'FFB.L'],
            'rearR': ['BackLeg.R', 'BackUpperLeg.R', 'BackLowerLeg.R', 'FFB.R'],
        }.items():
            positions = [world(names[name])[0] for name in chain]
            hip = positions[0]
            # glTF +Z is forward, +X lateral, +Y vertical. Store offsets from hip.
            joints[key] = [[round(p[2]-hip[2], 5), round(p[0]-hip[0], 5), round(p[1]-hip[1], 5)] for p in positions]
        frames.append(joints)
        hips = world(names['Back'])[0]
        left = world(names['FrontUpperLeg.L'])[0]
        right = world(names['FrontUpperLeg.R'])[0]
        shoulders = [(x+y)/2 for x, y in zip(left, right)]
        torso.append([(hips[0]+shoulders[0])/2, (hips[1]+shoulders[1])/2,
                      math.atan2(shoulders[0]-hips[0], shoulders[2]-hips[2])])
    mean = [sum(row[i] for row in torso)/count for i in range(3)]
    torso = [[round(value-mean[i], 6) for i, value in enumerate(row)] for row in torso]
    return {'duration': duration, 'frames': frames, 'torso': torso}


result = {clip['name'].lower(): clip_frames(clip) for clip in data['animations'] if clip['name'] in ['Walk', 'Gallop']}
destination = Path(__file__).resolve().parents[1] / 'src/canine-motion-data.js'
destination.write_text('// Derived joint curves from Quaternius Husky (CC0). See assets/animation-reference/README.md.\n'
                       + 'export const CANINE_MOTION = ' + json.dumps(result, separators=(',', ':')) + ';\n')
print('Extracted Walk/Gallop:', destination)
print('Source SHA256:', hashlib.sha256(source.read_bytes()).hexdigest())
tail_names = [f'Tail{i}' for i in range(1, 7)]
assert all(parents[names[b]] == names[a] for a, b in zip(tail_names, tail_names[1:]))
tail_lengths = [math.sqrt(sum(v*v for v in nodes[names[name]]['translation'])) for name in tail_names[1:]]
tail_weights = [round(length / sum(tail_lengths), 8) for length in tail_lengths]
tail_destination = destination.with_name('canine-tail-data.js')
tail_destination.write_text('// Tail1–Tail6 segment proportions from Quaternius Husky (CC0).\n'
                            '// Joint angles below are authored elsewhere; the source supplies no anatomical limits.\n'
                            + 'export const TAIL_SEGMENT_WEIGHTS = ' + json.dumps(tail_weights) + ';\n')
print('Extracted tail segment proportions:', tail_destination)
for name, clip in result.items():
    print(name, 'first frame', clip['frames'][0])
