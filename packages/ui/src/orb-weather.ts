// One seamless field shared by all the planets. Red and green describe the
// prevailing wind, blue resolves the smaller curls, alpha carries fine grit.
// The GPU moves through this field in the rotating planet's coordinates.
export const weatherSize = 256;
let field: Uint8Array | undefined;

export function weatherMap() {
  if (field) return field;
  const size = weatherSize;
  const pixels = new Uint8Array(size * size * 4);
  let state = 1847;
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296 - 0.5;
  }
  const grid = Float32Array.from({ length: size * size }, random);
  const smooth = (x: number) => x * x * (3 - 2 * x);
  function noise(x: number, y: number, cells: number) {
    const u = (x * cells) / size,
      v = (y * cells) / size;
    const i = Math.floor(u),
      j = Math.floor(v);
    const a = smooth(u - i),
      b = smooth(v - j);
    const next = (i + 1) % cells,
      row = j * size,
      below = ((j + 1) % cells) * size;
    return (
      (grid[row + i] * (1 - a) + grid[row + next] * a) * (1 - b) +
      (grid[below + i] * (1 - a) + grid[below + next] * a) * b
    );
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (x + y * size) * 4;
      const r =
        noise(x, y, 8) +
        0.54 * noise(y, x, 16) +
        0.28 * noise(x, y, 32) +
        0.14 * noise(y, x, 64) +
        0.07 * noise(x, y, 128);
      pixels[i] = Math.min(255, Math.max(0, 128 + r * 180));
      pixels[(y + x * size) * 4 + 1] = pixels[i];
      pixels[i + 2] =
        128 +
        129 * noise(x, y, 32) +
        75 * noise(y, x, 64) +
        48 * noise(x, y, 128);
      pixels[i + 3] = 128 + 255 * random();
    }
  }
  field = pixels;
  return pixels;
}

// Track the last four onsets, never the audio itself. Each front outlives
// the syllable that started it and can overlap the next one.
export function createWeather() {
  return {
    gust: 0,
    armed: true,
    ages: new Float32Array(4).fill(2),
    strengths: new Float32Array(4),
  };
}

export function advanceWeather(
  state: ReturnType<typeof createWeather>,
  level: number,
  dt: number,
) {
  const { ages, strengths } = state;
  const rise = level - state.gust;
  state.gust += rise * (1 - Math.exp(-dt / (rise > 0 ? 0.21 : 0.68)));
  for (let i = 0; i < ages.length; i++) ages[i] = Math.min(2, ages[i] + dt);
  // Hysteresis keeps a sustained note from repeatedly starting new waves.
  if (rise < 0.03) state.armed = true;
  if (state.armed && rise > 0.075 && ages[0] > 0.235) {
    state.armed = false;
    ages.copyWithin(1, 0, 3);
    strengths.copyWithin(1, 0, 3);
    ages[0] = 0;
    strengths[0] = Math.min(1, 1.55 * rise);
  }
}

export const atmosphere: string = `
uniform sampler2D weather;
uniform int planet;
uniform float gust;
uniform vec4 ages, strengths;

vec3 wind(vec2 p) {
  return texture2D(weather, p, -1.4).rgb - .5;
}

// Bend the flow around a pressure system. The rim turns faster than the core.
vec2 vortex(vec2 pos, vec2 center, vec2 radius, float spin) {
  vec2 v = (pos - center) / radius;
  float r = dot(v,v);
  float ring = exp(-.88*r) * .93;
  return center + (turn(spin * ring) * v) * radius;
}

vec2 pressure(float distanceToEye) {
  vec4 delta = (distanceToEye - 1.32*ages)*6.;
  vec4 envelope = strengths * smoothstep(0., .12, ages) * (1.-smoothstep(.45,1.59,ages));
  vec4 pulse = envelope * exp(-delta*delta);
  return vec2(dot(pulse, vec4(1.)), dot(delta,pulse)*2.2);
}

// A rocky ocean world. Sample continuous 3D coordinates so coastlines cross
// the poles and the far side of a revolution without a longitude seam.
float terrain(vec3 p) {
  vec3 a = wind(p.xy*.37 + p.z*.19);
  vec3 b = wind(p.zy*.48 + p.x*.17 + .057*a.xy);
  vec3 c = wind(p.xz*1.38 + p.y*.54 + .086*b.xy);
  vec3 d = wind(p.yx*3.8 + p.z*1.86 + .093*c.xy);
  return .87*a.x + .72*b.y + .38*c.x + .18*d.y + .088*d.z;
}

float clouds(vec2 uv, float t, float storm, vec2 phase) {
  vec2 drift = vec2(t*.048,0.);
  vec3 a = wind(uv*vec2(.39,.64) + phase - drift);
  vec3 b = wind(uv*.72 + .16*a.xy + phase.yx + drift);
  vec3 c = wind(uv*1.43 + .11*b.xy + .17*a.xy - .37*drift);
  vec3 flecks = wind(uv*2.3 + .48*c.xy + phase + .13*b.xy);
  return .62*a.y + .69*b.x + .30*c.y + .15*flecks.x + .07*flecks.z + storm;
}

vec3 vesper(vec3 n) {
  vec3 sun = normalize(vec3(-.77,.57,.39));
  float mu = dot(n,sun);
  float rotation = .16*time + seed + .35;
  vec3 p = n;
  p.xy = turn(.36)*p.xy;
  vec2 ll = vec2(atan(p.x, max(.01,p.z)),p.y);
  p.xz = turn(rotation)*p.xz;
  vec3 light = sun;
  light.xy = turn(.36)*light.xy;
  light.xz = turn(rotation)*light.xz;
  float altitude = terrain(p);
  float delta = terrain(p + .009*light) - altitude;
  float coast = smoothstep(.001,.034,altitude);
  float ridge = smoothstep(.08,.36,altitude);
  float shelf = smoothstep(-.18,.013,altitude);
  vec3 land = mix(vec3(.70,.46,.29),vec3(.315,.192,.164),ridge);
  land = mix(land,vec3(.9,.79,.63),smoothstep(.32,.51,altitude));
  land *= .89 + clamp(-delta*4.3,-.36,.45);
  vec3 sea = mix(deep,tide,.62*shelf*shelf);
  sea += .12*vec3(.42,.77,.84)*plume(altitude+.02,.05);
  float glint = pow(max(0.,dot(n,normalize(sun + vec3(0.,0.,1.)))),54.);
  sea += vec3(.97,.83,.71)*glint*(.7+delta);
  vec3 color = mix(sea,land,coast);
  color = mix(color,vec3(.75,.88,.96),smoothstep(.83,1.04,abs(p.y)+.113*altitude));

  vec2 phase = seed*vec2(.17,.23);
  float storm = .2*eddy + gust;
  vec2 eye = vec2(-.175+.258*sin(.34*time+seed-1.46),-.044);
  vec2 v = ll - eye;
  float r = length(v);
  float surge = pressure(r).x;
  vec2 uv = ll + .072*wind(ll*.62+phase).xy;
  uv += v*(.052*sin(r*19.-time*3.)*storm + .106*surge);
  vec3 billows = wind(uv*1.91 + .042*time + phase);
  uv += .025*billows.xy;
  uv = vortex(uv,eye,vec2(.268,.24),-4.1-1.2*storm);
  uv += .036*wind(uv*2.28 - .026*time - phase).xy;
  uv = vortex(uv,vec2(-.66,.45),vec2(.14,.17),3.8+eddy);
  uv.x += .102*sin(uv.y*8.+time*.19);
  float wall = plume(r + .063*billows.x-.098,.089);
  vec3 wisp = wind(ll*vec2(2.13,3.12)+phase-vec2(.085,.014)*time+.27*billows.xy);
  float dustBand = smoothstep(.012,.234, wisp.y + .72*billows.x + .52*wisp.z);
  float density = .36*wall + .069*storm + .163*surge - .07 + .13*wisp.x;
  float cover = clouds(uv,time,density,phase);
  float shadow = clouds(uv + vec2(-.014,.013),time,density,phase);
  float cloud = smoothstep(-.061,.34,cover);
  cloud += (.35*cloud + .11 + .28*storm)*dustBand*(1.-cloud);
  cloud *= smoothstep(.015,.061,r+.027*wisp.z);
  color *= 1.-.57*smoothstep(.004,.27,shadow);
  vec3 vapor = mix(vec3(.74,.75,.795),vec3(1.,.993,.97),smoothstep(-.18,.19,cover-shadow+.025));
  color = mix(color,vapor,cloud);
  color *= (.074 + .84*smoothstep(-.28,.81,mu) + .17*n.z*smoothstep(-.42,.42,mu));
  color *= mix(vec3(.57,.59,.94),vec3(1.1,.99,.93),smoothstep(-.29,.56,mu));

  // Backlit haze, suspended dust, and embers in the night-side fissures.
  float dust = texture2D(weather,uv*.8 + .03*time,-1.).a;
  color += vec3(1.,.63,.39)*smoothstep(.58,.94,dust)*.5*cloud*storm*max(0.,mu);
  float fissure = plume(altitude-.15,.025)*smoothstep(.2,.32,wind(p.xy + p.z).x);
  color += vec3(1.,.30,.048)*(1.-cloud)*fissure*(1.-smoothstep(-.36,.15,mu))*(1.1+.56*storm);
  float haze = pow(1.-n.z,2.35);
  vec3 air = mix(vec3(.27,.35,.93),vec3(.55,.86,1.),smoothstep(-.26,.65,mu));
  color += air*(.15+.44*haze)*smoothstep(-.57,.55,mu);
  float limb = pow(1.-n.z,5.);
  color = mix(color,air, (.25+.71*smoothstep(-.27,.87,mu))*limb);
  color += vec3(.98,.36,.14) * plume(mu+.067,.112) * (.04+.105*cloud+.53*limb);
  color += vec3(.44,.65,1.)*pow(1.-n.z,10.)*smoothstep(-.57,.11,mu)*.6;
  // Roll off the brightest sunward cloud tops without clipping their detail.
  vec3 highlights = max(color - .81, 0.);
  return min(color, .81) + highlights/(1. + highlights*4.2);
}

vec3 atmosphereColor(vec3 n) {
  if (planet == 3) return vesper(n);
  bool ice = planet == 1;
  vec3 p = n;
  p.xy = turn(ice ? -.44 : .075) * p.xy;
  p.yz = turn(ice ? -.145 : .065) * p.yz;
  vec2 ll = vec2(atan(p.x, max(.015, p.z)), p.y);
  float cap = smoothstep(.80,.995,abs(p.y));
  float t = time;

  float squall = gust + eddy*.35;
  vec2 phase = vec2(.137, .239)*seed;
  float orbit = sin(.29*t + seed - 1.17);
  vec2 eye = ice ? vec2(.52 + .27*orbit, -.44) : vec2(-.085 + .47*orbit, -.31);
  vec2 radii = ice ? vec2(.094,.066) : vec2(.233,.136);
  vec2 drift = vec2(.14*t,0.);
  vec3 stream = wind(ll*vec2(.23,.5) + phase - drift*.35);
  ll += vec2(.014,.021) * stream.xy;
  // Pressure fronts travel across the sphere and lift the upper cloud deck.
  float distanceToEye = length((ll-eye)*vec2(.78,1.12));
  vec2 wave = pressure(distanceToEye + .067*stream.y);
  float surge = wave.x, updraft = wave.y;
  float jetLift = plume(ll.y+.24,.32) + .59*plume(ll.y-.31,.15);
  ll.y += jetLift*(.103*updraft + .041*squall*sin(8.*ll.x-3.*t+stream.x));
  ll.x += .065*surge*jetLift;
  float reach = length((ll-eye)/radii);

  // Surrounding jets divide and slip past the storm, then roll up in its lee.
  vec2 uv = eye + (ll-eye)*(1. + .85*exp(-.65*reach*reach));
  uv = vortex(uv, eye, radii, -.41 - .37*squall);
  vec2 turbulence = wind(uv*.91 - phase + .43*drift).xy;
  vec2 front = uv + .049*turbulence;
  vec2 pos = vec2(-.52 + .20*sin(.53*t), -.264 + .018*sin(.54*t));
  front = vortex(front, pos, vec2(.10,.073), 4.9+1.85*squall+1.09*eddy);
  front = vortex(front, pos + vec2(.138,.036), vec2(.069,.042), -4.3);
  front = vortex(front, pos - vec2(.194,.011), vec2(.069,.054), 3.7);
  front = vortex(front, vec2(-.18 + .26*sin(t*.5),.372), vec2(.076,.059), -3.62-.28*squall);
  front = vortex(front, vec2(.64,-.26), vec2(.091,.074), 4.8 + eddy + 1.8*squall);
  front = vortex(front, vec2(.26,-.57), vec2(.061,.035), -4.2);
  uv = front - .036*turbulence;
  float jet = sin(16.*uv.y + .71*sin(7.*uv.y));
  float shear = .12*sin(uv.y*19.+t*.64) + .042*sin(uv.y*39.-.28*t);
  vec2 base = uv + vec2(shear - .23*t,0.);
  float east = smoothstep(-.64,.64,jet);
  vec2 low = base*vec2(.35,.53) + phase;
  vec3 rolls = mix(wind(low), wind(low + 1.2*drift + .34), east);
  float latitude = uv.y;
  float belt = plume(latitude+.28,.17) + .52*plume(latitude-.35,.095);
  float instability = .53 + .82*belt + .47*squall;
  vec2 field = uv + vec2(.128,.066)*instability*rolls.xy;
  vec3 fold = wind(field*vec2(.72,.93) + phase.yx + vec2(.093*t,.013*t));
  field += .083*instability*fold.xy;
  vec3 curls = wind(field*.83 + phase - .44*drift);
  field += .043*curls.yx;
  vec3 fine = wind(field*vec2(.87,2.75) - phase - .38*drift);
  float detail = curls.z*.6 + fine.z*.5 + fine.x;
  float billow = .53*rolls.y + .54*fold.y + .31*curls.x;
  float lat = mix(uv.y,field.y,.55) + .006*detail;
  if(ice) lat = mix(lat, p.y + .016*stream.y, .68*smoothstep(-.22,.023,lat));
  float streak = wind(vec2(.13*(field.x + .27*t),lat*3.4)+phase).x;
  float filaments = wind(vec2(.19*field.x + t*.055,lat*8.) + .4*fold.yx).y;
  float textureMix = .47*detail + .64*streak + .38*filaments;

  vec2 whorl = field + fine.xy*.011;
  vec3 fleck = wind(whorl*vec2(1.16,3.43) + .38*drift);
  float cloud = billow*.8 + fleck.x*.16 + .59*streak + .46*detail;
  float white = smoothstep(.022,.4,cloud);
  float edge = plume(cloud-.08,.092);
  vec3 cream = vec3(.99,.953,.895);
  vec3 color;
  if(ice) {
    float crest = smoothstep(-.41,.09,lat);
    float silk = plume(lat-.23,.22) + .26*plume(lat-.47,.057);
    silk += .21*plume(lat-.62,.011) - .17*plume(lat-.559,.025) + .037*filaments;
    color = mix(deep,tide,clamp(.09 + .68*crest + .17*sin(15.*lat) + .09*textureMix,0.,1.));
    color = mix(color,cream, min(.96, silk + .13*crest + .053*textureMix));
    color = mix(color,vec3(.95,.64,.43),.72*plume(lat-.008,.07));
    color = mix(color,deep,.36*plume(lat+.08,.035));
    float surf = plume(lat+.24,.153) + .22*plume(lat+.55,.06) + .19*plume(lat+.66,.023);
    color = mix(color,vec3(.91,.995,1.),min(.86, surf*(.25 + .88*white + .35*squall + .35*edge)));
    color += (.056 + surf*.33)*textureMix + .022*fleck.z;
    color = mix(color, tide,.17*smoothstep(.64,.96,p.y));
    color *= 1. - .38*plume(lat-.69,.096) - .21*plume(lat+.042,.012);
    color += .22*plume(lat-.038,.008) + .085*plume(lat-.067,.005);
  } else {
    // Irregular zones separated by two broad, dark equatorial belts.
    float belts = 1.04*plume(lat-.254,.100) + .87*plume(lat+.218,.092)
       + .48*plume(lat+.54,.061) + .45*plume(lat-.61,.075);
    float ridge = .128*sin(38.*lat + 2.*sin(10.*lat)) + .058*sin(99.*lat);
    ridge += .067*sin(55.*lat+3.*fold.y) + .028*sin(202.*lat + detail);

    float pigment = clamp(.08 + .25*abs(lat) + belts + ridge + .61*textureMix,0.,1.);
    color = mix(cream,tide,smoothstep(.0,.6,pigment));
    color = mix(color,deep,smoothstep(.37,1.09,pigment));
    color = mix(color,vec3(.51,.56,.65),.68*plume(lat-.395,.047) + .53*plume(lat+.36,.048));
    color = mix(color,cream,.30*white + belt*.45*edge);
    color += .19*textureMix + .08*fleck.z;
    color = mix(color,vec3(.48,.43,.385),.52*smoothstep(.65,.94,abs(lat)));
  }

  // Advect the inside of the eye independently of the jet streams.
  if(reach < 1.84) {
    vec2 v = (ll-eye)/radii;
    float speed = smoothstep(.1,.84,reach);
    vec2 spiral = turn(-t*.86 + 4.1*reach + .48*billow + speed*sin(t)) * v;
    vec3 core = wind(.24*spiral + phase);
    float oval = reach + .116*core.x + .09*detail;
    vec3 scales = wind(.48*spiral + .19*core.yx - phase);
    float ring = sin(37.*oval + 5.*core.y + 3.*scales.z);
    vec3 eyeColor = ice ? mix(deep,tide,.31) : mix(deep, vec3(.92,.35,.16),.74);
    float lace = .43*core.y + .22*scales.y + .062*ring;
    eyeColor = mix(eyeColor,cream,clamp(.09 + .16*oval + lace,0.,1.));
    eyeColor *= 1. - .29*plume(oval-.61,.18) + .12*scales.z;
    float wall = plume(oval-.966,.112);
    color = mix(color,cream,(ice?.3:.66)*wall);
    color = mix(color,eyeColor,(1.-smoothstep(.57,1.07,oval))*(ice?.42:.96));
  }

  // Wisps over the jets catch light on one side, casting a short shadow.
  vec2 high = (front + .041*rolls.yx + .014*curls.xy)*vec2(.86,2.42);
  high += .077*wind(high*.46 - .54*drift).yx + drift;
  vec3 vapor = wind(high + phase);
  float wisps = vapor.x + .37*vapor.z + .24*curls.y;
  float lit = smoothstep(.044,.24,wisps);
  float height = smoothstep(.03,.35,wisps);
  float airMass = .07 + .58*belt + .31*squall;
  color *= 1. - airMass*.33*lit;
  color = mix(color,cream,airMass*height*.65);
  color += airMass*(.105*plume(wisps-.134,.034) + .097*vapor.z);
  // Upper winds lift fine grains above the clouds along the storm front.
  float dust = texture2D(weather, whorl*.84 - drift + phase,-1.).a;
  float lift = smoothstep(.51,.90,dust)*white*(squall + .54*surge);
  color += .27*lift + .095*swell*white;
  float spray = min(.82,jetLift*(.59*surge + .38*squall));
  color = mix(color,ice ? vec3(.97,1.,1.) : vec3(1.,.84,.64),spray*(.35+.65*lit));
  color = mix(color,ice ? tide : vec3(.61,.52,.45),.62*cap);
  vec3 sun = normalize(ice ? vec3(.62,.57,.76) : vec3(-.83,.27,.71));
  float mu = dot(n,sun);
  vec3 air = ice ? vec3(.53,.86,.96) : vec3(.77,.72,.67);
  float day = smoothstep(-.33,.81,mu);
  color *= (.11 + .71*day + .2*n.z)*mix(vec3(.59,.73,.97),vec3(1.), smoothstep(-.26,.52,mu));
  color += .022*air + vec3(.027)*pow(max(0.,mu),6.);

  color = mix(color,air,(.12+.50*max(0.,mu))*pow(1.-n.z,3.1));
  return color;
}
`;
