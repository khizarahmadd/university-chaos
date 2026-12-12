import { useEffect, useRef } from 'react';

// The gold infinity ribbon of the logo in 3D. It is drawn by the graphics card
// (WebGL), so it stays smooth on slow laptops. A computer without a graphics
// card gets a still picture of it.
const STEPS = 260;

// Each corner knows its place along the loop (t) and across the ribbon (u).
// The curve is x = cos t, y = sin 2t / 2, with a slow twist along the way.
const VERTEX = `#version 300 es
in vec2 corner;
uniform float time, ratio, size;
uniform vec2 turn;
out vec3 normal;
out vec2 where;
vec3 rotate(vec3 p) {
  p = vec3(p.x * cos(turn.x) + p.z * sin(turn.x), p.y, p.z * cos(turn.x) - p.x * sin(turn.x));
  return vec3(p.x, p.y * cos(turn.y) - p.z * sin(turn.y), p.z * cos(turn.y) + p.y * sin(turn.y));
}
void main() {
  float t = corner.x, u = corner.y;
  vec2 along = normalize(vec2(-sin(t), cos(2.0 * t) * 0.92));
  float twist = 0.55 * sin(t + time * 0.4);
  vec3 across = vec3(vec2(-along.y, along.x) * cos(twist), sin(twist));
  vec3 p = rotate(vec3(cos(t), sin(2.0 * t) * 0.46, sin(t) * 0.26) + u * 0.115 * across);
  normal = rotate(cross(vec3(along, 0.0), across));
  where = corner;
  gl_Position = vec4(p.x * size / ratio, p.y * size, -p.z * 0.4, 1.0 - p.z * 0.38);
}`;

// Polished metal: the colour depends on how the surface faces the light, plus
// two bright reflections that travel along the loop.
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 normal;
in vec2 where;
uniform float time;
out vec4 color;
void main() {
  float facing = abs(dot(normalize(normal), normalize(vec3(0.45, 0.65, 0.6))));
  float run = where.x - time * 0.8;
  float shine = pow(max(0.0, cos(run)), 14.0) + pow(max(0.0, -cos(run)), 20.0) * 0.8;
  float bands = 0.5 + 0.5 * sin(where.x * 3.0 + facing * 5.0);
  float light = clamp(facing * 0.5 + bands * 0.28 + shine * 0.6, 0.0, 1.0);
  vec3 gold = mix(vec3(0.46, 0.29, 0.05), vec3(0.86, 0.64, 0.22), smoothstep(0.0, 0.55, light));
  gold = mix(gold, vec3(1.0, 0.95, 0.74), smoothstep(0.55, 1.0, light));
  float edge = smoothstep(0.8, 0.9, abs(where.y));
  gold = mix(gold, vec3(1.0, 0.88, 0.55), edge * 0.6);
  color = vec4(gold, 1.0);
}`;

function build(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const corners = [];
  for (let i = 0; i <= STEPS; i += 1) {
    const t = (i / STEPS) * Math.PI * 2;
    corners.push(t, -1, t, 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.DEPTH_TEST);
  return Object.fromEntries(['time', 'ratio', 'size', 'turn'].map((name) => [name, gl.getUniformLocation(program, name)]));
}

export default function Loop() {
  const ref = useRef(null);

  useEffect(() => {
    // A new canvas every time, so its graphics memory can be freed at the end.
    const canvas = document.createElement('canvas');
    ref.current.append(canvas);
    const fast = canvas.getContext('webgl2', { antialias: true, failIfMajorPerformanceCaveat: true });
    const gl = fast || canvas.getContext('webgl2');
    const uniforms = gl && build(gl);
    if (!uniforms) return () => canvas.remove();
    const calm = !fast || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: 0, y: 0 };
    const tilt = { x: 0, y: 0 };
    let frame = 0;

    function draw(ms) {
      const time = ms / 1000;
      tilt.x += (pointer.x - tilt.x) * 0.04;
      tilt.y += (pointer.y - tilt.y) * 0.04;
      const ratio = canvas.width / canvas.height;
      gl.uniform1f(uniforms.time, time);
      gl.uniform1f(uniforms.ratio, ratio);
      gl.uniform1f(uniforms.size, Math.min(ratio * 0.76, 1.35));
      gl.uniform2f(uniforms.turn, Math.sin(time * 0.4) * 0.4 + tilt.x * 0.35, Math.sin(time * 0.3) * 0.25 - tilt.y * 0.3);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2);
    }
    function play(ms) {
      draw(ms);
      frame = requestAnimationFrame(play);
    }

    const resize = new ResizeObserver(() => {
      const density = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, canvas.clientWidth * density);
      canvas.height = Math.max(1, canvas.clientHeight * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw(calm ? 1000 : performance.now());
    });
    resize.observe(canvas);

    // Does not draw while the canvas is off screen.
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting && !calm) frame = requestAnimationFrame(play);
    });
    watcher.observe(canvas);

    const move = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      watcher.disconnect();
      window.removeEventListener('pointermove', move);
      canvas.remove();
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  return <div ref={ref} className="loop" aria-hidden="true" />;
}
