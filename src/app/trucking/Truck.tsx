import * as THREE from "three";
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Box } from "lucide-react";
import { usd, type Rig } from "./model";

const palette = [0x22d3ee, 0xff8842, 0x9985ff, 0xfbbf24, 0x32e3aa];
function build(canvas: HTMLCanvasElement, choose: (i: number) => void) {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
  if (!gl) return;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-12, 12, 6, -6, 0.1, 100);
  camera.position.set(0, 10, 30);
  camera.lookAt(0, 2, 0);
  const rig = new THREE.Group();
  scene.add(rig);
  const sun = new THREE.DirectionalLight(0xfff1df, 2.7);
  sun.position.set(12, 18, 8);
  const rim = new THREE.DirectionalLight(0x8ccaff, 3);
  rim.position.set(-5, 10, -7);
  scene.add(sun, rim, new THREE.HemisphereLight(0xddeeff, 0x8399b5, 1.65));
  const chrome = 0xb3c7d4,
    dark = 0x142134,
    paint = 0xff5817,
    glass = 0x143854;
  const cube = new THREE.BoxGeometry();
  const tire = new THREE.CylinderGeometry(1, 1, 1, 32);
  tire.rotateX(Math.PI / 2);
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  function mesh(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    geometry: THREE.BufferGeometry = cube,
    parent: THREE.Object3D = rig,
  ) {
    if (!materials.has(color))
      materials.set(
        color,
        new THREE.MeshStandardMaterial({
          color,
          metalness: color === chrome ? 0.5 : 0.12,
          roughness: 0.47,
        }),
      );
    const obj = new THREE.Mesh(geometry, materials.get(color));
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    parent.add(obj);
    return obj;
  }
  // Dark plinth, lane markings and contact shadow
  mesh(0, -0.12, 0, 23, 0.2, 5.6, 0x1b3149);
  mesh(0, -0.007, 0, 20, 0.01, 2.7, 0x0a1826);
  for (const side of [-1, 1]) {
    mesh(0, 0, side * 2.52, 23, 0.015, 0.055, 0xffc434);
    for (let i = -10; i <= 10; i += 2)
      mesh(i, 0, side * 2.25, 1, 0.015, 0.07, 0xb3c7d4);
  }
  // Chassis, fifth wheel, trailer frame and aluminum side rails
  mesh(5.6, 0.99, 0, 8.8, 0.34, 1.46, dark);
  mesh(2.95, 1.2, 0, 2.6, 0.18, 1.1, 0x080f1e);
  mesh(-3, 1.35, 0, 14.2, 0.23, 2.6, chrome);
  mesh(-3, 1.5, 0, 14.2, 0.12, 2.55, dark);
  mesh(-7, 0.98, 0, 5.7, 0.38, 1.8, dark);
  mesh(-10, 0.74, 0, 0.14, 1, 2.4, chrome);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++)
      mesh(-9.7 + i * 0.89, 1.35, side * 1.31, 0.4, 0.09, 0.035, 0xff3915);
    mesh(0.55, 0.8, side * 0.87, 0.24, 0.8, 0.22, dark);
    mesh(0.55, 0.39, side * 0.87, 0.4, 0.09, 0.38, chrome);
    // Two tractor drive axles, tandem trailer axles and front steering tires.
    for (const x of [-8.8, -7.47, 2.06, 3.4, 8.63]) {
      for (const z of x === 8.63 ? [1.04] : [0.77, 1.12])
        mesh(x, 0.57, side * z, 0.57, 0.57, 0.32, 0x10151e, tire);
      mesh(x, 0.57, side * 1.28, 0.37, 0.37, 0.085, chrome, tire);
      mesh(x, 0.57, side * 1.335, 0.26, 0.26, 0.045, 0x354356, tire);
      mesh(x, 0.57, side * 1.38, 0.15, 0.15, 0.075, chrome, tire);
    }
  }
  // Tractor and sleeper.
  mesh(5.46, 2.39, 0, 1.87, 2.66, 2.48, paint);
  mesh(5.34, 3.79, 0, 1.56, 0.35, 2.42, paint);
  mesh(6.12, 3.61, 0, 0.94, 0.32, 2.41, paint).rotation.z = -0.46;
  mesh(6.97, 1.82, 0, 1.44, 1.35, 2.35, paint);
  mesh(6.92, 2.87, 0, 1.39, 0.98, 2.29, glass);
  mesh(6.9, 3.4, 0, 1.75, 0.15, 2.55, paint);
  mesh(7.63, 2.91, 0, 0.08, 1, 0.065, chrome);
  mesh(8.72, 1.77, 0, 2.26, 1.25, 1.96, paint);
  mesh(9.89, 1.66, 0, 0.14, 1.57, 1.83, chrome);
  mesh(9.97, 1.67, 0, 0.08, 1.34, 1.63, dark);
  for (let i = -6; i <= 6; i++)
    mesh(10.02, 1.68, i * 0.12, 0.08, 1.29, 0.038, chrome);
  mesh(10.05, 0.65, 0, 0.36, 0.48, 2.63, chrome);
  for (const side of [-1, 1]) {
    mesh(8.71, 1.32, side * 1.15, 2.32, 0.28, 0.48, paint);
    mesh(9.92, 1.22, side * 1.1, 0.1, 0.31, 0.4, 0xfff0b6);
    mesh(6.94, 1.13, side * 1.19, 1.52, 0.25, 0.38, chrome);
    mesh(6.59, 1.95, side * 1.2, 0.24, 0.08, 0.07, chrome);
    mesh(5.19, 2.8, side * 1.25, 0.82, 0.51, 0.05, glass);
    mesh(5.37, 0.86, side * 0.94, 2.03, 0.71, 0.67, chrome);
    mesh(4.32, 2.63, side * 1.24, 0.14, 3.18, 0.14, chrome);
    mesh(7.26, 2.97, side * 1.47, 0.18, 0.56, 0.14, chrome);
    mesh(7.26, 2.9, side * 1.3, 0.09, 0.09, 0.36, chrome);
  }
  for (let j = -2; j <= 2; j++)
    mesh(7.79, 3.46, j * 0.47, 0.1, 0.12, 0.16, 0xffbd22);
  const shell = new THREE.Group();
  rig.add(shell);
  mesh(-3, 2.96, 0, 14.12, 2.84, 2.58, 0xb7cfe2, cube, shell);
  for (const side of [-1, 1]) {
    mesh(-3, 2.35, side * 1.297, 14, 0.34, 0.02, 0x075985, cube, shell);
    for (let i = 0; i <= 28; i++)
      mesh(
        -10 + i * 0.5,
        2.98,
        side * 1.31,
        0.035,
        2.8,
        0.035,
        chrome,
        cube,
        shell,
      );
  }
  const bays: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const bay = new THREE.Group();
    bay.position.x = -8.57 + i * 2.79;
    rig.add(bay);
    bays.push(bay);
    mesh(0, 1.65, 0, 2.64, 0.17, 2.38, 0x97714f, cube, bay);
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        mesh(
          0,
          2.1 + j * 0.78,
          side * 0.598,
          2.59,
          0.74,
          1.15,
          palette[i],
          cube,
          bay,
        );
        mesh(
          0,
          2.09 + j * 0.78,
          side * 1.18,
          0.55,
          0.24,
          0.03,
          0xf9f4dc,
          cube,
          bay,
        );
      }
    for (const x of [-0.87, 0.87])
      mesh(x, 2.89, 0, 0.09, 2.43, 2.38, dark, cube, bay);
  }
  const draw = () => {
    camera.zoom = 1 / (1 + Math.abs(Math.sin(rig.rotation.y)) * 0.16);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
  const reset = () => {
    rig.rotation.y = -0.39;
    draw();
  };
  reset();
  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.right = Math.max(11.75, (4.35 * w) / h);
    camera.left = -camera.right;
    camera.top = (camera.right * h) / w;
    camera.bottom = -camera.top;
    draw();
  });
  observer.observe(canvas);
  let drag: { x: number; start: number } | undefined;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, start: rig.rotation.y };
  };
  canvas.onpointermove = (e) => {
    if (drag) {
      rig.rotation.y = drag.start + (e.clientX - drag.x) * 0.009;
      draw();
    }
  };
  canvas.onpointercancel = () => {
    drag = undefined;
  };
  canvas.onpointerup = (e) => {
    if (!shell.visible && drag && Math.abs(drag.x - e.clientX) < 5) {
      const rect = canvas.getBoundingClientRect(),
        ray = new THREE.Raycaster();
      ray.setFromCamera(
        new THREE.Vector2(
          (2 * (e.clientX - rect.left)) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(bays, true)[0];
      if (hit) choose(bays.findIndex((g) => g === hit.object.parent));
    }
    drag = undefined;
  };
  return {
    reset,
    update(bay: number, open: boolean) {
      shell.visible = !open;
      bays.forEach((g, i) => {
        g.visible = open;
        g.position.y = bay === i ? 0.31 : 0;
        materials
          .get(palette[i])!
          .emissive.setHex(i === bay ? palette[i] : 0)
          .multiplyScalar(0.24);
      });
      draw();
    },
    dispose() {
      observer.disconnect();
      canvas.onpointerdown =
        canvas.onpointerup =
        canvas.onpointermove =
        canvas.onpointercancel =
          null;
      materials.forEach((m) => m.dispose());
      cube.dispose();
      tire.dispose();
      renderer.dispose();
    },
  };
}

export default function Truck({
  rig,
  open,
  toggle,
  bay,
  choose,
}: {
  rig: Rig;
  open: boolean;
  toggle: (v: boolean) => void;
  bay: number;
  choose: (n: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof build>>(undefined);

  const [ready, setReady] = useState(true);
  useEffect(() => {
    scene.current = build(canvas.current!, choose);
    setReady(!!scene.current);
    return () => scene.current?.dispose();
  }, [choose]);
  useEffect(() => scene.current?.update(bay, open), [bay, open, choose]);
  const load = rig.policies[bay];
  return (
    <section
      id="rig"
      className="rounded-2xl overflow-hidden border border-slate-700/80 bg-[#0d1b2d]"
    >
      <div className="p-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">
            {rig.truck}{" "}
            <span className="text-xs text-slate-400 ml-2">{rig.status}</span>
          </h2>
          <p className="text-xs text-sky-200">
            {rig.origin} → {rig.destination}
          </p>
        </div>
        {ready && (
          <div className="flex gap-1">
            <button
              className="inline-flex items-center gap-2 text-xs px-2 py-1 border border-white/20 rounded-lg"
              onClick={() => toggle(!open)}
            >
              <Box size={15} />
              {open ? "Seal trailer" : "Open trailer"}
            </button>
            <button
              className="p-2"
              aria-label="Reset camera"
              onClick={() => scene.current?.reset()}
            >
              <RotateCcw size={15} />
            </button>
          </div>
        )}
      </div>
      <div className="relative bg-gradient-to-b from-[#142d47] to-[#081321]">
        <canvas
          ref={canvas}
          aria-label="Three.js tractor-trailer"
          className={
            "block w-full touch-none cursor-grab active:cursor-grabbing " +
            (ready ? "h-[215px] sm:h-[245px]" : "hidden")
          }
        />
        <p className="text-center text-xs text-slate-300 pb-3">
          {ready
            ? "Drag to rotate · " +
              (open ? "Select a load" : "Open the trailer to see the loads")
            : "3D unavailable · Select a load below"}
        </p>
      </div>
      <div className="p-4 space-y-3">
        <div className="flex justify-between text-sm">
          <b>{load.cargo}</b>
          <span className="text-slate-400 font-mono">{load.id}</span>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {palette.map((c, i) => (
            <button
              className="bg-white/5 rounded-lg border-t-4 py-2 aria-pressed:bg-white/20 text-xs"
              key={i}
              aria-pressed={i === bay}
              style={{ borderColor: "#" + c.toString(16) }}
              onClick={() => {
                toggle(true);
                choose(i);
              }}
            >
              Load {i + 1}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Insured", usd(load.value)],
            ["Late by", load.late + " hr"],
            ["Est. cost", usd(load.cost)],
          ].map(([name, value]) => (
            <div key={name}>
              <div className="text-xs text-slate-400">{name}</div>
              <div className="font-semibold">{value}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 text-xs border-t border-white/10 pt-3">
          <span className="text-slate-400">Truck delay</span>
          {rig.wait ? (
            <>
              <span
                className={rig.rerouted ? "text-slate-400" : "text-orange-300"}
              >
                Hold {rig.wait} hr
              </span>
              <span
                className={rig.rerouted ? "text-emerald-300" : "text-slate-400"}
              >
                Detour {Math.ceil(rig.miles / 50)} hr
              </span>
            </>
          ) : (
            <span className="text-sky-300">On schedule</span>
          )}
        </div>
      </div>
    </section>
  );
}
