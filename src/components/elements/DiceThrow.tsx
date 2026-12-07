"use client";

import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { useEffect, useRef, useState } from "react";

const diceStyles = ".dice-throw {\n  position: relative;\n  isolation: isolate;\n  width: 100%;\n  height: 100vh;\n  height: 100svh;\n  overflow: hidden;\n  background: #FBF8F6;\n  color: #303030;\n}\n.dice-throw-stage,\n.dice-throw-stage canvas {\n  position: absolute;\n  inset: 0;\n  display: block;\n  width: 100%;\n  height: 100%;\n}\n.dice-throw-button {\n  position: absolute;\n  left: 50%;\n  bottom: max(2.5%, env(safe-area-inset-bottom));\n  transform: translateX(-50%);\n  min-height: 42px;\n  padding: 0 23px;\n  border-radius: 999px;\n  background: #303030;\n  border: 0;\n  font:\n    500 14px/1 \"Helvetica Neue\",\n    Arial,\n    sans-serif;\n  color: #eef2ff;\n  cursor: pointer;\n}\n.dice-throw-button:disabled {\n  opacity: 0.62;\n  cursor: default;\n}\n.dice-throw-button:focus-visible {\n  outline: 2px solid #93a9e2;\n  outline-offset: 4px;\n}\n.dice-throw-status {\n  position: absolute;\n  width: 1px;\n  height: 1px;\n  overflow: hidden;\n  clip-path: inset(50%);\n  white-space: nowrap;\n}\n.dice-throw-fallback {\n  position: absolute;\n  top: 75%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n  display: flex;\n  gap: 0.1em;\n  font: min(21vw, 17.4vh)/1 system-ui;\n}\n\n.dice-throw-fallback span {\n  background: #93a9e2;\n  color: #303030;\n  border-radius: .20em;\n  font-variant-emoji: text;\n}\n";

const layouts = ["4", "08", "048", "0268", "02468", "023568"];
const faceValues = [3, 4, 1, 6, 2, 5];
const axes = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

function makeDieGeometry(size: number, radius: number) {
  const edge = size / 2 - radius;
  const shell = new RoundedBoxGeometry(size, size, size, 12, radius);
  // Replace only the six flat center panels. The shell retains its rounded edges.
  const normals = shell.getAttribute("normal");
  const keep: number[] = [];
  for (let i = 0; i < normals.count; i += 3) {
    const axial = axes.some(([x, y, z]) =>
      [i, i + 1, i + 2].every(
        (k) =>
          x * normals.getX(k) + y * normals.getY(k) + z * normals.getZ(k) >
          0.99999,
      ),
    );
    if (!axial) keep.push(i, i + 1, i + 2);
  }
  shell.setIndex(keep);
  const bevel = shell.toNonIndexed();
  const panels: T.BufferGeometry[] = [];
  shell.dispose();
  const pipParts: T.BufferGeometry[] = [];
  // Molded resin lips surround the recessed graphite enamel.
  const pipRadius = 0.086;
  const segments = 72;
  const lip = new T.LatheGeometry([
    new T.Vector2(pipRadius, 0), new T.Vector2(.083, -.0008),
    new T.Vector2(.080, -.0028), new T.Vector2(.077, -.0065),
    new T.Vector2(.074, -.011),
  ], segments).rotateX(Math.PI / 2);
  const bowl = new T.LatheGeometry([
    new T.Vector2(.074, -.011), new T.Vector2(.069, -.018),
    new T.Vector2(.059, -.028), new T.Vector2(.045, -.035),
    new T.Vector2(.025, -.039), new T.Vector2(0, -.040),
  ], segments).rotateX(Math.PI / 2);
  const front = new T.Vector3(0, 0, 1);
  axes.forEach(([x, y, z], i) => {
    const axis = new T.Vector3(x, y, z);
    const rotation = new T.Quaternion().setFromUnitVectors(front, axis);
    const facePose = new T.Matrix4().compose(
      axis.multiplyScalar(size / 2),
      rotation,
      new T.Vector3(1, 1, 1),
    );
    const panel = new T.Shape();
    panel.moveTo(-edge, -edge);
    panel.lineTo(edge, -edge);
    panel.lineTo(edge, edge);
    panel.lineTo(-edge, edge);
    panel.closePath();
    for (const cell of layouts[faceValues[i] - 1]) {
      const px = ((Number(cell) % 3) - 1) * 0.243,
        py = (1 - Math.floor(Number(cell) / 3)) * 0.243;
      const hole = new T.Path();
      hole.absarc(px, py, pipRadius, 0, Math.PI * 2, true);
      panel.holes.push(hole);
      panels.push(lip.toNonIndexed().translate(px, py, 0).applyMatrix4(facePose));
      pipParts.push(
        bowl.toNonIndexed().translate(px, py, 0).applyMatrix4(facePose),
      );
    }
    const panelMesh = new T.ShapeGeometry(panel, segments / 2);
    panels.push(panelMesh.toNonIndexed().applyMatrix4(facePose));
    panelMesh.dispose();
  });
  lip.dispose();
  bowl.dispose();
  const body = mergeGeometries(panels)!;
  const pips = mergeGeometries(pipParts)!;
  const geometry = mergeGeometries([body, pips, bevel], true)!;
  for (const part of [...panels, ...pipParts, body, pips, bevel])
    part.dispose();
  return geometry;
}

// Tapered hairlines on the shoulders where a cast resin die hits the table.
function makeWearGeometry(size: number, radius: number, seed: number) {
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const half = size / 2,
    core = half - radius;
  axes.forEach(([x, y, z]) => {
    const rotation = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      new T.Vector3(x, y, z),
    );
    const count = 3 + Math.floor(random() * 3);
    for (let mark = 0; mark < count; mark++) {
      const along = (random() - 0.5) * size * 0.72;
      const across =
        (core + 0.025 + random() * radius * 0.62) * (random() < 0.5 ? -1 : 1);
      const vertical = random() < 0.5;
      const angle = (random() - 0.5) * 1.15 + (vertical ? Math.PI / 2 : 0);
      const dx = Math.cos(angle),
        dy = Math.sin(angle);
      const length = (0.075 + random() * 0.16) * size;
      const width = (0.0026 + random() * 0.0035) * size;
      const curve = (random() - 0.5) * 0.018;
      const first = positions.length / 3;
      for (let step = 0; step <= 8; step++) {
        const t = step / 8;
        const taper = Math.sin(Math.PI * t);
        for (const side of [-1, 0, 1]) {
          const offset = taper * (curve + side * width);
          const u =
            (vertical ? across : along) + (t - 0.5) * length * dx - offset * dy;
          const v =
            (vertical ? along : across) + (t - 0.5) * length * dy + offset * dx;
          const point = new T.Vector3(u, v, half);
          const center = point.clone().clampScalar(-core, core);
          const normal = point.clone().sub(center).normalize();
          point
            .copy(center)
            .addScaledVector(normal, radius + 0.0008)
            .applyQuaternion(rotation);
          // The two flanks catch the key light at slightly different angles.
          normal
            .addScaledVector(new T.Vector3(-dy, dx, 0), -side * 0.36 * taper)
            .normalize()
            .applyQuaternion(rotation);
          positions.push(point.x, point.y, point.z);
          normals.push(normal.x, normal.y, normal.z);
        }
        if (step < 8) {
          const a = first + step * 3;
          indices.push(
            a,
            a + 3,
            a + 1,
            a + 1,
            a + 3,
            a + 4,
            a + 1,
            a + 4,
            a + 2,
            a + 2,
            a + 4,
            a + 5,
          );
        }
      }
    }
  });
  const result = new T.BufferGeometry();
  result.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  result.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  result.setIndex(indices);
  return result;
}

const faceRotations = [
  [0, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 0],
  [2, 0],
];

function resinGrain() {
  const data = new Uint8Array(64 * 64);
  let seed = 937;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const texture = new T.DataTexture(data, 64, 64, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function contactTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(24,28,44,.68)");
  grad.addColorStop(0.38, "rgba(24,28,44,.46)");
  grad.addColorStop(0.75, "rgba(24,28,44,.10)");
  grad.addColorStop(1, "rgba(24,28,44,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(canvas);
}

function createDiceScene(
  host: HTMLDivElement,
  settled: (values: [number, number]) => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
  camera.position.set(0, 10, 12);
  camera.lookAt(0, 0, 0);
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.06);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.25;
  room.dispose();
  pmrem.dispose();
  const sky = new T.HemisphereLight(0xdce9ff, 0x8c4a60, 0.42);
  const key = new T.DirectionalLight(0xfff9ef, 2.45);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 28,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.005;
  key.shadow.radius = 3;
  const floor = new T.Mesh(
    new T.PlaneGeometry(200, 200),
    new T.ShadowMaterial({ opacity: 0.24, depthWrite: false }),
  );
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.005;
  scene.add(floor, key.target);
  const rim = new T.DirectionalLight(0xe4edff, 0.78);
  scene.add(sky, key, rim, rim.target);
  const dieSize = 1.16;
  const radius = 0.235;
  const coreHalf = dieSize / 2 - radius;
  const shape = makeDieGeometry(dieSize, radius);
  const plane = new T.PlaneGeometry(1, 1),
    shadowMap = contactTexture();
  const grain = resinGrain();
  const bevelGrain = grain.clone();
  bevelGrain.repeat.set(0.9, 0.9);
  const materials = [
    new T.MeshStandardMaterial({
      color: "#7698e5",
      dithering: true,
      roughness: 0.53,
      bumpMap: grain,
      bumpScale: 0.003,
    }),
    new T.MeshStandardMaterial({ color: "#242733", roughness: 0.44 }),
    new T.MeshStandardMaterial({
      color: "#7698e5",
      dithering: true,
      roughness: 0.62,
      bumpMap: bevelGrain,
      bumpScale: 0.008,
    }),
  ];
  const wornResin = new T.MeshStandardMaterial({
    color: "#91ace7",
    roughness: 0.78,
  });
  const dice = Array.from({ length: 2 }, (_, index) => {
    const mesh = new T.Mesh(shape, materials);
    const wear = new T.Mesh(
      makeWearGeometry(dieSize, radius, 815 + index * 417),
      wornResin,
    );
    mesh.add(wear);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.order = "YXZ";
    const shadow = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({
        map: shadowMap,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    scene.add(mesh, shadow);
    return { mesh, shadow, wear };
  });
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    start = 0,
    elapsed = 4,
    running = false,
    halfHeight = 4,
    halfWidth = 6;
  let values: [number, number] = [1, 2],
    yaw = [0, 0],
    spin = [0, 0];
  const cameraSin = 10 / Math.hypot(10, 12);
  const cameraCos = 12 / Math.hypot(10, 12);

  function draw() {
    dice.forEach(({ mesh, shadow }, i) => {
      const t = T.MathUtils.clamp(
        (elapsed - i * 0.105) / (i ? 1.98 : 1.75),
        0,
        1,
      );
      const drag = (1 - t) ** 2.1;
      const side = i ? 1 : -1;
      const [rx, rz] = faceRotations[values[i] - 1];
      const wobble = Math.sin(t * Math.PI * 10) * Math.pow(1 - t, 1.1) * 0.52;
      mesh.rotation.set(
        (rx * Math.PI) / 2 + side * 2.7 * drag + wobble,
        yaw[i] + side * 4.3 * drag,
        (rz * Math.PI) / 2 - spin[i] * drag,
      );
      const groundZ =
        (halfHeight * 0.06 + (dieSize / 2) * cameraCos) / cameraSin +
        side * 0.19;
      const restX = side * 0.9;
      const entryX = halfWidth + 1 + i * 0.35;
      const x = T.MathUtils.lerp(restX, entryX, drag);
      const z = groundZ - ((halfHeight * 0.26) / cameraSin) * drag;
      // Ballistic arcs shrink after each impact while horizontal travel eases to rest.
      const impacts = [0, 0.4, 0.65, 0.82, 0.93, 1],
        heights = [2.6, 0.93, 0.35, 0.12, 0.034];
      let lift = 0;
      for (let j = 0; j < heights.length; j++) {
        if (t >= impacts[j] && t < impacts[j + 1]) {
          const u = (t - impacts[j]) / (impacts[j + 1] - impacts[j]);
          lift = 4 * u * (1 - u) * heights[j];
          break;
        }
      }
      mesh.updateMatrix();
      const m = mesh.matrix.elements;
      const support =
        coreHalf * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) + radius;
      mesh.position.set(x, support + lift, z);
      shadow.position.set(x + 0.09 + lift * 0.19, 0, z - 0.06 - lift * 0.16);
      shadow.scale.set(
        2.15 * dieSize + lift * 0.38,
        1.96 * dieSize + lift * 0.4,
        1,
      );
      shadow.material.opacity = 0.85 / (1 + lift * 1.6);
    });
    renderer.render(scene, camera);
  }
  function finish() {
    running = false;
    elapsed = 4;
    draw();
    settled(values);
  }
  function tick(now: number) {
    elapsed = (now - start) / 1000;
    if (elapsed >= 2.09 || motion.matches) {
      finish();
      return;
    }
    draw();
    frame = requestAnimationFrame(tick);
  }
  function roll(result: [number, number]) {
    if (running) return;
    values = result;
    yaw = [-0.4 - Math.random() * 0.35, 0.21 + Math.random() * 0.48];
    spin = [Math.PI * (2.3 + Math.random()), Math.PI * (3.2 + Math.random())];
    if (motion.matches) {
      finish();
      return;
    }
    running = true;
    start = performance.now();
    tick(start);
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    halfHeight = Math.max(1.60, (2.74 * h) / Math.min(w, 960));
    halfWidth = (halfHeight * w) / h;
    Object.assign(camera, {
      left: -halfWidth,
      right: halfWidth,
      top: halfHeight,
      bottom: -halfHeight,
    });
    const centerZ = (halfHeight * 0.06 + (dieSize / 2) * cameraCos) / cameraSin;
    key.target.position.set(0, 0, centerZ);
    key.position.set(-5, 8, centerZ + 2);
    rim.target.position.copy(key.target.position);
    rim.position.set(4, 3, centerZ - 5);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(T.MathUtils.clamp(window.devicePixelRatio, 1.5, 3), Math.sqrt(10000000 / (w * h))));
    renderer.setSize(w, h, false);
    draw();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  host.appendChild(renderer.domElement);
  return {
    roll,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      env.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      key.shadow.dispose();
      shape.dispose();
      plane.dispose();
      shadowMap.dispose();
      wornResin.dispose();
      for (const die of dice) {
        die.wear.geometry.dispose();
        die.shadow.material.dispose();
      }
      for (const mat of materials) {
        mat.map?.dispose();
        mat.bumpMap?.dispose();
        mat.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

type Result = [number, number];
type Props = { className?: string; onSettle?: (result: Result) => void };

export function DiceThrow({ className = "", onSettle }: Props) {
  const lastResult = useRef<Result | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ReturnType<typeof createDiceScene> | null>(null);
  const callback = useRef(onSettle);
  const [values, setValues] = useState<Result | null>(null);
  const [rolling, setRolling] = useState(true);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    callback.current = onSettle;
  }, [onSettle]);

  function finish(result: Result) {
    lastResult.current = result;
    setValues(result);
    setRolling(false);
    callback.current?.(result);
  }

  function throwDice() {
    // Sample uniformly from the ordered pairs, skipping the last result.
    const previous = lastResult.current;
    let index = Math.floor(Math.random() * (previous ? 35 : 36));
    if (previous && index >= (previous[0] - 1) * 6 + previous[1] - 1) index++;
    const result: Result = [Math.floor(index / 6) + 1, index % 6 + 1];
    if (scene.current) scene.current.roll(result);
    else finish(result);
  }

  useEffect(() => {
    if (!host.current) return;
    try {
      scene.current = createDiceScene(host.current, finish);
      setFallback(false);
    } catch {
      setFallback(true);
    }
    throwDice();
    return () => {
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  function rollAgain() {
    if (rolling) return;
    setRolling(true);
    throwDice();
  }

  return (
    <section
      className={"dice-throw " + className}
      aria-label="Dice throw"
      data-rolling={rolling}
    >
      <style>{diceStyles}</style>
      <div className="dice-throw-stage" ref={host} aria-hidden="true" />
      {fallback && values && (
        <div className="dice-throw-fallback" aria-hidden="true">
          {values.map((v, i) => (
            <span key={i}>{String.fromCodePoint(0x267f + v)}</span>
          ))}
        </div>
      )}
      <span className="dice-throw-status" role="status">
        {rolling
          ? "Rolling dice"
          : values && "Dice show " + values.join(" and ") + "."}
      </span>
      <button
        className="dice-throw-button"
        type="button"
        disabled={rolling}
        onClick={rollAgain}
      >
        <span>Roll again</span>
      </button>
    </section>
  );
}

export default DiceThrow;
