"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Full-screen WebGL background: a black stage with sweeping spotlights,
 * volumetric haze, floating gold dust and a soft light that follows the pointer.
 * Pure WebGL (no 3D library) to stay light on phones.
 */

const VERTEX = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_intensity;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
  return v;
}

// Cone of light from a source above the screen, swinging around an angle.
float beam(vec2 uv, vec2 origin, float angle, float width) {
  vec2 d = uv - origin;
  float a = atan(d.x, -d.y);
  float cone = smoothstep(width, 0.0, abs(a - angle));
  float fall = smoothstep(2.2, 0.0, length(d));
  return cone * fall;
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float t = u_time;
  float aspect = u_res.x / u_res.y;

  float haze = fbm(uv * 2.5 + vec2(t * 0.05, t * 0.02));
  vec3 col = vec3(0.0);

  vec3 gold = vec3(1.0, 0.78, 0.35);
  vec3 rose = vec3(0.95, 0.30, 0.55);
  vec3 cyan = vec3(0.30, 0.65, 1.0);
  vec3 violet = vec3(0.55, 0.35, 1.0);

  float top = 0.62;
  col += gold   * beam(uv, vec2(-0.45 * aspect, top), sin(t * 0.50) * 0.45 + 0.25, 0.16);
  col += rose   * beam(uv, vec2( 0.45 * aspect, top), sin(t * 0.43 + 1.7) * 0.45 - 0.25, 0.14);
  col += cyan   * beam(uv, vec2(-0.15 * aspect, top), sin(t * 0.37 + 3.1) * 0.55, 0.10);
  col += violet * beam(uv, vec2( 0.15 * aspect, top), sin(t * 0.31 + 4.4) * 0.55, 0.10);
  col *= 0.35 + 0.9 * haze;

  // Warm glow on the stage floor.
  col += gold * 0.25 * smoothstep(0.7, 0.0, length((uv - vec2(0.0, -0.75)) * vec2(0.45, 1.6)));

  // Pointer spotlight.
  vec2 m = (u_mouse - 0.5 * u_res) / u_res.y;
  col += vec3(1.0, 0.9, 0.7) * 0.18 * smoothstep(0.45, 0.0, length(uv - m));

  // Floating gold dust.
  vec2 g = uv * 14.0 + vec2(0.0, t * 0.35);
  vec2 cell = floor(g);
  vec2 jitter = vec2(hash(cell), hash(cell + 7.3));
  float sparkle = smoothstep(0.08, 0.0, length(fract(g) - jitter));
  sparkle *= step(0.82, hash(cell + 3.1)) * (0.5 + 0.5 * sin(t * 3.0 + hash(cell) * 40.0));
  col += gold * sparkle * 0.9;

  // Vignette.
  col *= smoothstep(1.35, 0.25, length(uv * vec2(0.8, 1.0)));
  col *= u_intensity;

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

const EVENT = "stage-lights";

/** Dims (< 1) or flares (> 1) the stage lights from anywhere, with a smooth fade. */
export function setStageLights(intensity: number) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: intensity }));
}

export default function StageLights() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The browser may drop the WebGL context when the GPU is busy (big animations,
  // confetti): the canvas then goes black. A new canvas gets a fresh context.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false });
    if (!canvas || !gl) return;

    const onLost = (e: Event) => {
      e.preventDefault();
      setTimeout(() => setGeneration((g) => g + 1), 300);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, "a_pos");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(program, "u_res");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uMouse = gl.getUniformLocation(program, "u_mouse");
    const uIntensity = gl.getUniformLocation(program, "u_intensity");

    // Render below native resolution: the effect is soft, phones stay cool.
    const scale = Math.min(window.devicePixelRatio, 1.5) * 0.6;
    const mouse = { x: 0, y: 0 };

    const resize = () => {
      canvas.width = Math.floor(canvas.clientWidth * scale);
      canvas.height = Math.floor(canvas.clientHeight * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      mouse.x = canvas.width / 2;
      mouse.y = canvas.height * 0.6;
    };
    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX * scale;
      mouse.y = canvas.height - e.clientY * scale;
    };

    let intensity = 1;
    let target = 1;
    const onIntensity = (e: Event) => {
      const value = (e as CustomEvent<number>).detail;
      if (Number.isFinite(value)) target = value; // a NaN would black out the stage for good
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove);
    window.addEventListener(EVENT, onIntensity);

    // "Reduce animations" (often on by default in Windows) slows the lights down
    // instead of freezing them. The loop always runs: resizing clears the canvas.
    const speed = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.3 : 1;
    const start = performance.now();
    let frame = 0;
    const render = () => {
      if (gl.isContextLost()) return; // a new canvas takes over
      const t = 4 + ((performance.now() - start) / 1000) * speed;
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      intensity += (target - intensity) * 0.06;
      gl.uniform1f(uIntensity, intensity);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      frame = requestAnimationFrame(render);
    };
    render();

    return () => {
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", onLost);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener(EVENT, onIntensity);
    };
  }, [generation]);

  return (
    <canvas
      key={generation}
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 h-full w-full bg-black"
    />
  );
}
