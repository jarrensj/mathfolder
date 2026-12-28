// One primitive draws the whole backdrop: an instanced quad stretched between
// two points and given a width in CSS pixels. A wick is a 1px segment, a candle
// body is a wide one, a curve is a run of short ones. Edges are anti-aliased in
// the fragment shader, so the renderer runs without MSAA.

import {
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  type IUniform,
} from 'three';

export const SOLID = 0;
export const HOLLOW = 1; // 1px outline, see-through inside
export const ROUND = 2; // rounded ends; a segment as long as it is wide is a dot

export type Uniforms = Record<string, IUniform>;

const vertexShader = /* glsl */ `
uniform vec2 uRes;   // viewport, CSS px
uniform float uPx;   // one device pixel, in CSS px
attribute vec3 aA;
attribute vec3 aB;
attribute vec4 aS;   // width px, alpha, kind, tint
#ifdef ANIMATED
uniform float uTime;
uniform vec2 uLife;  // seconds to draw a path, seconds to fade it
uniform float uSteps;
uniform float uDepth;
attribute vec3 aT;   // birth time, position along the path 0..1, seconds held
#endif
varying vec2 vP;
varying vec2 vD;
varying vec3 vS;

void main() {
  mat4 viewProjection = projectionMatrix * viewMatrix;
  vec4 wa = modelMatrix * vec4(aA, 1.0);
  vec4 wb = modelMatrix * vec4(aB, 1.0);
  vec4 ca = viewProjection * wa;
  vec4 cb = viewProjection * wb;

  // Work in screen pixels so the width stays constant under perspective.
  vec2 halfRes = 0.5 * uRes;
  vec2 sa = ca.xy / ca.w * halfRes;
  vec2 sb = cb.xy / cb.w * halfRes;
  vec2 d = sb - sa;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(0.0, 1.0);
  vec2 nrm = vec2(-dir.y, dir.x);

  float halfWidth = 0.5 * aS.x;
  float alpha = aS.y;

#ifdef ANIMATED
  // Nearer paths read darker and a touch heavier.
  float nearness = clamp(0.5 + 0.5 * mix(wa.z, wb.z, position.x) / uDepth, 0.0, 1.0);
  alpha *= mix(0.4, 1.0, nearness);
  halfWidth *= mix(0.8, 1.2, nearness);
  // A path draws itself from its origin, lingers, then fades.
  float age = uTime - aT.x;
  alpha *= clamp((age / uLife.x - aT.y) * uSteps, 0.0, 1.0);
  alpha *= 1.0 - smoothstep(uLife.x + aT.z, uLife.x + aT.z + uLife.y, age);
#endif

  // One extra device pixel all round leaves room for the anti-aliased edge.
  float along = position.x * len + (position.x * 2.0 - 1.0) * uPx;
  float across = position.y * (halfWidth + uPx);
  vec2 p = sa + dir * along + nrm * across;
  float z = mix(ca.z / ca.w, cb.z / cb.w, position.x);

  // w = 1 keeps the varyings linear in screen space.
  gl_Position = vec4(p / halfRes, z, 1.0);
  vP = vec2(along, across);
  vD = vec2(len, halfWidth);
  vS = vec3(alpha, aS.z, aS.w);
}
`;

const fragmentShader = /* glsl */ `
uniform float uPx;
uniform vec3 uInk;
uniform vec3 uAccent;
uniform vec3 uReveal; // sweep edge px, sweep softness px, left fade px
varying vec2 vP;      // px along / across the segment
varying vec2 vD;      // length px, half width px
varying vec3 vS;      // alpha, kind, tint

void main() {
  float dist;
  if (vS.y > 1.5) {
    float cx = clamp(vP.x, min(vD.y, 0.5 * vD.x), max(vD.x - vD.y, 0.5 * vD.x));
    dist = vD.y - length(vec2(vP.x - cx, vP.y));
  } else {
    dist = min(min(vP.x, vD.x - vP.x), vD.y - abs(vP.y));
  }
  float coverage = clamp(dist / uPx + 0.5, 0.0, 1.0);
  if (vS.y > 0.5 && vS.y < 1.5) {
    coverage -= clamp((dist - 1.0) / uPx + 0.5, 0.0, 1.0);
  }

  float x = gl_FragCoord.x * uPx;
  float alpha = coverage * vS.x;
  alpha *= clamp((uReveal.x - x) / uReveal.y, 0.0, 1.0);
  alpha *= smoothstep(0.0, max(uReveal.z, 1.0), x);
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(mix(uInk, uAccent, vS.z), alpha);
}
`;

export function segmentMaterial(uniforms: Uniforms, animated = false): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    defines: animated ? { ANIMATED: '' } : {},
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
  });
}

export class Segments {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly a: InstancedBufferAttribute;
  private readonly b: InstancedBufferAttribute;
  private readonly s: InstancedBufferAttribute;
  private readonly t: InstancedBufferAttribute | null = null;

  constructor(capacity: number, material: ShaderMaterial, animated = false) {
    const geometry = new InstancedBufferGeometry();
    // x runs 0→1 from A to B, y is the side (−1 / +1).
    geometry.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);

    const attribute = (name: string, size: number) => {
      const attr = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
      attr.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attr);
      return attr;
    };
    this.a = attribute('aA', 3);
    this.b = attribute('aB', 3);
    this.s = attribute('aS', 4);
    if (animated) this.t = attribute('aT', 3);
    geometry.instanceCount = 0;

    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
  }

  put(
    i: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    width: number,
    alpha: number,
    kind = SOLID,
    tint = 0,
  ): void {
    const a = this.a.array;
    const b = this.b.array;
    const s = this.s.array;
    const i3 = i * 3;
    const i4 = i * 4;
    a[i3] = ax;
    a[i3 + 1] = ay;
    a[i3 + 2] = az;
    b[i3] = bx;
    b[i3 + 1] = by;
    b[i3 + 2] = bz;
    s[i4] = width;
    s[i4 + 1] = alpha;
    s[i4 + 2] = kind;
    s[i4 + 3] = tint;
  }

  /** Lifecycle of an animated segment: when its path was born, where along it sits, how long it lingers. */
  time(i: number, birth: number, along: number, hold: number): void {
    if (!this.t) return;
    const t = this.t.array;
    const i3 = i * 3;
    t[i3] = birth;
    t[i3 + 1] = along;
    t[i3 + 2] = hold;
  }

  /** Upload what `put` / `time` wrote and draw the first `count` segments. */
  commit(count: number): void {
    this.mesh.geometry.instanceCount = count;
    this.a.needsUpdate = true;
    this.b.needsUpdate = true;
    this.s.needsUpdate = true;
    if (this.t) this.t.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
  }
}
