'use strict';
/* Parking Mania — renderer, the practice yard, sky and lighting, camera rig */
(function () {
  const U = TS.U, W = TS.World = {};
  W.LOT = { w: 72, d: 50 };
  const TIMES = W.TIMES = {
    day: {
      label: 'Midday', sunEl: 52, sunAz: 215, sunCol: 0xfff2dc, sunI: 3.1, hemiSky: 0xb4ccff, hemiGnd: 0x5b5750, hemiI: 0.95,
      top: 0x2468c8, hor: 0xb9d6f0, gnd: 0x5d5e5c, fog: [170, 800], exp: 0.76, lamps: 0, env: 1, head: false, glow: 0xfff3d6,
      cloud: 0.5, cloudCol: 0xffffff, cloudLum: 1.25, cloudShade: 0x8f9bb0, bloom: 0.3, bloomAt: 0.93
    },
    dusk: {
      label: 'Golden hour', sunEl: 11, sunAz: 248, sunCol: 0xff9d58, sunI: 2.7, hemiSky: 0x7c8fd0, hemiGnd: 0x4a3a30, hemiI: 0.7,
      top: 0x1d2f6a, hor: 0xf4a765, gnd: 0x40383a, fog: [140, 700], exp: 0.92, lamps: 0.35, env: 0.9, head: true, glow: 0xffb070,
      cloud: 0.58, cloudCol: 0xffb27e, cloudLum: 1.2, cloudShade: 0x4c4064, bloom: 0.55, bloomAt: 0.88
    },
    night: {
      label: 'Night', sunEl: 55, sunAz: 150, sunCol: 0x8fa6ff, sunI: 0.32, hemiSky: 0x2a3566, hemiGnd: 0x0d0d12, hemiI: 0.42,
      top: 0x02040a, hor: 0x0c1428, gnd: 0x060608, fog: [90, 520], exp: 1.12, lamps: 1, env: 0.35, head: true, glow: 0x9fb4ff,
      cloud: 0.42, cloudCol: 0x1c2740, cloudLum: 1, cloudShade: 0x04060b, bloom: 1.0, bloomAt: 0.7
    }
  };

  /* rain: an overcast, soaked version of each time of day */
  const WET = {
    day: { sun: 0.4, top: 0x6f7c88, hor: 0xb7bfc5, cloudCol: 0xc6ccd2, cloudLum: 0.95, cloudShade: 0x5d6770, mix: 0.82 },
    dusk: { sun: 0.62, top: 0x3b3c52, hor: 0xd8a27c, cloudCol: 0xcfa084, cloudLum: 0.9, cloudShade: 0x3c3848, mix: 0.6 },
    night: { sun: 1, top: 0x04060b, hor: 0x131a28, cloudCol: 0x1c2740, cloudLum: 1, cloudShade: 0x04060b, mix: 0.5 }
  };
  /* depth haze and grade applied after rendering; colours here are display colours */
  const GRADE = {
    day: { haze: 0.0011, hazeCol: 0xc8d8e6, glow: 0xfff0d2, lift: [0, 0, 0], gain: [1, 1, 1], sat: 1.07, vig: 0.42 },
    dusk: { haze: 0.0032, hazeCol: 0xdba783, glow: 0xffc68c, lift: [0.004, 0.004, 0.016], gain: [1.03, 1, 0.96], sat: 1.06, vig: 0.5 },
    night: { haze: 0.002, hazeCol: 0x0d1322, glow: 0x1c2a48, lift: [0, 0.003, 0.012], gain: [1, 1, 1.02], sat: 1.04, vig: 0.55 }
  };
  const GRADE_WET = {
    day: { haze: 0.0052, hazeCol: 0xb4bcc3, glow: 0xdcdcd4, lift: [0.008, 0.012, 0.02], gain: [0.97, 1, 1.03], sat: 0.9, vig: 0.56 },
    dusk: { haze: 0.0075, hazeCol: 0xc09a80, glow: 0xffc890, lift: [0.01, 0.01, 0.024], gain: [1.04, 1, 0.95], sat: 0.98, vig: 0.6 },
    night: { haze: 0.0048, hazeCol: 0x121928, glow: 0x24324e, lift: [0.002, 0.006, 0.016], gain: [1, 1, 1.03], sat: 1.0, vig: 0.62 }
  };
  W.weather = 'dry';
  W.wetU = {
    uWet: { value: 0 }, uRain: { value: 0 }, uTime: { value: 0 }, uReflOn: { value: 0 }, tWetMask: { value: null }, tRefl: { value: null },
    uReflMatrix: { value: new THREE.Matrix4() }, uLot: { value: new THREE.Vector2(W.LOT.w, W.LOT.d) }
  };
  W.wettable = [];

  W.init = (canvas) => {
    const r = W.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    W.lowSpec = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, W.lowSpec ? 1.5 : 2));
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    TS.Tex.setAniso(Math.min(8, r.capabilities.getMaxAnisotropy()));
    const scene = W.scene = new THREE.Scene();
    W.camera = new THREE.PerspectiveCamera(36, 1, 0.3, 1600);
    W.rig = { tx: 0, ty: 0, tz: 0, dist: 44, yaw: Math.PI / 2, pitch: U.rad(56) };
    W.shift = 0;
    W.ray = new THREE.Raycaster();
    W.groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

    // ---- sky
    W.skyU = {
      top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() },
      cloudCol: { value: new THREE.Color() }, cloudShade: { value: new THREE.Color() }, cloud: { value: 0.5 }
    };
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: W.skyU,
      vertexShader: 'varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; uniform vec3 sunDir; uniform vec3 sunCol;
        uniform vec3 cloudCol; uniform vec3 cloudShade; uniform float cloud; varying vec3 vDir;
        float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x), mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x), f.y); }
        float fbm(vec2 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=0.5; } return s; }
        void main(){ vec3 d=normalize(vDir); float h=d.y;
          vec3 c=mix(hor, top, pow(max(h,0.0),0.42));
          float s=max(dot(d,sunDir),0.0);
          if(h>0.0){                                         // a flat cumulus deck, lit from the sun side
            vec2 uv=d.xz/(h+0.14)*1.15+vec2(3.1,1.7);
            float n=fbm(uv), thr=mix(0.74,0.32,cloud);
            float cov=smoothstep(thr,thr+0.2,n)*smoothstep(0.0,0.05,h);
            float thick=smoothstep(thr+0.06,thr+0.4,n);
            float lit=clamp(0.55+0.9*(fbm(uv+sunDir.xz*0.22)-n),0.0,1.0);
            vec3 cc=mix(cloudCol,cloudShade,thick*(1.0-lit*0.7))+sunCol*pow(s,10.0)*0.25;
            c=mix(c,cc,cov*0.94);
          }
          c=mix(c, gnd, smoothstep(0.0,-0.1,h));
          c+=sunCol*(pow(s,900.0)*6.0+pow(s,48.0)*0.35+pow(s,6.0)*0.12)*step(-0.05,h);
          gl_FragColor=vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`
    });
    W.sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), skyMat);
    W.sky.frustumCulled = false;
    scene.add(W.sky);
    // what the paintwork reflects: the same sky, a dark treeline and the tarmac
    W.envScene = new THREE.Scene();
    W.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
    W.envTrees = new THREE.MeshBasicMaterial({ side: THREE.BackSide }); W.envGround = new THREE.MeshBasicMaterial();
    const et = new THREE.Mesh(new THREE.CylinderGeometry(40, 40, 3.2, 40, 1, true), W.envTrees); et.position.y = 1.6; W.envScene.add(et);
    const eg = new THREE.Mesh(new THREE.CircleGeometry(48, 40), W.envGround); eg.rotation.x = -Math.PI / 2; eg.position.y = -1.4; W.envScene.add(eg);
    W.pmrem = new THREE.PMREMGenerator(r);
    scene.fog = new THREE.Fog(0xffffff, 150, 800);

    // ---- lights
    W.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); scene.add(W.hemi);
    const sun = W.sun = new THREE.DirectionalLight(0xffffff, 3);
    sun.castShadow = true;
    const ms = W.lowSpec ? 2048 : 4096;
    sun.shadow.mapSize.set(ms, ms);
    const sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 10; sc.far = 220;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
    // Buildings hidden from the view (layer 2) must still cast shadows. three r128 picks shadow casters by the layers
    // of the camera being rendered, so the map is refreshed through this one: it sees both layers and looks at empty sky.
    W.shadowCam = new THREE.PerspectiveCamera(10, 1, 0.1, 1); W.shadowCam.position.set(0, 900, 0); W.shadowCam.lookAt(0, 1800, 0); W.shadowCam.layers.enable(2);
    W.shadowRT = new THREE.WebGLRenderTarget(1, 1);
    scene.add(sun, sun.target);
    W.sunDir = new THREE.Vector3(0, 1, 0);

    buildYard();
    buildRain();
    initPost();
    initRefl();
    W.setTime('day');
    W.resize();
  };

  function buildYard() {
    const T = TS.Tex, scene = W.scene, L = W.LOT, hw = L.w / 2, hd = L.d / 2;
    const yard = W.yard = new THREE.Group(); scene.add(yard);
    // asphalt
    const a = T.asphalt([L.w / 3.5, L.d / 3.5]);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(L.w, L.d), new THREE.MeshStandardMaterial({
      map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(0.9, 0.9), envMapIntensity: 0.55
    }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; yard.add(ground);
    W.ground = ground; W.wetU.tWetMask.value = T.puddles(L.w, L.d);
    ground.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, W.wetU);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform mat4 uReflMatrix; uniform vec2 uLot; varying vec4 vReflUv; varying vec2 vLotUv; varying vec2 vWorldXZ;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vec4 wpw = modelMatrix * vec4(transformed, 1.0); vReflUv = uReflMatrix * wpw; vLotUv = vec2(wpw.x, -wpw.z) / uLot + 0.5; vWorldXZ = wpw.xz;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform float uWet; uniform float uRain; uniform float uTime; uniform float uReflOn; uniform sampler2D tWetMask; uniform sampler2D tRefl;
          varying vec4 vReflUv; varying vec2 vLotUv; varying vec2 vWorldXZ;
          float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          vec2 ripple(vec2 p, float t){                       // rings spreading from raindrops
            vec2 acc = vec2(0.0);
            for (int i = 0; i < 2; i++) {
              vec2 g = p * (i == 0 ? 2.3 : 3.9) + float(i) * 17.0, c = floor(g), f = fract(g) - 0.5;
              float h = wHash(c), ph = fract(t * (0.7 + h * 0.6) + h * 7.0);
              vec2 d = f - (vec2(wHash(c + 3.1), wHash(c + 7.7)) - 0.5) * 0.5; float r = length(d);
              acc += normalize(d + 1e-4) * sin((r - ph * 0.45) * 60.0) * smoothstep(0.06, 0.0, abs(r - ph * 0.45)) * (1.0 - ph);
            }
            return acc;
          }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float wMask = texture2D(tWetMask, vLotUv).r;
          float puddle = uWet * smoothstep(0.22, 0.6, wMask), damp = uWet * (0.72 + 0.28 * wMask);
          diffuseColor.rgb *= mix(1.0, 0.5, damp);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.4, damp * 0.85); roughnessFactor = mix(roughnessFactor, 0.045, puddle);`)
        .replace('#include <normal_fragment_maps>', `vec3 flatN = normal;
          #include <normal_fragment_maps>
          vec2 rip = ripple(vWorldXZ, uTime) * uRain * puddle;
          normal = normalize(mix(normal, flatN, puddle * 0.94) + (viewMatrix * vec4(rip.x, 0.0, rip.y, 0.0)).xyz * 0.3);`)
        .replace('#include <tonemapping_fragment>', `{
            float ndv = clamp(dot(normalize(mix(normal, flatN, 0.75)), normalize(vViewPosition)), 0.0, 1.0);
            float fres = 0.05 + 0.95 * pow(1.0 - ndv, 2.6);
            vec2 ruv = vReflUv.xy / vReflUv.w + (normal - flatN).xy * 0.035;
            vec3 rc = texture2D(tRefl, ruv, mix(2.2, 0.0, puddle)).rgb;
            rc = rc / max(vec3(0.05), 1.25 - rc) * 0.62;           // roughly undo the tone curve; it is applied again below
            gl_FragColor.rgb = mix(gl_FragColor.rgb, rc, clamp(uReflOn * uWet * fres * mix(0.62, 1.0, puddle), 0.0, 0.96));
          }
          #include <tonemapping_fragment>`);
    };
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(L.w, L.d), new THREE.MeshStandardMaterial({
      map: T.lotDecal(L.w, L.d), transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    }));
    decal.rotation.x = -Math.PI / 2; decal.position.y = 0.003; decal.receiveShadow = true; decal.renderOrder = 1; yard.add(decal);
    // faded perimeter line
    const pm = TS.Props.mats();
    const e = 1.2;
    for (const [x0, z0, x1, z1] of [[-hw + e, -hd + e, hw - e, -hd + e], [-hw + e, hd - e, hw - e, hd - e], [-hw + e, -hd + e, -hw + e, hd - e], [hw - e, -hd + e, hw - e, hd - e]])
      yard.add(TS.Props.stripe(x0, z0, x1, z1, 0.12, pm.paintY, 0.006));
    // kerb ring + paved apron + grass
    const kerbM = pm.kerb, apron = 3.2;
    const box = (w, h, d, x, y, z, mat, su, sv) => {
      const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (su || 1), uv.getY(i) * (sv || 1));
      const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; yard.add(m); return m;
    };
    box(L.w + 0.6, 0.16, 0.3, 0, 0.08, -hd - 0.15, kerbM, L.w / 1.2, 0.3); box(L.w + 0.6, 0.16, 0.3, 0, 0.08, hd + 0.15, kerbM, L.w / 1.2, 0.3);
    box(0.3, 0.16, L.d, -hw - 0.15, 0.08, 0, kerbM, 0.3, L.d / 1.2); box(0.3, 0.16, L.d, hw + 0.15, 0.08, 0, kerbM, 0.3, L.d / 1.2);
    const pav = new THREE.MeshStandardMaterial({ map: T.pavers([1, 1]), roughness: 0.92 });
    W.wettable.push({ m: pav, rough: [0.92, 0.5], dim: 0.66 }, { m: kerbM, rough: [0.9, 0.55], dim: 0.74 });
    const apronMesh = (w, d, x, z) => {
      const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.6, uv.getY(i) * d / 1.6);
      const m = new THREE.Mesh(g, pav); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.15, z); m.receiveShadow = true; yard.add(m);
    };
    apronMesh(L.w + 0.6 + apron * 2, apron, 0, -hd - 0.3 - apron / 2); apronMesh(L.w + 0.6 + apron * 2, apron, 0, hd + 0.3 + apron / 2);
    apronMesh(apron, L.d + 0.6, -hw - 0.3 - apron / 2, 0); apronMesh(apron, L.d + 0.6, hw + 0.3 + apron / 2, 0);
    // grass is laid as four slabs around the yard, never underneath it
    const grassM = new THREE.MeshStandardMaterial({ map: T.grass([1, 1]), roughness: 1, color: TS.C(0xb9c4a4), envMapIntensity: 0.2 });
    W.wettable.push({ m: grassM, rough: [1, 0.8], dim: 0.8 });
    const ox = hw + 0.3 + apron - 0.05, oz = hd + 0.3 + apron - 0.05, far = 1100;
    const slab = (x0, x1, z0, z1) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 9, uv.getY(i) * (z1 - z0) / 9);
      const m = new THREE.Mesh(g, grassM); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.1, (z0 + z1) / 2); m.receiveShadow = true; yard.add(m);
    };
    slab(-far, far, -far, -oz); slab(-far, far, oz, far); slab(-far, -ox, -oz, oz); slab(ox, far, -oz, oz);

    buildSurroundings(yard, box, pav, pm);
    // hedges on the far side and flanks
    const hedgeM = new THREE.MeshStandardMaterial({ map: T.foliage(), roughness: 1, color: TS.C(0xb8c8b0) });
    hedgeM.map.repeat.set(10, 1);
    const hz = -hd - apron - 1.2;
    for (const [x0, x1] of [[-hw - 2, -7], [7, hw + 2]]) box(x1 - x0, 1.5, 1.3, (x0 + x1) / 2, 0.72, hz, hedgeM, (x1 - x0) / 12, 1);
    box(1.3, 1.5, L.d * 0.62, -hw - apron - 1.2, 0.72, -hd * 0.3, hedgeM, L.d / 18, 1);
    box(1.3, 1.5, L.d * 0.62, hw + apron + 1.2, 0.72, -hd * 0.3, hedgeM, L.d / 18, 1);

    // sign
    const post = new THREE.MeshStandardMaterial({ color: TS.C(0x8a8f96), roughness: 0.4, metalness: 0.8 });
    const sgn = new THREE.Group();
    for (const sx of [-1.7, 1.7]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 10), post); p.position.set(sx, 1.7, 0); p.castShadow = true; sgn.add(p); }
    const face = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.1, 0.06), [post, post, post, post, new THREE.MeshStandardMaterial({ map: T.signFace(), roughness: 0.45 }), post]);
    face.position.y = 2.6; face.castShadow = true; sgn.add(face);
    W.signFaceMat = face.material[4];
    sgn.position.set(0, 0.15, -hd - 1.9); yard.add(sgn);

    // lamp posts
    W.lampMat = new THREE.MeshStandardMaterial({ color: TS.C(0xe8e8e0), emissive: TS.C(0xffe2b0), emissiveIntensity: 0 });
    W.lamps = [];
    const poleG = new THREE.CylinderGeometry(0.07, 0.1, 7.4, 10), armG = new THREE.BoxGeometry(2.0, 0.08, 0.1), headG = new THREE.BoxGeometry(0.7, 0.1, 0.3), glowG = new THREE.BoxGeometry(0.6, 0.02, 0.24);
    const lampAt = (x, z, lit) => {
      const g = new THREE.Group(), dir = Math.atan2(-z, -x);
      const pole = new THREE.Mesh(poleG, post); pole.position.y = 3.7; pole.castShadow = true;
      const arm = new THREE.Mesh(armG, post); arm.position.set(0.95, 7.36, 0);
      const head = new THREE.Mesh(headG, post); head.position.set(2.1, 7.34, 0);
      const glow = new THREE.Mesh(glowG, W.lampMat); glow.position.set(2.1, 7.28, 0);
      g.add(pole, arm, head, glow); g.position.set(x, 0.15, z);
      g.rotation.y = Math.abs(z) > hd ? (z < 0 ? -Math.PI / 2 : Math.PI / 2) : (x < 0 ? 0 : Math.PI);
      yard.add(g);
      if (lit) {
        const pl = new THREE.PointLight(TS.C(0xffd9a0), 0, 52, 2);
        const o = new THREE.Vector3(2.1, 7.1, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y);
        pl.position.set(x + o.x, 0.15 + o.y, z + o.z); W.scene.add(pl); W.lamps.push(pl);
      }
      void dir;
    };
    const lz = hd + 1.2, lx = hw + 1.2;
    lampAt(-hw * 0.5, -lz, true); lampAt(hw * 0.5, -lz, true); lampAt(-hw * 0.5, lz, true); lampAt(hw * 0.5, lz, true);
    lampAt(-lx, 0, false); lampAt(lx, 0, false);

    // trees
    const rand = U.rng(77), spots = [];
    for (let i = 0; i < 64; i++) {
      const side = Math.floor(rand() * 4), o = 8 + rand() * 46;
      let x, z;
      if (side === 0) { x = (rand() - 0.5) * (L.w + 80); z = -hd - o; }
      else if (side === 1) { x = (rand() - 0.5) * (L.w + 80); z = hd + o + 6; }
      else if (side === 2) { x = -hw - o; z = (rand() - 0.5) * (L.d + 60); }
      else { x = hw + o; z = (rand() - 0.5) * (L.d + 60); }
      if (Math.abs(x) < 8 && z < 0 && z > -hd - 12) continue;
      if (z < -hd - 9 && z > -hd - 36 && x > -44 && x < 44) continue;          // the buildings stand here
      if (z > hd + 2 && z < hd + 16.5) continue;                               // and the road runs here
      spots.push([x, z, 0.8 + rand() * 0.9]);
    }
    const trunkM = new THREE.MeshStandardMaterial({ color: TS.C(0x3d2f24), roughness: 1 });
    // canopies are clouds of leaf cards facing outward from a dark core, so they shade like a volume
    const lt = T.leaves();
    const leafM = new THREE.MeshStandardMaterial({ map: lt, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.25 });
    const leafD = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: lt, alphaTest: 0.45 });
    const cardG = new THREE.PlaneGeometry(1, 1), coreG = new THREE.IcosahedronGeometry(1, 1), CARDS = 80;
    const coreM = new THREE.MeshStandardMaterial({ color: TS.C(0x21401c), roughness: 1, envMapIntensity: 0 });
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.26, 1, 7), trunkM, spots.length);
    const leaves = new THREE.InstancedMesh(cardG, leafM, spots.length * CARDS), cores = new THREE.InstancedMesh(coreG, coreM, spots.length);
    const d = new THREE.Object3D(), col = new THREE.Color(), up = new THREE.Vector3(0, 0, 1), dirv = new THREE.Vector3();
    spots.forEach((s, i) => {
      const h = 2.6 * s[2], R = (2.3 + rand() * 0.7) * s[2], cy = h + R * 0.72;
      d.position.set(s[0], h / 2, s[1]); d.scale.set(s[2], h, s[2]); d.rotation.set(0, 0, 0); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
      d.position.set(s[0], cy, s[1]); d.scale.set(R * 0.6, R * 0.55, R * 0.6); d.updateMatrix(); cores.setMatrixAt(i, d.matrix);
      const hue = 0.23 + rand() * 0.08;
      for (let k = 0; k < CARDS; k++) {
        const u = rand() * 2 - 1, a = rand() * 6.283, q = Math.sqrt(1 - u * u), rr = R * (0.5 + rand() * 0.5);
        dirv.set(q * Math.cos(a), u * 0.86 + 0.1, q * Math.sin(a)).normalize();
        d.position.set(s[0] + dirv.x * rr, cy + dirv.y * rr * 0.9, s[1] + dirv.z * rr);
        d.quaternion.setFromUnitVectors(up, dirv); d.rotateZ(rand() * 6.283); d.rotateX((rand() - 0.5) * 0.9);
        const sc = (2.0 + rand() * 1.4) * s[2]; d.scale.set(sc, sc, sc); d.updateMatrix();
        leaves.setMatrixAt(i * CARDS + k, d.matrix);
        col.setHSL(hue + (rand() - 0.5) * 0.04, 0.42 + rand() * 0.2, 0.44 + rand() * 0.22 + dirv.y * 0.1).convertSRGBToLinear(); leaves.setColorAt(i * CARDS + k, col);
      }
    });
    leaves.customDepthMaterial = leafD;
    trunks.castShadow = leaves.castShadow = cores.castShadow = true; leaves.receiveShadow = true;
    trunks.frustumCulled = leaves.frustumCulled = cores.frustumCulled = false;
    yard.add(trunks, cores, leaves);
    // far treeline
    const tl = T.treeline(); tl.repeat.set(14, 1);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(380, 380, 30, 64, 1, true), new THREE.MeshBasicMaterial({ color: TS.C(0x24382a), map: tl, alphaTest: 0.5, side: THREE.BackSide, fog: true }));
    ring.position.y = 14; yard.add(ring); W.treeRing = ring;
  }

  /* ---------- what lies beyond the kerb: a retail unit and an office to the north, a street to the south,
     knee rails on the flanks, and the usual car-park clutter. None of it is solid; the yard kerb keeps you in. ---------- */
  function buildSurroundings(yard, box, pav, pm) {
    const T = TS.Tex, L = W.LOT, hw = L.w / 2, hd = L.d / 2, glow = W.glowMats = [];
    const lit = (o, g) => { const m = new THREE.MeshStandardMaterial(Object.assign({ emissive: TS.C(0xffffff), emissiveIntensity: 0, roughness: 0.7, envMapIntensity: 0.5 }, o)); m.userData.glow = g; glow.push(m); return m; };
    const plain = (hex, rough) => new THREE.MeshStandardMaterial({ color: TS.C(hex), roughness: rough == null ? 0.8 : rough });
    const roofM = plain(0x2b2d30, 0.95), metalM = new THREE.MeshStandardMaterial({ color: TS.C(0x9aa0a6), roughness: 0.45, metalness: 0.7 });
    const building = (x0, x1, zFront, depth, h, mat, tw, th) => {
      const w = x1 - x0, g = new THREE.BoxGeometry(w, h, depth), uv = g.attributes.uv;
      for (let i = 0; i < 24; i++) { const f = Math.floor(i / 4); if (f === 2 || f === 3) continue; uv.setXY(i, uv.getX(i) * (f < 2 ? depth : w) / tw, uv.getY(i) * h / th); }
      const m = new THREE.Mesh(g, [mat, mat, roofM, roofM, mat, mat]); m.position.set((x0 + x1) / 2, h / 2 + 0.1, zFront - depth / 2); m.receiveShadow = true; yard.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, depth + 0.3), metalM); cap.position.set((x0 + x1) / 2, h + 0.2, zFront - depth / 2); yard.add(cap);
      const rand = U.rng(Math.round(x0 * 7 + h));
      for (let i = 0; i < 4; i++) { const u = new THREE.Mesh(new THREE.BoxGeometry(1.6 + rand() * 1.6, 0.9 + rand() * 0.6, 1.4 + rand()), metalM); u.position.set(x0 + 3 + rand() * (w - 6), h + 0.8, zFront - 3 - rand() * (depth - 6)); yard.add(u); }
    };
    // north: forecourt paving, a three-unit retail shed and a four-storey brick office
    const zF = -hd - 13;
    const fc = new THREE.PlaneGeometry(92, 5.5), fuv = fc.attributes.uv; for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * 92 / 1.6, fuv.getY(i) * 5.5 / 1.6);
    const fcm = new THREE.Mesh(fc, pav); fcm.rotation.x = -Math.PI / 2; fcm.position.set(0, 0.115, zF + 2.75); fcm.receiveShadow = true; yard.add(fcm);
    const retail = T.facadeRetail(), office = T.facadeOffice();
    building(-42, 6, zF, 22, 8, lit({ map: retail.map, emissiveMap: retail.emissiveMap }, 0.62), 8, 8);
    building(14, 38, zF, 18, 14.4, lit({ map: office.map, emissiveMap: office.emissiveMap }, 0.8), 6, 7.2);
    [['HOME & GARDEN', '#1d6a44', '#f4f2e8', -34], ['CYCLE DEPOT', '#b3261e', '#ffffff', -18], ['THE YARD CAFÉ', '#22262c', '#f5c518', -2]].forEach(([txt, bg, fg, x]) => {
      const t = T.shopSign(txt, bg, fg), s = new THREE.Mesh(new THREE.BoxGeometry(9, 1.05, 0.12), lit({ map: t.map, emissiveMap: t.emissiveMap }, 0.55));
      s.position.set(x, 4.18, zF + 0.08); yard.add(s);
      const cn = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 1.5), metalM); cn.position.set(x, 3.55, zF + 0.75); cn.castShadow = true; yard.add(cn);
    });
    // south: a two-lane street with a far pavement and a brick wall
    const z0 = hd + 0.3 + 3.2, rw = 7.6, as = T.asphalt([1, 1]);
    const strip = (w, d, x, y, z, mat, su, sv) => { const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; yard.add(m); return m; };
    const roadM = new THREE.MeshStandardMaterial({ map: as.map, normalMap: as.normalMap, roughnessMap: as.roughnessMap, roughness: 1, color: TS.C(0xd9d9d9), envMapIntensity: 0.5 });
    W.wettable.push({ m: roadM, rough: [1, 0.4], dim: 0.55, env: [0.5, 1.3] });
    strip(340, rw, 0, 0.112, z0 + 0.15 + rw / 2, roadM, 340 / 3.5, rw / 3.5);
    const dash = T.roadDash(), dm = new THREE.MeshStandardMaterial({ map: dash, transparent: true, alphaTest: 0.5, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    strip(340, 0.12, 0, 0.116, z0 + 0.15 + rw / 2, dm, 340 / 9, 1);
    for (const dz of [0.45, 0.62, rw - 0.45, rw - 0.62]) strip(340, 0.08, 0, 0.116, z0 + 0.15 + dz, pm.paintY, 340 / 1.6, 0.05);
    box(340, 0.14, 0.2, 0, 0.17, z0 + 0.15 + rw + 0.1, pm.kerb, 340 / 1.2, 0.2);
    strip(340, 2.4, 0, 0.235, z0 + 0.15 + rw + 0.2 + 1.2, pav, 340 / 1.6, 2.4 / 1.6);
    const brick = new THREE.MeshStandardMaterial({ map: office.map, roughness: 0.9 });
    const wall = new THREE.BoxGeometry(340, 1.1, 0.24), wuv = wall.attributes.uv; for (let i = 0; i < wuv.count; i++) wuv.setXY(i, wuv.getX(i) * 340 / 6, 0.012 + wuv.getY(i) * 0.07);
    const wm = new THREE.Mesh(wall, brick); wm.position.set(0, 0.78, z0 + 0.15 + rw + 2.75); wm.castShadow = true; yard.add(wm);
    box(340, 0.07, 0.32, 0, 1.36, z0 + 0.15 + rw + 2.75, pm.kerb, 340 / 1.2, 0.3);
    // knee rails down both flanks
    const timber = plain(0x5a4633, 0.9), rz = 2 * (hd + 0.3 + 3.2), ox = hw + 0.3 + 3.2 + 0.5;
    const nPost = Math.floor(rz / 1.8) + 1, posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.5, 0.11), timber, nPost * 2), d = new THREE.Object3D();
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < nPost; i++) { d.position.set(s ? ox : -ox, 0.35, -rz / 2 + i * 1.8); d.updateMatrix(); posts.setMatrixAt(s * nPost + i, d.matrix); }
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, rz), timber); r.position.set(s ? ox : -ox, 0.55, 0); r.castShadow = true; yard.add(r);
    }
    posts.castShadow = true; yard.add(posts);
    // clutter on the paved apron: pay machine, bins, a service cabinet, pole signs
    const pmm = new THREE.MeshStandardMaterial({ map: T.payMachine(), roughness: 0.5 }), dark = plain(0x1b1d20, 0.6);
    const pay = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.34), [dark, dark, dark, dark, pmm, dark]); pay.position.set(-9, 0.9, -hd - 1.5); pay.castShadow = true; yard.add(pay);
    const binG = new THREE.CylinderGeometry(0.27, 0.24, 0.9, 14), lidG = new THREE.CylinderGeometry(0.29, 0.29, 0.07, 14), binM = plain(0x1f2a24, 0.55);
    for (const [bx, bz] of [[11, -hd - 1.6], [-22, -hd - 1.6], [hw + 1.7, 9], [-hw - 1.7, -6], [-14, zF + 1], [22, zF + 1]]) {
      const b = new THREE.Mesh(binG, binM); b.position.set(bx, 0.6, bz); b.castShadow = true; yard.add(b);
      const l = new THREE.Mesh(lidG, dark); l.position.set(bx, 1.08, bz); yard.add(l);
    }
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.42), plain(0x35493c, 0.6)); cab.position.set(26, 0.72, -hd - 1.7); cab.castShadow = true; yard.add(cab);
    const poleG = new THREE.CylinderGeometry(0.035, 0.035, 2.6, 8), discG = new THREE.CylinderGeometry(0.3, 0.3, 0.02, 24);
    const face = new THREE.MeshStandardMaterial({ map: T.roundSign('5'), roughness: 0.5 });
    for (const [sx, sz, ry] of [[-hw - 1.4, 14, Math.PI / 2], [hw + 1.4, -14, -Math.PI / 2], [-26, hd + 1.4, 0], [26, hd + 1.4, 0]]) {
      const p = new THREE.Mesh(poleG, metalM); p.position.set(sx, 1.45, sz); p.castShadow = true; yard.add(p);
      const dsc = new THREE.Mesh(discG, [metalM, face, face]); dsc.rotation.set(Math.PI / 2, 0, ry); dsc.position.set(sx, 2.5, sz); yard.add(dsc);
    }
  }

  /* ---------- rain: streaks that stay put in the world while the camera moves through them ---------- */
  function buildRain() {
    const N = 1500, seed = new Float32Array(N * 6), end = new Float32Array(N * 2), rand = U.rng(404);
    for (let i = 0; i < N; i++) { const a = rand(), b = rand(), c = rand(); seed.set([a, b, c, a, b, c], i * 6); end[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    W.rainU = { uTime: W.wetU.uTime, uCam: { value: new THREE.Vector3() }, uOpacity: { value: 0.5 } };
    const m = new THREE.ShaderMaterial({
      uniforms: W.rainU, transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute vec3 aSeed; attribute float aEnd; uniform float uTime; uniform vec3 uCam; varying float vA;
        void main(){ const vec3 B = vec3(36.0, 15.0, 36.0);
          float fall = 15.0 + aSeed.y * 6.0;
          vec3 p = vec3((fract(aSeed.x - uCam.x / B.x) - 0.5) * B.x + uCam.x, fract(aSeed.y * 7.0 - uTime * fall / B.y) * B.y, (fract(aSeed.z - uCam.z / B.z) - 0.5) * B.z + uCam.z);
          p += vec3(0.07, 1.0, 0.03) * aEnd * (0.5 + aSeed.z * 0.35);
          vA = (0.4 + 0.6 * aSeed.x) * smoothstep(0.0, 1.2, p.y) * (1.0 - aEnd * 0.6);
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'uniform float uOpacity; varying float vA; void main(){ gl_FragColor = vec4(0.8, 0.85, 0.9, uOpacity * vA); }'
    });
    W.rain = new THREE.LineSegments(g, m); W.rain.frustumCulled = false; W.rain.renderOrder = 6; W.rain.visible = false; W.scene.add(W.rain);
  }

  /* ---------- the wet ground mirrors the scene: draw it once more from below the tarmac ---------- */
  function initRefl() {
    const R = W.refl = { ok: W.renderer.capabilities.isWebGL2, want: true, cam: new THREE.PerspectiveCamera() };
    if (!R.ok) return;
    R.rt = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, generateMipmaps: true });
    W.wetU.tRefl.value = R.rt.texture;
  }
  const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function renderRefl() {
    const R = W.refl, cam = W.camera, v = R.cam, r = W.renderer;
    cam.updateMatrixWorld();
    _p.setFromMatrixPosition(cam.matrixWorld);
    _t.set(0, 0, -1).applyQuaternion(cam.quaternion).add(_p); _u.set(0, 1, 0).applyQuaternion(cam.quaternion);
    v.position.set(_p.x, -_p.y, _p.z); v.up.set(_u.x, -_u.y, _u.z); v.lookAt(_t.x, -_t.y, _t.z);
    v.projectionMatrix.copy(cam.projectionMatrix); v.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    W.wetU.uReflMatrix.value.copy(BIAS).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const rain = W.rain.visible; W.ground.visible = false; W.rain.visible = false;      // the mirror must not see itself
    r.setRenderTarget(R.rt); r.render(W.scene, v);
    W.ground.visible = true; W.rain.visible = rain;
  }

  W.setWeather = (w) => { W.weather = w === 'rain' ? 'rain' : 'dry'; W.setTime(W.time || 'day'); };
  W.setTime = (key) => {
    key = TS.own(TIMES, key) ? key : 'day';
    const base = TIMES[key], rain = W.weather === 'rain', w = WET[key];
    // in rain the sky closes in, the sun weakens and headlights come on
    const t = rain ? Object.assign({}, base, {
      sunI: base.sunI * w.sun, hemiI: base.hemiI * 1.12, cloud: 0.94, cloudCol: w.cloudCol, cloudLum: w.cloudLum, cloudShade: w.cloudShade, head: true,
      fog: [base.fog[0] * 0.45, base.fog[1] * 0.6], exp: base.exp * 1.07, bloom: base.bloom + (key === 'night' ? 0.1 : 0.25), bloomAt: base.bloomAt - (key === 'night' ? 0 : 0.06), glow: key === 'day' ? 0xdad8d0 : base.glow
    }) : base;
    W.time = key; W.timeDef = t;
    const el = U.rad(t.sunEl), az = U.rad(t.sunAz);
    W.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    W.sun.color.setHex(t.sunCol).convertSRGBToLinear(); W.sun.intensity = t.sunI;
    W.hemi.color.setHex(t.hemiSky).convertSRGBToLinear(); W.hemi.groundColor.setHex(t.hemiGnd).convertSRGBToLinear(); W.hemi.intensity = t.hemiI;
    W.skyU.top.value.setHex(t.top).convertSRGBToLinear(); W.skyU.hor.value.setHex(t.hor).convertSRGBToLinear(); W.skyU.gnd.value.setHex(t.gnd).convertSRGBToLinear();
    if (rain) { W.skyU.top.value.lerp(TS.C(w.top), w.mix); W.skyU.hor.value.lerp(TS.C(w.hor), w.mix); }
    W.skyU.sunDir.value.copy(W.sunDir); W.skyU.sunCol.value.setHex(t.glow).convertSRGBToLinear().multiplyScalar(rain ? 0.45 : 1);
    W.skyU.cloud.value = t.cloud; W.skyU.cloudCol.value.setHex(t.cloudCol).convertSRGBToLinear().multiplyScalar(t.cloudLum); W.skyU.cloudShade.value.setHex(t.cloudShade).convertSRGBToLinear();
    // wet surfaces, falling rain, and the haze and grade that go with the look
    W.wetU.uWet.value = rain ? 1 : 0; W.wetU.uRain.value = rain ? 1 : 0; if (W.rain) W.rain.visible = rain;
    for (const x of W.wettable) { x.m.roughness = x.rough[rain ? 1 : 0]; if (!x.base) x.base = x.m.color.clone(); x.m.color.copy(x.base).multiplyScalar(rain ? x.dim : 1); if (x.env) x.m.envMapIntensity = x.env[rain ? 1 : 0]; }
    if (W.post && W.post.mOut) {
      const g = (rain ? GRADE_WET : GRADE)[key], u = W.post.mOut.uniforms;
      u.haze.value = g.haze; u.hazeCol.value.setHex(g.hazeCol); u.glowCol.value.setHex(g.glow); u.sunDir.value.copy(W.sunDir);
      u.lift.value.fromArray(g.lift); u.gain.value.fromArray(g.gain); u.sat.value = g.sat; u.vig.value = g.vig;
    }
    const dayness = Math.min(1, t.sunI / 2.6) * (key === 'night' ? 0.25 : 1);
    W.envTrees.color.setHex(0x1b2b1e).convertSRGBToLinear().multiplyScalar(0.25 + dayness); W.envGround.color.setHex(0x2c2d30).convertSRGBToLinear().multiplyScalar(0.2 + dayness * 1.3);
    if (W.post) { W.post.bloomGain = t.bloom; if (W.post.mBright) W.post.mBright.uniforms.at.value = t.bloomAt; }
    W.scene.fog.color.copy(W.skyU.hor.value); W.scene.fog.near = t.fog[0]; W.scene.fog.far = t.fog[1];
    W.treeRing.material.color.copy(W.skyU.hor.value).lerp(TS.C(key === 'night' ? 0x020304 : 0x1c3a22), rain ? 0.72 : 0.9);
    W.renderer.toneMappingExposure = t.exp;
    W.lampMat.emissiveIntensity = t.lamps * 3.2;
    for (const m of W.glowMats || []) m.emissiveIntensity = m.userData.glow * (t.lamps > 0.9 ? 1 : t.lamps * 1.6);
    W.pickLamps();
    if (W.envRT) W.envRT.dispose();
    W.envRT = W.pmrem.fromScene(W.envScene, 0.02);
    W.scene.environment = W.envRT.texture;
    W.envGain = t.env;
    W.setShadowFocus(W.focusX || 0, W.focusZ || 0, true);
    W.dirtyShadow = true;
  };

  W.setShadowFocus = (x, z, force) => {
    const sx = Math.round(x / 2) * 2, sz = Math.round(z / 2) * 2;
    if (!force && sx === W.focusX && sz === W.focusZ) return;
    W.focusX = sx; W.focusZ = sz;
    W.sun.target.position.set(sx, 0, sz);
    W.sun.position.set(sx + W.sunDir.x * 110, W.sunDir.y * 110, sz + W.sunDir.z * 110);
    W.sun.target.updateMatrixWorld();
    W.dirtyShadow = true;
  };

  W.applyRig = () => {
    const r = W.rig, c = W.camera, hd = Math.cos(r.pitch) * r.dist;
    c.position.set(r.tx + Math.cos(r.yaw) * hd, r.ty + Math.sin(r.pitch) * r.dist, r.tz + Math.sin(r.yaw) * hd);
    c.up.set(0, 1, 0);
    c.lookAt(r.tx, r.ty, r.tz);
  };

  /* ---------- post-processing: contact shading from depth, bloom on lamps and glints, a light grade ----------
     The yard is drawn into a multisampled target with a depth texture; three small passes follow.          */
  const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
  function initPost() {
    const r = W.renderer, P = W.post = { on: false, bloomGain: 0.6, ao: 1 };
    if (!r.capabilities.isWebGL2) return;
    const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false };
    P.rt = new THREE.WebGLMultisampleRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat });
    P.rt.samples = W.lowSpec ? 2 : 4; P.rt.texture.encoding = THREE.sRGBEncoding;
    P.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    P.ao = [new THREE.WebGLRenderTarget(4, 4, opt), new THREE.WebGLRenderTarget(4, 4, opt)];
    P.bl = [new THREE.WebGLRenderTarget(4, 4, opt), new THREE.WebGLRenderTarget(4, 4, opt), new THREE.WebGLRenderTarget(4, 4, opt), new THREE.WebGLRenderTarget(4, 4, opt)];
    const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false });
    const DEP = 'uniform sampler2D tDepth; uniform mat4 projInv; vec3 viewPos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 v=projInv*vec4(uv*2.0-1.0,d*2.0-1.0,1.0); return v.xyz/v.w; }';
    P.mAO = mat(`varying vec2 vUv; uniform mat4 proj; uniform float radius; ${DEP}
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        if(texture2D(tDepth,vUv).x>=0.99995){ gl_FragColor=vec4(1.0); return; }
        vec3 p=viewPos(vUv), n=normalize(cross(dFdx(p),dFdy(p)));
        float rot=hash(gl_FragCoord.xy)*6.2832, occ=0.0, rad=min(radius, -p.z*0.12);
        for(int i=0;i<10;i++){
          float fi=float(i), a=rot+fi*2.39996, rr=rad*sqrt((fi+0.5)/10.0);
          vec4 q=proj*vec4(p+vec3(cos(a),sin(a),0.0)*rr,1.0);
          vec3 v=viewPos(q.xy/q.w*0.5+0.5)-p; float d2=dot(v,v);
          occ+=max(dot(n,v)-0.012*(-p.z)*0.1-0.004,0.0)/(d2+0.012)*smoothstep(rad*rad*2.2,rad*rad*0.4,d2);
        }
        gl_FragColor=vec4(vec3(clamp(1.0-occ*0.064,0.0,1.0)),1.0);
      }`, { tDepth: { value: null }, proj: { value: new THREE.Matrix4() }, projInv: { value: new THREE.Matrix4() }, radius: { value: 0.6 } });
    P.mAO.extensions.derivatives = true;
    P.mBlur = mat(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir; ${DEP}
      void main(){ float zc=viewPos(vUv).z, s=0.0, w=0.0;
        for(int i=-3;i<=3;i++){ vec2 uv=vUv+dir*float(i); float z=viewPos(uv).z, k=(4.0-abs(float(i)))/(1.0+abs(z-zc)*14.0); s+=texture2D(tex,uv).r*k; w+=k; }
        gl_FragColor=vec4(vec3(s/w),1.0); }`, { tex: { value: null }, tDepth: { value: null }, projInv: { value: null }, dir: { value: new THREE.Vector2() } });
    P.mBright = mat(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float at;
      void main(){ vec3 c=(texture2D(tex,vUv+px*vec2(-1.0,-1.0)).rgb+texture2D(tex,vUv+px*vec2(1.0,-1.0)).rgb+texture2D(tex,vUv+px*vec2(-1.0,1.0)).rgb+texture2D(tex,vUv+px).rgb)*0.25;
        float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(at,1.0,l),1.0); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, at: { value: 0.93 } });
    P.mGauss = mat(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 dir;
      void main(){ vec3 c=texture2D(tex,vUv).rgb*0.227;
        c+=(texture2D(tex,vUv+dir*1.385).rgb+texture2D(tex,vUv-dir*1.385).rgb)*0.316;
        c+=(texture2D(tex,vUv+dir*3.231).rgb+texture2D(tex,vUv-dir*3.231).rgb)*0.0703;
        gl_FragColor=vec4(c,1.0); }`, { tex: { value: null }, dir: { value: new THREE.Vector2() } });
    P.mOut = mat(`varying vec2 vUv; uniform sampler2D tScene; uniform sampler2D tAO; uniform sampler2D tB1; uniform sampler2D tB2; uniform float bloom; uniform float ao; uniform float time;
      uniform mat4 camWorld; uniform vec3 sunDir; uniform vec3 hazeCol; uniform vec3 glowCol; uniform float haze; uniform vec3 lift; uniform vec3 gain; uniform float sat; uniform float vig; ${DEP}
      float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){
        vec3 c=texture2D(tScene,vUv).rgb;
        c*=mix(1.0,texture2D(tAO,vUv).r,ao);
        // air: distance washes things towards the haze colour, warmer and brighter looking into the light
        float dz=texture2D(tDepth,vUv).x; vec3 pv=viewPos(vUv); float dist=length(pv);
        vec3 dw=normalize((camWorld*vec4(pv,0.0)).xyz);
        float sunAmt=pow(max(dot(dw,sunDir),0.0),5.0), f=(1.0-exp(-dist*haze))*(dz>=0.99995?0.3:1.0);
        c=mix(c,mix(hazeCol,glowCol,sunAmt),f*0.86)+glowCol*sunAmt*f*0.22;
        c+=(texture2D(tB1,vUv).rgb*0.55+texture2D(tB2,vUv).rgb*0.75)*bloom;
        c=clamp(c,0.0,1.0);
        c=c*gain+lift*(1.0-c);                                   // grade: tint the lights and the shadows
        float g=dot(c,vec3(0.299,0.587,0.114));
        c=mix(vec3(g),c,sat);
        c=c*c*(3.0-2.0*c)*0.22+c*0.78;                           // gentle contrast curve
        vec2 q=vUv-0.5; c*=1.0-dot(q,q)*vig;                     // vignette
        c+=(hash(gl_FragCoord.xy+time)-0.5)*0.012;               // grain, which also hides banding
        gl_FragColor=vec4(c,1.0); }`, { tScene: { value: null }, tAO: { value: null }, tB1: { value: null }, tB2: { value: null }, bloom: { value: 0.6 }, ao: { value: 1 }, time: { value: 0 },
      tDepth: { value: null }, projInv: { value: null }, camWorld: { value: new THREE.Matrix4() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, hazeCol: { value: new THREE.Color() }, glowCol: { value: new THREE.Color() },
      haze: { value: 0.001 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.07 }, vig: { value: 0.42 } });
    P.scene = new THREE.Scene(); P.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    P.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), P.mOut); P.quad.frustumCulled = false; P.scene.add(P.quad);
    P.on = true;
  }
  function pass(mat, target) { const P = W.post, r = W.renderer; P.quad.material = mat; r.setRenderTarget(target); r.render(P.scene, P.cam); }
  W.setPost = (on) => { if (W.post.rt) W.post.on = !!on; };
  /* graphics quality: pixel density, post-processing, wet-ground mirror, shadow detail */
  /* Every lamp that is lit is worked out for every pixel of every surface, so the lower levels light only the ones
     nearest the action and turn those up a little. The count changes only with the level or the time of day (that
     recompiles the shaders); which lamps they are just follows the car.                                          */
  W.pickLamps = () => {
    if (!W.lamps || !W.timeDef) return;
    const n = Math.min(W.lampMax == null ? 99 : W.lampMax, W.lamps.length), on = W.timeDef.lamps > 0, fx = W.rig ? W.rig.tx : 0, fz = W.rig ? W.rig.tz : 0;
    const d = (l) => (l.position.x - fx) * (l.position.x - fx) + (l.position.z - fz) * (l.position.z - fz);
    W.lamps.slice().sort((a, b) => d(a) - d(b)).forEach((l, i) => { l.visible = on && i < n; l.intensity = W.timeDef.lamps * 1.45 * (n < W.lamps.length ? 1.3 : 1); });
  };
  W.setQuality = (q) => {
    const r = W.renderer, sh = W.sun.shadow;
    W.shadowEvery = q.shEvery;                  // how often the shadows are redrawn while driving: every frame, every other, or 0 for only when the view moves on
    W.lampMax = q.lamps; TS.oneBeam = q.lamps < 4; W.pickLamps();
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
    W.setPost(q.post); W.refl.want = !!q.refl;
    if (sh.mapSize.x !== q.shadow) { sh.mapSize.set(q.shadow, q.shadow); if (sh.map) { sh.map.dispose(); sh.map = null; } W.dirtyShadow = true; }
    W.resize();
  };

  W.resize = () => {
    const c = W.renderer.domElement, w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    W.renderer.setSize(w, h, false);
    if (W.post && W.post.rt) {
      const P = W.post, pr = W.renderer.getPixelRatio(), bw = Math.max(4, Math.round(w * pr)), bh = Math.max(4, Math.round(h * pr));
      P.rt.setSize(bw, bh);
      for (const t of P.ao) t.setSize(Math.ceil(bw / 2), Math.ceil(bh / 2));
      P.bl[0].setSize(Math.ceil(bw / 4), Math.ceil(bh / 4)); P.bl[1].setSize(Math.ceil(bw / 4), Math.ceil(bh / 4));
      P.bl[2].setSize(Math.ceil(bw / 8), Math.ceil(bh / 8)); P.bl[3].setSize(Math.ceil(bw / 8), Math.ceil(bh / 8));
      P.bw = bw; P.bh = bh;
    }
    if (W.refl && W.refl.rt) { const pr = W.renderer.getPixelRatio(); W.refl.rt.setSize(Math.max(8, Math.round(w * pr / 2)), Math.max(8, Math.round(h * pr / 2))); }
    W.vw = w; W.vh = h;
    W.camera.aspect = w / h;
    if (W.shift) W.camera.setViewOffset(w, h, W.shift, 0, w, h); else W.camera.clearViewOffset();
    W.camera.updateProjectionMatrix();
  };

  /* slide the picture sideways so the yard is centred between UI panels */
  W.setShift = (px) => { px = Math.round(px); if (px === W.shift) return; W.shift = px; W.resize(); };
  const ndc = new THREE.Vector2(), hit = new THREE.Vector3();
  W.groundPoint = (cx, cy) => {
    const rect = W.renderer.domElement.getBoundingClientRect();
    ndc.set((cx - rect.left) / rect.width * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    W.ray.setFromCamera(ndc, W.camera);
    return W.ray.ray.intersectPlane(W.groundPlane, hit) ? [hit.x, hit.z] : null;
  };
  /* the same, but onto ramps and raised floors: settle on the height of the ground under the point */
  const tPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  W.terrainPoint = (cx, cy) => {
    let g = W.groundPoint(cx, cy); if (!g || !TS.Ground.list.length) return g;
    for (let i = 0; i < 4; i++) {
      tPlane.constant = -TS.Ground.at(g[0], g[1]);
      if (!W.ray.ray.intersectPlane(tPlane, hit)) break;
      g = [hit.x, hit.z];
    }
    return g;
  };
  const pv = new THREE.Vector3();
  W.project = (x, y, z) => {
    pv.set(x, y, z).project(W.camera);
    return [(pv.x * 0.5 + 0.5) * W.vw, (-pv.y * 0.5 + 0.5) * W.vh, pv.z];
  };

  W.render = () => {
    const r = W.renderer, P = W.post, R = W.refl;
    if ((W.lampTick = (W.lampTick || 0) + 1) % 40 === 0) W.pickLamps();
    if (W.dirtyShadow) { W.dirtyShadow = false; r.shadowMap.needsUpdate = true; W.shadowCam.updateMatrixWorld(); r.setRenderTarget(W.shadowRT); r.render(W.scene, W.shadowCam); }
    W.wetU.uTime.value = (performance.now() / 1000) % 3600; W.camera.updateMatrixWorld(); W.rainU.uCam.value.setFromMatrixPosition(W.camera.matrixWorld);
    // the mirror pass is only worth its cost when the ground is wet and seen at a shallow angle
    const mirror = R && R.ok && R.want && W.wetU.uWet.value > 0 && W.rig.pitch < 1.1;
    if (mirror) renderRefl();
    W.wetU.uReflOn.value = mirror ? 1 : 0;
    if (!P || !P.on) {
      r.setRenderTarget(null); r.setViewport(0, 0, W.vw, W.vh); r.render(W.scene, W.camera);
      return;
    }
    r.setRenderTarget(P.rt); r.render(W.scene, W.camera);
    const cam = W.camera, dep = P.rt.depthTexture;
    // contact shading at half size, then a depth-aware blur
    P.mAO.uniforms.tDepth.value = dep; P.mAO.uniforms.proj.value.copy(cam.projectionMatrix); P.mAO.uniforms.projInv.value.copy(cam.projectionMatrixInverse);
    pass(P.mAO, P.ao[0]);
    const bu = P.mBlur.uniforms; bu.tDepth.value = dep; bu.projInv.value = P.mAO.uniforms.projInv.value;
    bu.tex.value = P.ao[0].texture; bu.dir.value.set(2 / P.bw, 0); pass(P.mBlur, P.ao[1]);
    bu.tex.value = P.ao[1].texture; bu.dir.value.set(0, 2 / P.bh); pass(P.mBlur, P.ao[0]);
    // bloom: bright pixels, blurred at a quarter and an eighth of the size
    P.mBright.uniforms.tex.value = P.rt.texture; P.mBright.uniforms.px.value.set(1 / P.bw, 1 / P.bh); pass(P.mBright, P.bl[0]);
    const gu = P.mGauss.uniforms;
    gu.tex.value = P.bl[0].texture; gu.dir.value.set(4 / P.bw, 0); pass(P.mGauss, P.bl[1]);
    gu.tex.value = P.bl[1].texture; gu.dir.value.set(0, 4 / P.bh); pass(P.mGauss, P.bl[0]);
    gu.tex.value = P.bl[0].texture; gu.dir.value.set(8 / P.bw, 0); pass(P.mGauss, P.bl[3]);
    gu.tex.value = P.bl[3].texture; gu.dir.value.set(0, 8 / P.bh); pass(P.mGauss, P.bl[2]);
    gu.tex.value = P.bl[2].texture; gu.dir.value.set(16 / P.bw, 0); pass(P.mGauss, P.bl[3]);
    gu.tex.value = P.bl[3].texture; gu.dir.value.set(0, 16 / P.bh); pass(P.mGauss, P.bl[2]);
    const ou = P.mOut.uniforms;
    ou.tScene.value = P.rt.texture; ou.tAO.value = P.ao[0].texture; ou.tB1.value = P.bl[0].texture; ou.tB2.value = P.bl[2].texture;
    ou.bloom.value = P.bloomGain; ou.time.value = (performance.now() % 1000) / 1000;
    ou.tDepth.value = dep; ou.projInv.value = P.mAO.uniforms.projInv.value; ou.camWorld.value.copy(cam.matrixWorld);
    P.quad.material = P.mOut; r.setRenderTarget(null); r.setViewport(0, 0, W.vw, W.vh); r.render(P.scene, P.cam);
  };
})();
