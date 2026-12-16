import * as THREE from "three";
import earth from "./earth.json";
import { ports, alternate, type Hub, type Port, type Vessel } from "./model";

const rad = Math.PI / 180;
const position = ([lon, lat]: readonly number[]) =>
  new THREE.Vector3(
    Math.sin(lon * rad) * Math.cos(lat * rad),
    Math.sin(lat * rad),
    Math.cos(lon * rad) * Math.cos(lat * rad),
  );
const midpoint = (a: Port, b: Port) =>
  position(ports[a]).add(position(ports[b])).normalize();
export const color = {
  clear: "#50cdff",
  wait: "#ff8258",
  divert: "#47ffbf",
  selected: "#fff6ac",
};
export const shade = (v: Vessel) =>
  v.diverted ? color.divert : v.wait ? color.wait : color.clear;

// Equirectangular paths preprojected from Natural Earth via world-atlas 2, countries-50m.
function surface() {
  const map = document.createElement("canvas");
  map.width = 4320;
  map.height = 2160;
  const c = map.getContext("2d")!;
  c.fillStyle = "#041931";
  c.fillRect(0, 0, map.width, map.height);
  const land = new Path2D(earth.land);
  c.fillStyle = "#114776";
  c.fill(land, "evenodd");
  c.strokeStyle = "#2a6595";
  c.lineWidth = 1.8;
  c.stroke(new Path2D(earth.borders));
  c.strokeStyle = "#4cb9e6";
  c.lineWidth = 2;
  c.stroke(land);
  c.save();
  c.clip(land, "evenodd");
  c.fillStyle = "#68caff62";
  for (let y = 0; y < map.height; y += 9)
    for (let x = 0; x < map.width; x += 9) c.fillRect(x, y, 3, 3);
  c.restore();
  c.fillStyle = "#50bfff38";
  for (let x = 0; x < map.width; x += 180) c.fillRect(x, 0, 1.5, map.height);
  for (let y = 0; y < map.height; y += 180) c.fillRect(0, y, map.width, 1.5);
  return map;
}

export type State = {
  hub: Hub;
  vessels: Vessel[];
  focus: string;
  zoom: number;
  paused: boolean;
  reset: number;
};

export function createGlobe(
  canvas: HTMLCanvasElement,
  overlay: HTMLDivElement,
  initial: State,
  select: (name: string) => void,
) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
  const map = surface();
  if (!gl) return flatMap(canvas, map, initial);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 12);
  camera.position.z = 5;
  const scene = new THREE.Scene();
  const globe = new THREE.Group();
  scene.add(globe);
  const texture = new THREE.CanvasTexture(map);
  texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
  const sphere = new THREE.SphereGeometry(1, 128, 96);
  sphere.rotateY(-Math.PI / 2);
  const vertexShader = `
 varying vec2 coords;
 varying vec3 n;
 void main(){
 coords=uv;
 n=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
  const planet = new THREE.Mesh(
    sphere,
    new THREE.ShaderMaterial({
      uniforms: { atlas: { value: texture } },
      vertexShader,
      fragmentShader: `
 uniform sampler2D atlas;
 varying vec2 coords;
 varying vec3 n;
 void main(){
 vec3 normal=normalize(n);
 float rim=1.-max(0.,normal.z);
 float sun=max(0.,dot(normal,normalize(vec3(-.6,.8,.7))));
 vec3 base=texture2D(atlas,coords).rgb*(.64+.64*sun);
 vec3 glow=vec3(.08,.42,.88)*pow(rim,2.)+vec3(.5,.85,1.)*pow(rim,9.);
 gl_FragColor=vec4(base+glow,1.);
 }`,
    }),
  );
  globe.add(planet);
  const halo = new THREE.Mesh(
    sphere,
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader,
      fragmentShader: `
 varying vec3 n;
 void main(){
 float a=pow(smoothstep(.0,.5,abs(normalize(n).z)),3.);
 gl_FragColor=vec4(.15,.56,1.,a*.72);
 }`,
    }),
  );
  halo.scale.setScalar(1.14);
  globe.add(halo);
  const stars = [];
  for (let i = 1; i <= 1700; i++)
    stars.push(Math.sin(i * 7.314) * 4, Math.cos(i * i * 3.456) * 2, -2);
  const sky = new THREE.Points(
    new THREE.BufferGeometry().setAttribute(
      "position",
      new THREE.Float32BufferAttribute(stars, 3),
    ),
    new THREE.PointsMaterial({
      size: 1.5,
      color: "#afd8ff",
      transparent: true,
      opacity: 0.52,
    }),
  );
  scene.add(sky);
  let state = initial,
    width = 1,
    height = 1,
    lon = 0,
    lat = 0,
    goalLon = 0,
    goalLat = 0,
    zoom = 1;
  let drag: { x: number; y: number; lon: number; lat: number } | undefined;
  const paths = new THREE.Group();
  globe.add(paths);
  const dotShape = new THREE.SphereGeometry(1, 12, 8);
  const ringShape = new THREE.RingGeometry(0.96, 1, 64);
  const wave = new THREE.Mesh(
    ringShape,
    new THREE.MeshBasicMaterial({
      color: "#ff8247",
      transparent: true,
      side: THREE.DoubleSide,
    }),
  );
  globe.add(wave);
  const lanes: {
    v: Vessel;
    line: THREE.Line;
    dot: THREE.Mesh;
    points: THREE.Vector3[];
  }[] = [];
  const labels: { el: HTMLButtonElement; point: THREE.Vector3 }[] = [];
  const dispose = (group: THREE.Object3D) => {
    group.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.Line ||
        obj instanceof THREE.Points
      ) {
        if (obj.geometry !== dotShape) obj.geometry.dispose();
        obj.material.dispose();
      }
    });
    group.clear();
  };
  function aim() {
    const v = state.vessels.find((v) => v.name === state.focus);
    const direction = v
      ? midpoint(v.origin, v.destination)
      : position(ports[state.hub]);
    goalLon = Math.atan2(direction.x, direction.z) - (v ? 0 : 0.18);
    goalLon += Math.round((lon - goalLon) / (2 * Math.PI)) * 2 * Math.PI;
    goalLat = Math.asin(direction.y) + (v ? 0 : 0.07);
  }
  function rebuild() {
    dispose(paths);
    lanes.length = 0;
    overlay.replaceChildren();
    labels.length = 0;
    const center = position(ports[state.hub]);
    wave.position.copy(center).multiplyScalar(1.012);
    wave.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), center);
    const cities = new Map<Port, string>();
    const selected = state.vessels.find((v) => v.name === state.focus);
    if (selected) cities.set(selected.origin, selected.name);
    cities.set(state.hub, "");
    if (state.vessels.some((v) => v.diverted))
      cities.set(alternate[state.hub], "");
    for (const v of state.vessels) {
      const a = position(ports[v.origin]),
        b = position(ports[v.destination]);
      const highlight = v === selected;
      const tint = highlight ? color.selected : shade(v);
      const alpha = highlight
        ? 1
        : selected
          ? 0.18
          : v.hub === state.hub
            ? 0.93
            : 0.45;
      const points = [];
      const lift = Math.min(0.3, a.angleTo(b) * 0.19);
      for (let i = 0; i <= 96; i++) {
        const t = i / 96;
        points.push(
          a
            .clone()
            .lerp(b, t)
            .normalize()
            .multiplyScalar(1.006 + lift * Math.sin(Math.PI * t)),
        );
      }
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(points),
        new THREE.LineBasicMaterial({
          color: tint,
          transparent: true,
          opacity: alpha,
        }),
      );
      const dot = new THREE.Mesh(
        dotShape,
        new THREE.MeshBasicMaterial({
          color: tint,
          transparent: true,
          opacity: alpha,
        }),
      );
      dot.scale.setScalar(highlight ? 0.022 : 0.012);
      paths.add(line, dot);
      if (highlight || (v.hub === state.hub && !selected)) {
        const curve = new THREE.CatmullRomCurve3(points);
        paths.add(
          new THREE.Mesh(
            new THREE.TubeGeometry(
              curve,
              96,
              highlight ? 0.006 : 0.0026,
              6,
              false,
            ),
            new THREE.MeshBasicMaterial({
              color: tint,
              transparent: true,
              opacity: 0.8,
            }),
          ),
        );
      }
      lanes.push({ v, line, dot, points });
      if (v.hub === state.hub && !selected) cities.set(v.origin, v.name);
      if (!cities.has(v.hub)) cities.set(v.hub, "");
    }
    for (const [port, name] of cities) {
      const point = position(ports[port]);
      const marker = new THREE.Mesh(
        dotShape,
        new THREE.MeshBasicMaterial({
          color:
            port === state.hub
              ? color.wait
              : port === alternate[state.hub]
                ? color.divert
                : "#f4fbff",
        }),
      );
      marker.scale.setScalar(name ? 0.011 : 0.02);
      marker.position.copy(point).multiplyScalar(1.011);
      paths.add(marker);
      const el = document.createElement("button");
      el.textContent = port;
      el.className =
        "absolute text-[11px] font-medium rounded px-1.5 py-0.5 whitespace-nowrap bg-[#030d22]/85 border border-white/15";
      el.style.color =
        port === state.hub
          ? color.wait
          : port === alternate[state.hub]
            ? color.divert
            : "white";
      if (name) {
        el.style.pointerEvents = "auto";
        el.onclick = () => select(name);
      } else {
        el.disabled = true;
        el.setAttribute("aria-hidden", "true");
      }
      overlay.appendChild(el);
      labels.push({ el, point });
    }
  }
  const resize = () => {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (width && height) renderer.setSize(width, height, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  const pointer = new THREE.Vector2(),
    ray = new THREE.Raycaster();
  ray.params.Line.threshold = 0.024;
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / width) * 2 - 1,
      1 - ((e.clientY - rect.top) / height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    const earthDistance = ray.intersectObject(planet)[0]?.distance ?? Infinity;
    const nearest = ray
      .intersectObjects(lanes.map((l) => l.line))
      .find((p) => p.distance < earthDistance);
    return lanes.find((l) => l.line === nearest?.object)?.v;
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, lon, lat };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    goalLon = lon = drag.lon - ((e.clientX - drag.x) * 0.006) / zoom;
    goalLat = lat = THREE.MathUtils.clamp(
      drag.lat + ((e.clientY - drag.y) * 0.006) / zoom,
      -1.5,
      1.5,
    );
  };
  canvas.onpointercancel = () => {
    drag = undefined;
  };
  canvas.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5)
      select(hit(e)?.name || "");
    drag = undefined;
  };
  aim();
  lon = goalLon;
  lat = goalLat;
  rebuild();
  let time = 0,
    last = performance.now(),
    visible = true;
  const visibility = new IntersectionObserver(
    (entries) => (visible = entries[0].isIntersecting),
  );
  visibility.observe(canvas);
  const temp = new THREE.Vector3();
  function tick(now: number) {
    if (!visible || !width || !height || now - last < 30) return;
    const dt = Math.min(0.08, (now - last) / 1000);
    last = now;
    const ease = 1 - Math.exp(-dt * 6);
    if (!state.paused) time += dt;
    lon += (goalLon - lon) * ease;
    lat += (goalLat - lat) * ease;
    zoom += (state.zoom - zoom) * ease;
    globe.rotation.set(lat, -lon, 0, "XYZ");
    const radius = Math.min(width * 0.432, height * 0.443) * zoom;
    camera.left = -width / (2 * radius);
    camera.right = -camera.left;
    camera.top = height / (2 * radius);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const phase = (time * 0.62) % 1;
    wave.scale.setScalar(0.036 + phase * 0.11);
    wave.material.opacity = 1 - phase;
    lanes.forEach(({ dot, points }, i) => {
      const t = ((time * 0.115 + i * 0.377) % 1) * 96;
      dot.position.lerpVectors(
        points[Math.floor(t)],
        points[Math.floor(t) + 1],
        t % 1,
      );
    });
    const used: { x: number; y: number }[] = [];
    for (const { el, point } of labels) {
      temp.copy(point).applyQuaternion(globe.quaternion);
      const x = width / 2 + temp.x * radius,
        y = height / 2 - temp.y * radius;
      const hide =
        temp.z < 0.07 ||
        used.some((p) => Math.abs(x - p.x) < 77 && Math.abs(y - p.y) < 23);
      el.hidden = hide;
      if (!hide) {
        used.push({ x, y });
        el.style.transform =
          "translate(" +
          Math.round(x) +
          "px," +
          Math.round(y - 9) +
          "px) translate(-50%,-100%)";
      }
    }
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(tick);
  return {
    fallback: false,
    update(next: State) {
      const rebuildNeeded =
        next.vessels !== state.vessels || next.focus !== state.focus;
      const refocus =
        state.hub !== next.hub ||
        state.focus !== next.focus ||
        next.reset !== state.reset;
      state = next;
      if (rebuildNeeded) rebuild();
      if (refocus) aim();
    },
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      visibility.disconnect();
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onpointerup =
        canvas.onpointercancel =
          null;
      overlay.replaceChildren();
      dispose(scene);
      texture.dispose();
      dotShape.dispose();
      renderer.dispose();
    },
  };
}

function flatMap(
  canvas: HTMLCanvasElement,
  map: HTMLCanvasElement,
  initial: State,
) {
  const c = canvas.getContext("2d")!;
  canvas.width = 1440;
  canvas.height = 720;
  const update = (state: State) => {
    c.drawImage(map, 0, 0, 1440, 720);
    for (const v of state.vessels) {
      const [x, y] = ports[v.origin],
        [a, b] = ports[v.destination];
      c.strokeStyle = v.name === state.focus ? color.selected : shade(v);
      c.lineWidth = v.name === state.focus ? 6 : 2;
      c.beginPath();
      c.moveTo(720 + 4 * x, 360 - 4 * y);
      c.quadraticCurveTo(
        720 + 2 * (x + a),
        280 - 2 * (y + b),
        720 + 4 * a,
        360 - 4 * b,
      );
      c.stroke();
    }
  };
  update(initial);
  return { fallback: true, update, dispose() {} };
}
