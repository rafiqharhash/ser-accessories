/**
 * Imperative Three.js scene: a stitched leather card holder with gold foil initials.
 * Kept free of React so the component only wires state into it.
 */
import * as THREE from "three";

export interface CardHolderScene {
  setColor(hex: string): void;
  setInitials(text: string): void;
  dispose(): void;
}

interface Options {
  canvas: HTMLCanvasElement;
  container: HTMLElement;
  color: string;
  initials: string;
  reducedMotion: boolean;
  /** Font family used for the initials (already loaded by the page). */
  fontFamily: string;
}

const WIDTH = 3.6;
const HEIGHT = 2.4;
const DEPTH = 0.2;
const BEVEL = 0.05;

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function grainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = 110 + Math.random() * 90;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = n;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1.5, 1.5);
  return texture;
}

export function createCardHolderScene(options: Options): CardHolderScene {
  const { canvas, container, reducedMotion } = options;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 0.8, 9.5);
  camera.lookAt(0, -0.1, 0);

  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x3a2a1e, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 6, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 8;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffdca8, 1.2);
  rim.position.set(-5, 2, -4);
  scene.add(rim);

  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const grain = track(grainTexture());
  const leather = track(
    new THREE.MeshStandardMaterial({
      color: options.color,
      roughness: 0.72,
      metalness: 0,
      bumpMap: grain,
      bumpScale: 0.012,
    }),
  );

  const body = track(
    new THREE.ExtrudeGeometry(roundedRect(WIDTH, HEIGHT, 0.3), {
      depth: DEPTH,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 4,
      curveSegments: 16,
    }),
  );
  body.center();

  const piece = new THREE.Group();
  const mesh = new THREE.Mesh(body, leather);
  mesh.castShadow = true;
  piece.add(mesh);
  const face = DEPTH / 2 + BEVEL;

  // Hand stitching: short thread dashes along an inset outline, front and back.
  const path = roundedRect(WIDTH - 0.34, HEIGHT - 0.34, 0.16).getSpacedPoints(150);
  const thread = track(
    new THREE.MeshStandardMaterial({ color: 0xd9c59a, roughness: 0.55 }),
  );
  const stitchGeometry = track(new THREE.BoxGeometry(0.075, 0.022, 0.016));
  const count = path.length - 1;
  const stitches = new THREE.InstancedMesh(stitchGeometry, thread, count * 2);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const position = new THREE.Vector3();
  const unit = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const a = path[i];
    const b = path[i + 1];
    euler.set(0, 0, Math.atan2(b.y - a.y, b.x - a.x));
    quaternion.setFromEuler(euler);
    position.set((a.x + b.x) / 2, (a.y + b.y) / 2, face + 0.004);
    stitches.setMatrixAt(i, matrix.compose(position, quaternion, unit));
    position.z = -face - 0.004;
    stitches.setMatrixAt(count + i, matrix.compose(position, quaternion, unit));
  }
  piece.add(stitches);

  // Card slot across the front.
  const slotGeometry = track(new THREE.BoxGeometry(WIDTH - 0.7, 0.018, 0.01));
  const slotMaterial = track(
    new THREE.MeshStandardMaterial({ color: 0x120c08, roughness: 1 }),
  );
  const slot = new THREE.Mesh(slotGeometry, slotMaterial);
  slot.position.set(0, 0.42, face + 0.003);
  piece.add(slot);

  // Gold foil initials, drawn into a canvas texture.
  const monoCanvas = document.createElement("canvas");
  monoCanvas.width = 512;
  monoCanvas.height = 256;
  const monoCtx = monoCanvas.getContext("2d")!;
  const monoTexture = track(new THREE.CanvasTexture(monoCanvas));
  monoTexture.colorSpace = THREE.SRGBColorSpace;
  const monoGeometry = track(new THREE.PlaneGeometry(1.3, 0.65));
  const monoMaterial = track(
    new THREE.MeshStandardMaterial({
      map: monoTexture,
      transparent: true,
      metalness: 0.55,
      roughness: 0.35,
    }),
  );
  const mono = new THREE.Mesh(monoGeometry, monoMaterial);
  mono.position.set(WIDTH / 2 - 0.95, -HEIGHT / 2 + 0.6, face + 0.006);
  piece.add(mono);

  function drawInitials(text: string) {
    monoCtx.clearRect(0, 0, 512, 256);
    monoCtx.textAlign = "center";
    monoCtx.textBaseline = "middle";
    monoCtx.font = `600 150px ${options.fontFamily}, Georgia, serif`;
    monoCtx.fillStyle = "rgba(0,0,0,0.35)";
    monoCtx.fillText(text, 256, 134);
    monoCtx.fillStyle = "#d2ae68";
    monoCtx.fillText(text, 256, 130);
    monoTexture.needsUpdate = true;
  }
  let currentInitials = options.initials;
  drawInitials(currentInitials);
  // Redraw once the web font is ready so the canvas does not keep the fallback face.
  document.fonts?.ready.then(() => drawInitials(currentInitials)).catch(() => undefined);

  piece.rotation.set(-0.18, 0.55, 0);
  scene.add(piece);

  const groundGeometry = track(new THREE.PlaneGeometry(14, 14));
  const groundMaterial = track(new THREE.ShadowMaterial({ opacity: 0.1 }));
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.95;
  ground.receiveShadow = true;
  scene.add(ground);

  // Drag to turn.
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let targetY = 0.55;
  let targetX = -0.18;
  const onDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    canvas.style.cursor = "grabbing";
    canvas.setPointerCapture?.(event.pointerId);
  };
  const onMove = (event: PointerEvent) => {
    if (!dragging) return;
    targetY += (event.clientX - lastX) * 0.01;
    targetX = Math.max(-0.7, Math.min(0.5, targetX + (event.clientY - lastY) * 0.006));
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onUp = () => {
    dragging = false;
    canvas.style.cursor = "grab";
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);

  let visible = true;
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  });
  intersection.observe(container);

  const timer = new THREE.Timer();
  let frame = 0;
  const tick = (time: number) => {
    frame = requestAnimationFrame(tick);
    if (!visible) return;
    timer.update(time);
    const t = timer.getElapsed();
    if (!dragging && !reducedMotion) targetY += 0.0035;
    piece.rotation.y += (targetY - piece.rotation.y) * 0.08;
    piece.rotation.x += (targetX - piece.rotation.x) * 0.08;
    piece.position.y = reducedMotion ? 0 : Math.sin(t * 1.1) * 0.08;
    renderer.render(scene, camera);
  };
  frame = requestAnimationFrame(tick);

  return {
    setColor(hex) {
      leather.color.set(hex);
    },
    setInitials(text) {
      currentInitials = text;
      drawInitials(text);
    },
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      stitches.dispose();
      disposables.forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
