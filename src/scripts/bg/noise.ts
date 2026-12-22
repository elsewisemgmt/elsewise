function hash(x: number, y: number, z: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Repeatable 3D value noise in 0..1; callers use the third axis as time. */
export function noise(x: number, y: number, z: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const z0 = Math.floor(z);
  const tx = smooth(x - x0);
  const ty = smooth(y - y0);
  const plane = (pz: number) =>
    mix(
      mix(hash(x0, y0, pz), hash(x0 + 1, y0, pz), tx),
      mix(hash(x0, y0 + 1, pz), hash(x0 + 1, y0 + 1, pz), tx),
      ty,
    );
  return mix(plane(z0), plane(z0 + 1), smooth(z - z0));
}
