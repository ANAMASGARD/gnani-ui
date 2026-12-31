import {
  atmosphere,
  type createWeather,
  weatherMap,
  weatherSize,
} from "./orb-weather.js";

// A single full-screen triangle. The fragment shader intersects an orthographic
// ray with a unit sphere; the equator, light and currents all live in 3D.
const vertex = `
attribute vec2 position;
varying mediump vec2 point;
void main() {
  point = position;
  gl_Position = vec4(position, 0., 1.);
}`;

const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying mediump vec2 point;
uniform vec3 deep, tide;
uniform float time, swell, eddy, seed;

mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float plume(float x, float width) {
  return exp(-abs(x) / width);
}

${atmosphere}

vec3 liquid(vec3 n) {
  float z = n.z;
  vec3 p = n;
  p.xy = turn(-.35 + .16*sin(time*.47 + seed)) * p.xy;
  p.xz = turn(.32*time + seed) * p.xz;

  // Shear adjacent latitudes at different speeds. Voice energy propagates
  // around the planet as a train of travelling swells, inside a fixed limb.
  float wave = sin(7.*p.x + 3.*p.z - time*2.3 + 1.4*sin(p.y*4.+time));
  p.y += .12*swell*wave + .05*swell*sin(12.*p.z - 3.*time + p.x);
  p.xz = turn(.48*sin(3.2*p.y + time*.57) + eddy*p.y*1.8) * p.xz;
  float t = time*.53;
  vec3 q = p;
  q += .34*sin(2.6*q.yzx + vec3(t, -t, seed + t));
  q += .20*sin(4.1*q.zxy + vec3(-t, seed + .6*t, t));
  q += .09*sin(7.3*q.yzx + vec3(seed, .9*t, -t));
  vec3 mist = q + .043*sin(13.*q.zxy-t) + .017*sin(23.*q.yzx+t);
  float current = .58*q.y + .42*p.y + .18*sin(3.*q.x + t) + .10*q.z;
  float foam = current + .058*sin(6.*mist.z + 3.*mist.y + t)
                        + .025*sin(11.*mist.x - t) + .012*sin(21.*mist.z + t);

  // Translucent layers of pigment and light scattered by the crest.
  float pool = .50 + .31*sin(3.9*current + .55) + .24*sin(3.*mist.x + q.z - t);
  vec3 ink = mix(deep, tide, smoothstep(.03, 1., pool));
  float cloud = .5 + .5*sin(7.*foam + 2.2*mist.x - t);
  float streak = .5 + .5*sin(23.*foam + 2.*mist.x + t);
  ink *= .78 + .20*cloud + .06*streak;
  float surf = plume(foam - .04, .20) + .45*plume(foam - .19, .06);
  surf += .29*plume(foam + .09, .033) + .10*plume(foam + .12, .012);
  vec3 pearl = mix(vec3(1.), tide, .18);
  ink = mix(ink, pearl, min(.92, surf*(.78 + .14*cloud + .08*swell)));
  float lace = sin(53.*foam + 4.*mist.x - t + 2.*sin(12.*mist.y + t));
  ink += .085 * pearl * plume(foam + .32, .23) * (lace + .6*streak);
  float dawn = smoothstep(.27,.88,current+.2*mist.x) * (.72+.28*cloud);
  ink = mix(ink, mix(vec3(1.13,.66,.56), deep, .08), dawn);

  // Broad sky light, a shaded lower hemisphere and atmospheric grazing light.
  float light = dot(n, vec3(-.46,.65,.6));
  ink *= .73 + .29*light + .12*z;
  ink += vec3(.22,.21,.19) * pow(max(light,0.), 4.);
  ink += .20 * tide * pow(max(dot(n,vec3(.85,-.44,.28)), 0.), 5.);
  ink = mix(ink, pearl, (.57 + .23*n.y)*pow(1.-z, 2.2));
  return ink;
}

void main() {
  float d = dot(point,point);
  if (d > 1.04) discard;
  vec3 n = vec3(point, sqrt(max(0.,1.-d)));
  vec3 ink = planet == 0 ? liquid(n) : atmosphereColor(n);
  vec3 hash = fract(gl_FragCoord.xyx * vec3(.1031,.1030,.0973));
  hash += dot(hash, hash.yzx + 33.33);
  float grain = fract((hash.x + hash.y) * hash.z);
  gl_FragColor = vec4(ink + (grain-.5)*(planet == 0 ? .082 : .029),1.);
}`;

const planetIds = { liquid: 0, uranus: 1, jupiter: 2, vesper: 3 };

export type Frame = ReturnType<typeof createWeather> & {
  variant: keyof typeof planetIds;
  deep: Float32Array;
  tide: Float32Array;
  time: number;
  swell: number;
  eddy: number;
  seed: number;
};

function getGL(canvas: HTMLCanvasElement, api: "webgl2" | "webgl") {
  const options = {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  } as const;
  try {
    return canvas.getContext(api, options) as
      WebGLRenderingContext | WebGL2RenderingContext | null;
  } catch {
    return null;
  }
}

export function createGL(canvas: HTMLCanvasElement) {
  const gl = getGL(canvas, "webgl2") ?? getGL(canvas, "webgl");
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  const attach = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  };
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    weatherSize,
    weatherSize,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    weatherMap(),
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const planet = uniform("planet"),
    gust = uniform("gust");
  const ages = uniform("ages"),
    strengths = uniform("strengths");
  const deep = uniform("deep"),
    tide = uniform("tide"),
    time = uniform("time");
  const swell = uniform("swell"),
    eddy = uniform("eddy"),
    seed = uniform("seed");
  return {
    type: "texImage3D" in gl ? "webgl2" : "webgl",
    draw(frame: Frame) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform1i(planet, planetIds[frame.variant]);
      gl.uniform1f(gust, frame.gust);
      gl.uniform4fv(ages, frame.ages);
      gl.uniform4fv(strengths, frame.strengths);
      gl.uniform3fv(deep, frame.deep);
      gl.uniform3fv(tide, frame.tide);
      gl.uniform1f(time, frame.time);
      gl.uniform1f(swell, frame.swell);
      gl.uniform1f(eddy, frame.eddy);
      gl.uniform1f(seed, frame.seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

// Sample the same wrapping field in software. Interpolation keeps the slow
// listening drift smooth even at a fraction of a texel per frame.
function sample(map: Uint8Array, x: number, y: number) {
  const u = Math.floor(x),
    v = Math.floor(y),
    a = x - u,
    b = y - v;
  const mask = weatherSize - 1;
  const row = (v & mask) * weatherSize,
    below = ((v + 1) & mask) * weatherSize;
  const left = u & mask,
    right = (u + 1) & mask;
  const top = map[(row + left) * 4] * (1 - a) + map[(row + right) * 4] * a;
  const bottom =
    map[(below + left) * 4] * (1 - a) + map[(below + right) * 4] * a;
  return (top + (bottom - top) * b) / 255 - 0.5;
}

function drawPlanet(image: ImageData, surface: Float32Array, frame: Frame) {
  const { variant, deep, tide, seed, time, swell, gust, eddy } = frame;
  const ocean = variant === "vesper",
    ice = variant === "uranus";
  const map = weatherMap();
  const storm = gust + 0.36 * eddy;
  const eye = ocean
    ? -0.175 + 0.26 * Math.sin(0.34 * time + seed - 1.46)
    : -0.085 + 0.47 * Math.sin(0.29 * time + seed - 1.17);
  const drift = time * 15,
    phase = seed * 47;
  const ochre = [0.78, 0.49, 0.33],
    cream = [0.97, 0.93, 0.88];
  for (let i = 0; i < surface.length; i += 4) {
    const light = surface[i + 2];
    if (!light) continue;
    const x = surface[i],
      y = surface[i + 1];
    const noise = sample(map, x * 82 - drift + phase, y * 106 + phase);
    const dx = x - eye,
      dy = y + (ocean ? 0.044 : 0.31) + noise * 0.04;
    const r2 = dx * dx + dy * dy * (ocean ? 1 : 2.7);
    const spin =
      (ocean ? -4.1 : 3.5) *
      (1 + 0.29 * storm) *
      Math.exp(-r2 * (ocean ? 12 : 27));
    const cs = Math.cos(spin),
      sn = Math.sin(spin);
    const u = x + dx * (cs - 1) - dy * sn;
    const v =
      y +
      dy * (cs - 1) +
      dx * sn +
      0.046 * noise +
      (0.01 + 0.04 * swell) * Math.sin(7 * x - 2 * time);
    const field = sample(map, u * 94 + drift + phase, v * 157 - 20 * noise);
    const wisp = sample(map, u * 112 - drift, v * 336 + 36 * field + phase);
    const lat = v + field * (0.05 + 0.04 * storm) + 0.024 * wisp;
    let pigment,
      cloud,
      ground = 0;
    if (ocean) {
      const land =
        sample(map, x * 81 + phase - time * 12, y * 99 + phase) +
        0.31 * sample(map, x * 233 - time * 35, y * 227);
      ground = Math.min(1, Math.max(0, (land + 0.01) * 29));
      pigment = 0.68 * Math.exp(-Math.abs(land) / 0.059);
      const wall = Math.exp(-Math.abs(r2 - 0.014) * 37);
      cloud = (field + 0.66 * wisp + 0.25 * wall + 0.095 * storm) * 2.1;
    } else if (ice) {
      pigment = 0.43 + 0.39 * Math.tanh(lat * 6) + 0.18 * Math.sin(14 * lat);
      cloud =
        0.89 * Math.exp(-Math.abs(lat - 0.21) * 5.2) +
        0.57 * Math.exp(-Math.abs(lat) * 20) +
        Math.exp(-Math.abs(lat + 0.26) * 7) *
          (0.53 + 1.4 * field + wisp + 0.38 * storm);
    } else {
      const belts =
        Math.exp(-Math.abs(Math.abs(lat) - 0.23) * 10) +
        0.54 * Math.exp(-Math.abs(Math.abs(lat) - 0.56) * 12);
      pigment =
        1.1 - belts - 0.17 * Math.sin(37 * lat) - 0.74 * field - 0.4 * wisp;
      cloud = pigment - 0.7 + 0.15 * storm;
      ground = Math.max(0, 1 - r2 * 17);
    }
    pigment = Math.min(1, Math.max(0, pigment));
    cloud = Math.min(0.96, Math.max(0, cloud));
    for (let c = 0; c < 3; c++) {
      let ink = deep[c] + (tide[c] - deep[c]) * pigment;
      const rock = ocean ? ochre[c] : c === 0 ? 0.91 : 0.29;
      ink += (rock - ink) * ground;
      ink += (cream[c] - ink) * cloud + 0.14 * wisp + 0.09 * noise;
      image.data[i + c] = 255 * (ink * light + surface[i + 3] * tide[c]);
    }
  }
}

// A small software surface for environments that block both WebGL versions.
// Project each pixel once, then advect the pigment through the cached field.
export function createSoftware(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  const size = 160;
  canvas.width = canvas.height = size;
  const image = ctx.createImageData(size, size);
  const surface = new Float32Array(image.data.length);
  let projection: Frame["variant"] | undefined;
  function project(variant: Frame["variant"]) {
    projection = variant;
    const ice = variant === "uranus";
    const tilt = ice ? -0.44 : variant === "jupiter" ? 0.075 : 0.36;
    const cs = Math.cos(tilt),
      sn = Math.sin(tilt);
    for (let i = 0; i < surface.length; i += 4) {
      const x = ((((i / 4) % size) + 0.5) * 2) / size - 1;
      const y = 1 - ((Math.floor(i / 4 / size) + 0.5) * 2) / size;
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      image.data[i + 3] = 255;
      if (variant !== "liquid") {
        const mu = ice
          ? 0.62 * x + 0.56 * y + 0.76 * z
          : -0.76 * x + 0.39 * y + 0.58 * z;
        surface[i] = Math.atan2(x * cs - y * sn, Math.max(z, 0.015));
        surface[i + 1] =
          y * cs +
          x * sn +
          (ice ? 0.145 : variant === "jupiter" ? -0.065 : 0) * z;
        surface[i + 2] =
          x * x + y * y > 1.04
            ? 0
            : 0.16 + 0.73 * Math.min(1, Math.max(0, mu + 0.22)) + 0.16 * z;
        surface[i + 3] = 0.32 * (1 - z) ** 3;
        continue;
      }
      surface[i] = 3 * x + 2 * z;
      surface[i + 1] = y - 0.32 * x;
      surface[i + 2] = 0.82 + 0.22 * y - 0.12 * x + 0.2 * z;
      const noise = Math.sin(i * 12.9898) * 43758.5453;
      surface[i + 3] =
        0.54 * (1 - z) ** 2.2 + 0.08 * (noise - Math.floor(noise) - 0.5);
    }
  }
  return {
    type: "canvas2d",
    draw(frame: Frame) {
      if (projection !== frame.variant) project(frame.variant);
      if (frame.variant !== "liquid") {
        drawPlanet(image, surface, frame);
        ctx.putImageData(image, 0, 0);
        return;
      }
      const { time, swell, eddy, deep, tide, seed } = frame;
      for (let i = 0; i < surface.length; i += 4) {
        const x = surface[i] + seed;
        const y = surface[i + 1];
        const wave =
          y +
          0.28 * Math.sin(x + time + eddy * y) +
          (0.1 + 0.14 * swell) * Math.sin(2 * x + 3 * y - time * 2);
        const mix = 0.5 + 0.5 * Math.sin(4 * wave + 0.6 * Math.sin(x - time));
        const crest = wave + 0.05 * Math.sin(x * 4 + time);
        const shine =
          0.8 * Math.exp(-Math.abs(crest) / 0.19) +
          surface[i + 3] +
          0.14 * Math.exp(-Math.abs(crest + 0.18) / 0.05) +
          0.038 * Math.sin(29 * crest);
        const dawn = Math.min(0.85, Math.max(0, wave - 0.38) * 1.4);
        for (let c = 0; c < 3; c++) {
          const pigment = deep[c] + (tide[c] - deep[c]) * mix;
          const color =
            (pigment + ((c === 0 ? 1.08 : 0.68) - pigment) * dawn) *
            surface[i + 2];
          image.data[i + c] = 255 * (color + (1 - color) * shine);
        }
      }
      ctx.putImageData(image, 0, 0);
    },
    dispose() {},
  };
}
