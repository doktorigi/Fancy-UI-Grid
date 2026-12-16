import { useRef, useEffect, useState } from "react";
import * as THREE from "three";
import { usd, type Vessel } from "./model";

const colors = [0xff8143, 0x16c6c7, 0x5687fa, 0xffbd39, 0xae87ff, 0xeb5671];
function dock(canvas: HTMLCanvasElement, select: (bay: number) => void) {
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x061328);
  const camera = new THREE.OrthographicCamera(-6, 6, 3, -3, 0.1, 80);
  camera.position.set(0, 9, 15);
  camera.lookAt(0, 1.32, 0);
  const ship = new THREE.Group();
  ship.rotation.y = -0.32;
  scene.add(ship);
  const sun = new THREE.DirectionalLight("#fff6da", 2.6);
  sun.position.set(4, 8, 2);
  scene.add(sun, new THREE.HemisphereLight(0xe3faff, 0x849ac8, 1.85));
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60, 150, 150),
    new THREE.MeshStandardMaterial({
      color: 0x0b4569,
      roughness: 0.58,
      flatShading: true,
    }),
  );
  const vertices = sea.geometry.attributes.position;
  for (let i = 0; i < vertices.count; i++)
    vertices.setZ(i, 0.04 * Math.sin(i * 171) * Math.cos(i * 123));
  sea.geometry.computeVertexNormals();
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);
  // Taper the bow and stern in plan view. Each extrusion lies along the waterline.
  function hull(y: number, depth: number, scale: number, color: number) {
    const path = new THREE.Shape();
    path.moveTo(-4.9, -0.72);
    path.lineTo(-4.5, -0.99);
    path.lineTo(3.5, -0.99);
    path.quadraticCurveTo(4.6, -0.9, 5.35, 0);
    path.quadraticCurveTo(4.6, 0.9, 3.5, 0.99);
    path.lineTo(-4.5, 0.99);
    path.lineTo(-4.9, 0.72);
    path.closePath();
    const mesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(path, { depth, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(scale, scale, 1);
    mesh.position.y = y;
    ship.add(mesh);
  }
  hull(-0.1, 0.31, 0.98, 0xce4737);
  hull(0.21, 0.47, 1, 0x122544);
  hull(0.68, 0.05, 1, 0xb3c8d5);
  const cube = new THREE.BoxGeometry();
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const m = new THREE.Mesh(cube, new THREE.MeshStandardMaterial({ color }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    ship.add(m);
    return m;
  }
  // Bridge, cabin decks, funnel, running lights and aerial.
  for (let deck = 0; deck < 4; deck++) {
    block(-3.65, 0.86 + deck * 0.34, 0, 0.75, 0.29, 1.31, 0xe5ecf2);
    block(-3.65, 1.02 + deck * 0.34, 0, 0.82, 0.045, 1.47, 0x4c6981);
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++)
        block(
          -3.91 + i * 0.25,
          0.88 + deck * 0.34,
          side * 0.66,
          0.14,
          0.12,
          0.02,
          0x113750,
        );
  }
  block(-3.6, 2.21, 0, 0.8, 0.25, 2.04, 0x193561);
  block(-3.6, 2.37, 0, 0.93, 0.08, 2.11, 0xffffff);
  block(-3.7, 2.7, 0, 0.035, 0.66, 0.035, 0xffffff);
  block(-3.7, 2.84, 0, 0.04, 0.04, 0.5, 0xffffcc);
  block(-4.46, 1.25, 0, 0.38, 1.1, 0.68, 0xf85533);
  block(-4.46, 1.79, 0, 0.4, 0.17, 0.7, 0x13233c);
  block(4.55, 1, 0, 0.04, 0.62, 0.04, 0xeef7ff);
  block(4.55, 1.32, 0, 0.07, 0.07, 0.07, 0xff612e);
  const bays: THREE.InstancedMesh[] = [];
  const matrix = new THREE.Matrix4();
  for (let bay = 0; bay < 6; bay++) {
    const levels = [2, 3, 2, 3, 3, 2][bay];
    const boxes = new THREE.InstancedMesh(
      cube,
      new THREE.MeshStandardMaterial({ color: colors[bay] }),
      levels * 5,
    );
    for (let row = 0; row < 5; row++)
      for (let k = 0; k < levels; k++) {
        matrix.makeScale(1.01, 0.32, 0.335);
        matrix.setPosition(
          -2.6 + bay * 1.11,
          0.91 + k * 0.35,
          (row - 2) * 0.365,
        );
        boxes.setMatrixAt(row * levels + k, matrix);
      }
    ship.add(boxes);
    bays.push(boxes);
  }
  const pin = block(0, 0, 0, 0.17, 0.17, 0.17, 0xffffff);
  pin.rotation.z = Math.PI / 4;
  const render = () => {
    // Keep the deck and mast in frame when turning lengthwise.
    camera.zoom =
      1 / (1 + 0.44 * Math.max(0, Math.abs(Math.sin(ship.rotation.y)) - 0.32));
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const highlight = (bay: number) => {
    bays.forEach((mesh, i) => {
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.color.set(colors[i]).multiplyScalar(bay === i ? 1.3 : 0.72);
      material.emissive.set(bay === i ? colors[i] : 0).multiplyScalar(0.32);
    });
    pin.position.set(
      -2.6 + bay * 1.11,
      bays[bay].count === 15 ? 2.13 : 1.78,
      0,
    );
    render();
  };
  const resize = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.right = Math.max(6, (2.85 * w) / h);
    camera.left = -camera.right;
    camera.top = (camera.right * h) / w;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    render();
  });
  resize.observe(canvas);
  let drag: { x: number; angle: number } | undefined;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle: ship.rotation.y };
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    ship.rotation.y = drag.angle + (e.clientX - drag.x) * 0.009;
    render();
  };
  canvas.onpointercancel = () => {
    drag = undefined;
  };
  canvas.onpointerup = (e) => {
    if (drag && Math.abs(e.clientX - drag.x) < 5) {
      const r = canvas.getBoundingClientRect();
      const ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) * 2) / r.width - 1,
          1 - ((e.clientY - r.top) * 2) / r.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(bays)[0];
      if (hit) select(bays.indexOf(hit.object as THREE.InstancedMesh));
    }
    drag = undefined;
  };
  return {
    highlight,
    dispose() {
      resize.disconnect();
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointermove =
        canvas.onpointercancel =
          null;
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          obj.material.dispose();
          if (obj instanceof THREE.InstancedMesh) obj.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

export default function CargoShip({ vessel }: { vessel: Vessel }) {
  const [bay, select] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof dock>>(undefined);
  const [available, setAvailable] = useState(true);
  useEffect(() => {
    engine.current = dock(canvas.current!, select);
    setAvailable(!!engine.current);
    return () => engine.current?.dispose();
  }, []);
  useEffect(() => engine.current?.highlight(bay), [bay]);
  const p = vessel.rows[bay];
  return (
    <div
      id="cargo-view"
      className="overflow-hidden rounded-2xl border border-[#203450] bg-[#0c1628] grid lg:grid-cols-[minmax(0,1fr)_380px]"
    >
      <div className="relative">
        <canvas
          aria-label="Container bays"
          className="w-full h-[230px] sm:h-[300px] block cursor-grab touch-none active:cursor-grabbing"
          ref={canvas}
        />
        <div className="absolute top-3 left-4 pointer-events-none text-sm">
          <b>{vessel.name}</b> · {vessel.origin} → {vessel.destination}
        </div>
        <div className="absolute bottom-3 left-4 pointer-events-none text-xs text-sky-100">
          {available
            ? "Drag to rotate · Select a container stack"
            : "Select a cargo bay using the numbered buttons"}
        </div>
      </div>
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Cargo bay {bay + 1}</h3>
          <span className="font-mono text-sm text-slate-400">{p.id}</span>
        </div>
        <div className="grid grid-cols-6 gap-2">
          {colors.map((col, i) => (
            <button
              aria-label={"Cargo bay " + (i + 1)}
              aria-pressed={i === bay}
              key={col}
              className="rounded-md text-white border-t-4 bg-white/5 py-2 aria-pressed:bg-white/20"
              style={{ borderColor: "#" + col.toString(16) }}
              onClick={() => select(i)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <dl className="space-y-2 text-sm">
          {[
            ["Cargo", p.cargo],
            ["Insured value", usd(p.insured)],
            ["Expected delay", p.delay === 1 ? "1 day" : p.delay + " days"],
            ["Estimated cost", usd(p.cost)],
          ].map(([name, value]) => (
            <div className="flex justify-between" key={name}>
              <dt className="text-slate-400">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
