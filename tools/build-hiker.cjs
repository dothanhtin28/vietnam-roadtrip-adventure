'use strict';
const fs = require('node:fs');
const os = require('node:os');
const vm = require('node:vm');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { Vector3, Color, BufferGeometry, Float32BufferAttribute, Matrix4 } = require('three');
const root = path.join(__dirname, '..');
const source = vm.createContext({});
for (const file of ['data.js', 'portrait-mesh.js', 'hero-face.js', 'hiker3d.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, 'map', file), 'utf8'), source, { filename: file });
}
const { WindHiker } = source;
const rest = WindHiker.create().pose({ dt: 0 });
const vector = a => new Vector3(...a);
const joints = [], inverse = [], jointIndex = new Map();
function add(name, parent, origin, end) {
  jointIndex.set(name, joints.length);
  joints.push({ name, parent, origin: vector(origin), axis: end ? vector(end).sub(vector(origin)).normalize() : null });
  inverse.push(...new Matrix4().makeTranslation(...origin.map(value => -value)).toArray());
}
add('Spine', null, [0, 1.14, 0]);
add('Head', 'Spine', [0, 2.19, .05]);
add('Pack', 'Spine', [0, 1.48, -.3]);
for (const [i, side] of ['Left', 'Right'].entries()) {
  const [hip, knee, ankle] = rest.legs[i], [shoulder, elbow, hand] = rest.arms[i];
  add(side + 'Thigh', 'Spine', hip, knee);
  add(side + 'Shin', side + 'Thigh', knee, ankle);
  add(side + 'Foot', side + 'Shin', ankle);
  add(side + 'UpperArm', 'Spine', shoulder, elbow);
  add(side + 'Forearm', side + 'UpperArm', elbow, hand);
}

const chunks = [], views = [], accessors = [];
function bufferView(encoded, target) {
  const byteOffset = chunks.reduce((total, chunk) => total + chunk.length, 0);
  chunks.push(encoded, Buffer.alloc((4 - encoded.length % 4) % 4));
  views.push({ buffer: 0, byteOffset, byteLength: encoded.length, ...(target ? { target } : {}) });
  return views.length - 1;
}
function data(values, arrayType, type, bounds = false, target) {
  const encoded = Buffer.from(new arrayType(values).buffer);
  const componentType = arrayType === Float32Array ? 5126 : 5123;
  const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  const accessor = { bufferView: bufferView(encoded, target), componentType, type, count: values.length / size };
  if (bounds) {
    accessor.min = Array(size).fill(Infinity);
    accessor.max = Array(size).fill(-Infinity);
    [...new arrayType(values)].forEach((v, i) => {
      const j = i % size;
      accessor.min[j] = Math.min(accessor.min[j], v);
      accessor.max[j] = Math.max(accessor.max[j], v);
    });
  }
  accessors.push(accessor);
  return accessors.length - 1;
}

const surfaces = ['plain', 'heroFace', 'shell', 'canvas', 'cordura', 'leather'];
const groups = surfaces.map(() => ({ positions: [], colors: [], uvs: [], bones: [], weights: [], indices: [], vertices: new Map() }));
const seams = ['LeftShin', 'RightShin', 'LeftForearm', 'RightForearm'];
function influences(name, point) {
  const index = jointIndex.get(name), joint = joints[index], downstream = joints.find(j => j.parent === name && seams.includes(j.name));
  const next = downstream ?? (seams.includes(name) ? joint : null);
  if (next) {
    const offset = vector(point).sub(next.origin).dot(next.axis), blend = Math.max(0, Math.min(1, (offset + .12) / .24));
    return [[jointIndex.get(next.parent), jointIndex.get(next.name), 0, 0], [1 - blend, blend, 0, 0]];
  }
  return [[index, 0, 0, 0], [1, 0, 0, 0]];
}
WindHiker.draw((polygon, rgb, _light, _bias, texture, name) => {
  const portrait = texture?.kind === 'heroFace';
  const { positions, colors, uvs, bones, weights, indices, vertices } = groups[surfaces.indexOf(texture?.kind ?? 'plain')];
  const paint = portrait ? null : new Color('rgb(' + rgb.join(',') + ')');
  const slots = polygon.map((point, i) => {
    const identity = [...(texture?.uv[i] ?? []), ...rgb];
    const key = name + ':' + point.map(v => v.toFixed(5)).join('/') + ':' + identity.join('/');
    if (vertices.has(key)) return vertices.get(key);
    const index = positions.length / 3;
    const [skin, amount] = influences(name, point);
    vertices.set(key, index);
    positions.push(...point);
    if (texture) uvs.push(...texture.uv[i].map(value => value / (portrait ? source.TripHeroFace.textureSize - 1 : 188)));
    if (paint) colors.push(paint.r, paint.g, paint.b);
    bones.push(...skin);
    weights.push(...amount);
    return index;
  });
  for (let i = 1; i + 1 < slots.length; i++) indices.push(slots[0], slots[i], slots[i + 1]);
}, point => point, rest, 'walk', false, undefined, { closeup: true, portrait: true, materials: true });
const primitives = groups.map(({ positions, colors, uvs, bones, weights, indices }, material) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const attributes = {
    POSITION: data(positions, Float32Array, 'VEC3', true, 34962),
    NORMAL: data([...geometry.getAttribute('normal').array], Float32Array, 'VEC3', false, 34962),
    JOINTS_0: data(bones, Uint16Array, 'VEC4', false, 34962),
    WEIGHTS_0: data(weights, Float32Array, 'VEC4', false, 34962)
  };
  if (uvs.length) attributes.TEXCOORD_0 = data(uvs, Float32Array, 'VEC2', false, 34962);
  if (colors.length) attributes.COLOR_0 = data(colors, Float32Array, 'VEC3', false, 34962);
  return { attributes, indices: data(indices, Uint16Array, 'SCALAR', false, 34963), material };
});

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'roadtrip-motion-'));
let motion;
try {
  const rigPath = path.join(temporary, 'rig.json'), motionPath = path.join(temporary, 'motion.json');
  fs.writeFileSync(rigPath, JSON.stringify({
    joints: joints.map(({ name, origin, axis, parent }) => ({ name, parent, origin: origin.toArray(), axis: axis?.toArray() ?? null })),
    wrists: rest.arms.map(arm => arm[2])
  }));
  execFileSync(process.env.HIKER_BLENDER || 'blender', [
    '-b', '--python-exit-code', '1', '--python', path.join(__dirname, 'author-hiker-motion.py'), '--', rigPath, motionPath
  ], { stdio: 'inherit', env: { ...process.env, BLENDER_USER_CONFIG: temporary } });
  motion = JSON.parse(fs.readFileSync(motionPath, 'utf8'));
} finally {
  fs.rmSync(temporary, { recursive: true, force: true });
}
const animations = [];
for (const { name, duration, frames } of motion.clips) {
  const time = data(frames.map((_, i) => i * duration / (frames.length - 1)), Float32Array, 'SCALAR', true);
  const samplers = [], channels = [];
  for (const [i] of joints.entries()) {
    for (const [type, property, size] of [['translation', 'pos', 'VEC3'], ['rotation', 'q', 'VEC4']]) {
      const output = data(frames.flatMap(frame => frame[i][property]), Float32Array, size);
      channels.push({ sampler: samplers.length, target: { node: i, path: type } });
      samplers.push({ input: time, output, interpolation: 'LINEAR' });
    }
  }
  animations.push({ name, channels, samplers });
}

const nodes = joints.map(({ name, parent, origin }) => {
  const translation = parent ? origin.clone().sub(joints[jointIndex.get(parent)].origin) : origin;
  const children = joints.flatMap((joint, i) => joint.parent === name ? [i] : []);
  return { name, translation: translation.toArray(), ...(children.length ? { children } : {}) };
});
nodes.push({ name: 'TrailHiker', mesh: 0, skin: 0 });
const inverseBindMatrices = data(inverse, Float32Array, 'MAT4');
const assets = path.join(root, 'map', 'assets');
const photos = surfaces.slice(1).map(kind => {
  const portrait = kind === 'heroFace';
  const jpeg = portrait ? fs.readFileSync(path.join(assets, 'hero-face.jpg')) :
    execFileSync('magick', [path.join(assets, 'hiker-' + kind + '.webp'), '-background', 'white', '-alpha', 'remove', '-alpha', 'off',
      '-resize', '180x180!', '-colorspace', 'gray', '+level', '76%,100%', '-quality', '84', 'jpeg:-']);
  return { name: kind, mimeType: 'image/jpeg', bufferView: bufferView(jpeg) };
});
const binary = Buffer.concat(chunks);
const json = {
  asset: { version: '2.0', generator: 'Vietnam Roadtrip hiker rig with Blender ' + motion.blender,
    extras: { stride: motion.stride, stance: motion.stance } },
  scenes: [{ nodes: [0, nodes.length - 1] }], scene: 0, nodes,
  meshes: [{ primitives }],
  images: photos,
  textures: photos.map((_, index) => ({ source: index })),
  extensionsUsed: ['KHR_materials_unlit'],
  materials: surfaces.map((name, index) => ({
    name, doubleSided: true,
    pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: .88, ...(index ? { baseColorTexture: { index: index - 1 } } : {}) },
    ...(name === 'heroFace' ? { extensions: { KHR_materials_unlit: {} } } : {})
  })),
  skins: [{ inverseBindMatrices, joints: joints.map((_, i) => i), skeleton: 0 }],
  animations, accessors, bufferViews: views, buffers: [{ byteLength: binary.length }]
};
const raw = Buffer.from(JSON.stringify(json)), padded = Buffer.concat([raw, Buffer.alloc((4 - raw.length % 4) % 4, 32)]);
const start = Buffer.alloc(12), jsonHeader = Buffer.alloc(8), dataHeader = Buffer.alloc(8);
start.write('glTF', 0);
start.writeUInt32LE(2, 4);
start.writeUInt32LE(28 + padded.length + binary.length, 8);
jsonHeader.writeUInt32LE(padded.length, 0);
jsonHeader.write('JSON', 4);
dataHeader.writeUInt32LE(binary.length, 0);
dataHeader.write('BIN\0', 4);
const glb = Buffer.concat([start, jsonHeader, padded, dataHeader, binary]);
// A classic script keeps the asset usable even when index.html is opened from disk.
fs.writeFileSync(path.join(root, 'map', 'assets', 'hiker-rig.js'),
  '// Generated by tools/build-hiker.cjs. Embedded glTF 2.0 binary.\n' +
  'globalThis.TrailHikerGLB="' + glb.toString('base64') + '";\n');
const bundle = require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'hiker-webgl.mjs')],
  bundle: true, minify: true, format: 'iife', legalComments: 'eof', write: false
});
fs.writeFileSync(path.join(root, 'map', 'hiker-webgl.js'), bundle.outputFiles[0].text.replace(/[ \t]+$/gm, ''));
