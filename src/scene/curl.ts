/**
 * The turning sheet, drawn with WebGL.
 *
 * Geometry: the sheet is a grid hinged at the spine (its left edge). Each row is integrated
 * along the width with a local angle φ(u) = θ + bend·u^1.6 + twist·u·(2g−1)(2v−1), so the
 * free edge leads the spine like thin paper being lifted, and a sheet grabbed near a corner
 * twists toward that corner. θ runs 0 → π: flat on the right, over the spine, flat on the left.
 * Positions are computed on the CPU (40×24 grid, ~1000 vertices: trivial per frame).
 *
 * Shading: front = the page bitmap; back = printed newsprint (a verso bitmap, read correctly
 * from behind) with the front showing through faintly, mirrored, as it does on thin paper.
 * Lambert + a little sheen from a light above and to the upper left. A soft shadow is projected
 * onto the page below along the light direction, fading with the sheet's height.
 *
 * Space: page pixels. The spine is x = 0, the page below spans x ∈ [0, W], y ∈ [0, H], and z
 * points up out of the desk toward the viewer. A pinhole camera above the page centre makes the
 * flat sheet at θ = 0 land exactly on the DOM page, so swapping between them is seamless.
 */
import { PAGE_H as H, PAGE_W as W } from '../tokens';

const NU = 40;
const NV = 24;
export const CURL_BOX = { left: -1.12 * W, right: 1.12 * W, top: -0.14 * H, bottom: 1.14 * H };
const CAM = { x: W / 2, y: H / 2, d: 8000 };

export interface SheetPose {
  theta: number; // 0 (flat, right) .. π (flat, left)
  bend: number; // radians of extra lead at the free edge
  twist: number; // radians of corner twist
  grab: number; // 0 top .. 1 bottom: where the hand holds the edge
  /** When set, the local tangent angle at (u along the width, v down the height) replaces the above. */
  phi?: (u: number, v: number) => number;
}

const VS = `
attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv; attribute float aShade;
uniform vec4 uBox; uniform vec3 uCam; uniform float uShadow; uniform float uOffX;
varying vec2 vUv; varying vec3 vNor; varying vec3 vPos; varying float vShade;
void main() {
  vec3 p = aPos + vec3(uOffX, 0.0, 0.0);
  float k = uCam.z / max(uCam.z - p.z, 1.0);
  vec2 s = uCam.xy + (p.xy - uCam.xy) * k;
  vec2 ndc = vec2((s.x - uBox.x) / (uBox.y - uBox.x), (s.y - uBox.z) / (uBox.w - uBox.z)) * 2.0 - 1.0;
  gl_Position = vec4(ndc.x, -ndc.y, -p.z / 4000.0 + uShadow * 0.9, 1.0);
  vUv = aUv; vNor = aNor; vPos = p; vShade = aShade;
}`;

const FS = `
precision highp float;
uniform sampler2D uFront; uniform sampler2D uBack; uniform float uShadow; uniform float uHasBack; uniform float uThrough; uniform float uClipX; uniform vec2 uBlur;
varying vec2 vUv; varying vec3 vNor; varying vec3 vPos; varying float vShade;
const vec3 L = normalize(vec3(-0.35, -0.55, 1.0));
void main() {
  if (vPos.x > uClipX) discard; // tucking under the current page
  if (uShadow > 0.5) {
    // soft-edged shadow: fade at the sheet's borders and with height above the page
    float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(0.0, 0.05, 1.0 - vUv.y) * smoothstep(0.0, 0.10, 1.0 - vUv.x);
    gl_FragColor = vec4(0.09, 0.05, 0.02, vShade * edge);
    return;
  }
  vec3 n = normalize(vNor);
  vec3 base;
  if (gl_FrontFacing) {
    base = texture2D(uFront, vUv).rgb;
  } else {
    n = -n;
    vec3 paper = vec3(0.945, 0.918, 0.859); // #f1eadb, the page's newsprint
    vec3 verso = uHasBack > 0.5 ? texture2D(uBack, vec2(1.0 - vUv.x, vUv.y)).rgb : paper;
    // seen from behind: the print shows through faintly and softly (blurred, so the columns
    // read as print but no mirrored headline can be read)
    vec3 through = vec3(0.0);
    for (int i = -2; i <= 2; i++)
      for (int j = -2; j <= 2; j++) through += texture2D(uFront, vUv + vec2(float(i), float(j)) * uBlur).rgb;
    through /= 25.0;
    float ink = 1.0 - dot(through, vec3(0.299, 0.587, 0.114)) / dot(paper, vec3(0.299, 0.587, 0.114));
    base = verso * (1.0 - uThrough * clamp(ink, 0.0, 1.0));
  }
  // normalised so a sheet lying flat is lit exactly like the live page (no pop at the swap)
  float diff = (0.66 + 0.40 * max(dot(n, L), 0.0)) / (0.66 + 0.40 * L.z);
  vec3 h = normalize(L + vec3(0.0, 0.0, 1.0));
  float sheen = max(pow(max(dot(n, h), 0.0), 28.0) - pow(h.z, 28.0), 0.0) * 0.09;
  // a little darkening where the sheet faces away from the light: the inside of the curl
  float cav = mix(0.82, 1.0, smoothstep(-0.2, 0.5, dot(n, L)));
  gl_FragColor = vec4(base * diff * cav + sheen, 1.0);
}`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
  return s;
}

export class CurlRenderer {
  readonly gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private buf: { pos: WebGLBuffer; nor: WebGLBuffer; uv: WebGLBuffer; shade: WebGLBuffer; idx: WebGLBuffer };
  private pos = new Float32Array((NU + 1) * (NV + 1) * 3);
  private nor = new Float32Array((NU + 1) * (NV + 1) * 3);
  private shade = new Float32Array((NU + 1) * (NV + 1));
  private shadowPos = new Float32Array((NU + 1) * (NV + 1) * 3);
  private count: number;
  private tex = new Map<HTMLCanvasElement, WebGLTexture>();
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, alpha: true, antialias: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
    this.prog = p;
    gl.useProgram(p);
    for (const n of ['uBox', 'uCam', 'uShadow', 'uFront', 'uBack', 'uHasBack', 'uThrough', 'uOffX', 'uClipX', 'uBlur']) this.u[n] = gl.getUniformLocation(p, n);
    gl.uniform4f(this.u.uBox, CURL_BOX.left, CURL_BOX.right, CURL_BOX.top, CURL_BOX.bottom);
    gl.uniform3f(this.u.uCam, CAM.x, CAM.y, CAM.d);
    gl.uniform1i(this.u.uFront, 0);
    gl.uniform1i(this.u.uBack, 1);

    const uv = new Float32Array((NU + 1) * (NV + 1) * 2);
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) uv.set([i / NU, j / NV], (j * (NU + 1) + i) * 2);
    const idx: number[] = [];
    for (let j = 0; j < NV; j++)
      for (let i = 0; i < NU; i++) {
        const a = j * (NU + 1) + i;
        idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1);
      }
    this.count = idx.length;
    const mk = (data: ArrayBufferView, target: number = gl.ARRAY_BUFFER, usage: number = gl.DYNAMIC_DRAW) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(target, b);
      gl.bufferData(target, data as BufferSource, usage);
      return b;
    };
    this.buf = { pos: mk(this.pos), nor: mk(this.nor), uv: mk(uv, gl.ARRAY_BUFFER, gl.STATIC_DRAW), shade: mk(this.shade), idx: mk(new Uint16Array(idx), gl.ELEMENT_ARRAY_BUFFER, gl.STATIC_DRAW) };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.frontFace(gl.CW); // page space has y pointing down
  }

  /** Size the drawing buffer for `pxPerPagePx` device pixels per page pixel. */
  resize(pxPerPagePx: number) {
    const w = Math.round((CURL_BOX.right - CURL_BOX.left) * pxPerPagePx);
    const h = Math.round((CURL_BOX.bottom - CURL_BOX.top) * pxPerPagePx);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  texture(c: HTMLCanvasElement) {
    let t = this.tex.get(c);
    if (t) return t;
    const gl = this.gl;
    t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.tex.set(c, t);
    return t;
  }

  forget(c: HTMLCanvasElement) {
    const t = this.tex.get(c);
    if (t) this.gl.deleteTexture(t);
    this.tex.delete(c);
  }

  private shape(pose: SheetPose, lift = 0) {
    const ds = W / NU;
    const g = 2 * pose.grab - 1;
    for (let j = 0; j <= NV; j++) {
      const v = j / NV;
      const y = v * H;
      let x = 0;
      let z = lift;
      const row = j * (NU + 1);
      this.pos.set([0, y, z], row * 3);
      for (let i = 0; i < NU; i++) {
        const um = (i + 0.5) / NU;
        const phi = pose.phi ? pose.phi(um, v) : pose.theta + pose.bend * Math.pow(um, 1.6) + pose.twist * um * g * (2 * v - 1);
        x += Math.cos(phi) * ds;
        z += Math.sin(phi) * ds;
        this.pos.set([x, y, z], (row + i + 1) * 3);
      }
    }
    // normals by central differences
    const P = this.pos;
    const at = (i: number, j: number, k: number) => P[(Math.min(NV, Math.max(0, j)) * (NU + 1) + Math.min(NU, Math.max(0, i))) * 3 + k];
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const du = [0, 1, 2].map((k) => at(i + 1, j, k) - at(i - 1, j, k));
        const dv = [0, 1, 2].map((k) => at(i, j + 1, k) - at(i, j - 1, k));
        // n = du × dv, pointing +z when flat
        let nx = du[1] * dv[2] - du[2] * dv[1];
        let ny = du[2] * dv[0] - du[0] * dv[2];
        let nz = du[0] * dv[1] - du[1] * dv[0];
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        this.nor.set([nx, ny, nz], (j * (NU + 1) + i) * 3);
      }
  }

  private upload(pos: Float32Array, shade?: Float32Array) {
    const gl = this.gl;
    const bind = (b: WebGLBuffer, data: Float32Array, name: string, size: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      const loc = gl.getAttribLocation(this.prog, name);
      if (loc < 0) return;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    };
    bind(this.buf.pos, pos, 'aPos', 3);
    bind(this.buf.nor, this.nor, 'aNor', 3);
    bind(this.buf.shade, shade ?? this.shade, 'aShade', 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf.uv);
    const uvLoc = gl.getAttribLocation(this.prog, 'aUv');
    gl.enableVertexAttribArray(uvLoc);
    gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buf.idx);
  }

  clear() {
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  /** Draws one sheet: its projected shadow first, then the sheet. `lift` raises a resting sheet a hair. */
  sheet(pose: SheetPose, front: HTMLCanvasElement, back: HTMLCanvasElement | null, opts: { shadow?: number; lift?: number; offsetX?: number; clipX?: number } = {}) {
    const gl = this.gl;
    gl.uniform1f(this.u.uOffX, opts.offsetX ?? 0);
    gl.uniform1f(this.u.uClipX, opts.clipX ?? 1e6);
    this.shape(pose, opts.lift ?? 0);
    const strength = opts.shadow ?? 1;
    if (strength > 0) {
      // project each vertex onto the desk along the light; darker and sharper close to the page
      const Ld = [0.3, 0.42, -1];
      for (let k = 0; k < this.shade.length; k++) {
        const x = this.pos[k * 3];
        const y = this.pos[k * 3 + 1];
        const z = Math.max(0, this.pos[k * 3 + 2]);
        const t = z / -Ld[2];
        this.shadowPos.set([x + Ld[0] * t, y + Ld[1] * t, 0], k * 3);
        this.shade[k] = strength * 0.42 * Math.min(1, z / 60) * Math.exp(-z / 900);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.uniform1f(this.u.uShadow, 1);
      this.upload(this.shadowPos);
      gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(this.u.uShadow, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(front));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texture(back ?? front));
    gl.uniform1f(this.u.uHasBack, back ? 1 : 0);
    gl.uniform1f(this.u.uThrough, back ? 0.16 : 0.42);
    gl.uniform2f(this.u.uBlur, 3.2 / front.width, 3.2 / front.height);
    this.upload(this.pos);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
  }
}

/** The pose for an automatic or dragged turn at progress t ∈ 0..1 (θ = πt), held at `grab`. */
export function poseAt(t: number, grab = 0.62, energy = 1): SheetPose {
  const s = Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  return { theta: Math.PI * t, bend: 0.95 * s * energy, twist: 0.32 * s * energy, grab };
}

/* ── the newspaper turn ───────────────────────────────────────────────────── */

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smoother = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);

/**
 * A turn as thin newsprint moves when turned by hand, at progress t ∈ 0..1 (one continuous
 * motion, no second phase). Every point of the sheet has its own progress: the part nearest the
 * hand (the grabbed corner) moves first and the spine last, so the corner lifts, a soft curl rolls
 * toward the spine, the middle bellies and sags under its own weight, and the sheet comes down
 * on the left on top of what is there. Reversing t is the exact reverse.
 *  rest 'A': it ends lying flat on the left, folded over.
 *  rest 'B': as it comes down it rolls up from its free edge into a narrow, rounded bundle at
 *            the spine, on top of the stack, never passing under anything.
 */
export function turnPose(t: number, grab = 0.62, rest: 'A' | 'B' = 'A'): SheetPose {
  const T = clamp01(t);
  const carry = Math.sin(Math.PI * T); // how much the sheet is in the air
  const K = 0.9; // spread between the first and last part to move
  const roll = rest === 'B' ? smoother(clamp01((T - 0.45) / 0.55)) : 0;
  const phi = (u: number, v: number) => {
    const near = 1 - Math.min(1, Math.abs(v - grab) * 1.5); // 1 on the grabbed row
    const lead = u * (0.62 + 0.38 * near); // 0 at the spine, 1 at the grabbed corner
    const tau = clamp01(T * (1 + K) - K * (1 - lead));
    let a = Math.PI * smoother(tau);
    // belly: the middle hangs back toward the desk while the edge is carried over
    a -= 0.62 * carry * Math.sin(Math.PI * u) * (1 - 0.35 * u);
    // a little twist toward the grabbed corner while lifting
    a += 0.18 * carry * (1 - T) * u * (2 * near - 1);
    // paper never dips into the desk: between flat-right (0) and flat-left (π)
    a = Math.min(Math.PI, Math.max(0, a));
    // B: the free part keeps curling past flat, rolling into a bundle on top of the stack
    if (roll > 0) a += roll * 9.5 * Math.PI * Math.max(0, u - 0.05) ** 1.15;
    return a;
  };
  return { theta: 0, bend: 0, twist: 0, grab, phi };
}

/** The relaxed pace for a full click or key turn, in seconds. */
export const TURN_SECONDS = 1.6;
