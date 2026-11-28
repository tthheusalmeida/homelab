import {
  AmbientLight,
  BackSide,
  Clock,
  Color,
  ColorManagement,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Fog,
  Group,
  LineBasicMaterial,
  LineSegments,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Scene,
  WebGLRenderer,
} from "three";

/** Cena 3D da marca (mesma do site): logo de três hexágonos sobre um campo de colmeia que respira. */

/**
 * O site usa o three.js r128, que não tem gestão de cor e mede a luz de outro jeito. Para a cena ficar com o
 * mesmo brilho e as mesmas cores, a versão nova imita esse modelo: sem conversão de cor, saída linear e luzes
 * multiplicadas por pi (a escala física que o three.js passou a usar depois).
 */
const LEGACY_LIGHT = Math.PI;

const ACCENT = 0x22d3ee;
const ICON_LIGHT = 0xe0f2fe;
const EDGE_GRAY = 0x9aa5b1;
const EDGE_BLUE = 0x0e7490;
const CELL_SIZE = 1.35;
/** Meia largura da colmeia, em unidades da cena (a mesma do site). */
const FIELD_HALF_WIDTH = 24;
const CAMERA_Z = 15;
const FOV = 45;
/** Altura do logo montado, em unidades da cena (três hexágonos de raio 0,95). */
const LOGO_HEIGHT = 3.6;
const LOGO_CENTER_Y = 0.28;

interface Cell {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  distance: number;
  phase: number;
  amplitude: number;
}

interface LogoPart {
  mesh: Mesh;
  x: number;
  y: number;
  ox: number;
  oy: number;
  oz: number;
  rz: number;
}

function hexGeometry(radius: number, height: number) {
  const geometry = new CylinderGeometry(radius, radius, height, 6);

  geometry.rotateX(Math.PI / 2); // eixo para a câmera, vértice para cima

  return geometry;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number, a: number, b: number) => {
  const t = clamp01((x - a) / (b - a));

  return t * t * (3 - 2 * t);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** Gerador pseudoaleatório fixo: a colmeia é sempre a mesma. */
function seeded(seed: number) {
  let value = seed;

  return () => {
    value = (value * 16807) % 2147483647;

    return (value - 1) / 2147483646;
  };
}

export interface HexSceneOptions {
  /** O espaço da tela onde o logo fica: ele acompanha a posição e a altura desse elemento. */
  anchor?: HTMLElement | null;
  /** Desenha o logo de três hexágonos (padrão). `false` deixa só a colmeia, para fundos de cartões e páginas. */
  logo?: boolean;
  /**
   * Tamanho dos hexágonos da colmeia em relação ao do site (1 = igual; 0,7 = 30% menores). A colmeia se
   * estende para cobrir o espaço, então hexágonos menores só deixam a colmeia mais fina.
   */
  cellScale?: number;
  /**
   * O tamanho da cena: a janela inteira (padrão, para telas cheias) ou o do próprio `canvas`
   * (um fundo dentro de um cartão ou de uma página, que acompanha o tamanho dele).
   */
  fit?: "window" | "canvas";
}

/**
 * Desenha a cena no `canvas` e devolve a função que a desmonta. Sem WebGL devolve uma função vazia.
 */
export function createHexScene(canvas: HTMLCanvasElement, options: HexSceneOptions = {}): () => void {
  const { anchor = null, logo: withLogo = true, fit = "window", cellScale = 1 } = options;
  /** Fundo de cartão ou de página (sem o logo): a colmeia segue a cor de destaque do app, não o ciano fixo. */
  const followsAccent = fit === "canvas" && !withLogo;
  const cellSize = CELL_SIZE * cellScale;

  let renderer: WebGLRenderer;

  try {
    renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return () => undefined; // sem WebGL a tela funciona igual, só sem o fundo 3D
  }

  const root = document.documentElement;
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const isDark = () => root.classList.contains("dark");

  ColorManagement.enabled = false;
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  scene.fog = new Fog(0x0b0c0e, 16, 34);
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80);
  camera.position.set(0, 0, CAMERA_Z);

  const ambient = new AmbientLight(0xffffff, 0.55 * LEGACY_LIGHT);
  const key = new DirectionalLight(ACCENT, 0.55 * LEGACY_LIGHT);
  const sun = new DirectionalLight(0xffffff, 0.5 * LEGACY_LIGHT);
  const fill = new PointLight(0xffffff, 0.6 * LEGACY_LIGHT, 40, 1);
  sun.position.set(-5, 9, 8);
  key.position.set(6, 8, 10);
  fill.position.set(-8, -4, 8);
  scene.add(sun, ambient, key, fill);

  const edgeMat = new LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.32 });
  const darkMat = new MeshStandardMaterial({ color: 0x1a1d21, metalness: 0.5, roughness: 0.5 });
  const glowMat = new MeshStandardMaterial({
    color: EDGE_BLUE,
    emissive: ACCENT,
    emissiveIntensity: 0.22,
    metalness: 0.3,
    roughness: 0.4,
  });
  const lightMat = new MeshStandardMaterial({
    color: ICON_LIGHT,
    emissive: ICON_LIGHT,
    emissiveIntensity: 0.17,
    roughness: 0.55,
  });
  const cyanMat = new MeshStandardMaterial({
    color: ACCENT,
    emissive: ACCENT,
    emissiveIntensity: 0.25,
    roughness: 0.55,
  });
  const grayLine = new LineBasicMaterial({ color: EDGE_GRAY, transparent: true, opacity: 0.9 });
  const blueLine = new LineBasicMaterial({ color: EDGE_BLUE, transparent: true, opacity: 0.95 });
  const grayRim = new MeshBasicMaterial({ color: EDGE_GRAY, side: BackSide });

  /** A cor de destaque escolhida em Configurações (`--primary`); sem ela, o ciano da marca. */
  const readAccent = (dark: boolean): Color => {
    const css = getComputedStyle(root).getPropertyValue("--primary").trim();

    return new Color(css || (dark ? 0x22d3ee : 0x0891b2));
  };

  const applyTheme = () => {
    const dark = isDark();

    if (followsAccent) {
      const accent = readAccent(dark);

      scene.fog = new Fog(dark ? 0x0b0c0e : 0xf4f5f7, 16, 34);
      ambient.intensity = (dark ? 0.55 : 1.05) * LEGACY_LIGHT;
      key.intensity = (dark ? 0.55 : 0.4) * LEGACY_LIGHT;
      key.color.copy(accent);
      darkMat.color.setHex(dark ? 0x1a1d21 : 0xdde1e6);
      grayRim.color.setHex(dark ? EDGE_GRAY : 0x8e99a6);
      grayLine.color.copy(grayRim.color);
      glowMat.color.copy(accent).lerp(new Color(dark ? 0x000000 : 0xffffff), dark ? 0.45 : 0.55);
      glowMat.emissive.copy(accent);
      edgeMat.color.copy(accent);
      edgeMat.opacity = dark ? 0.32 : 0.5;

      return;
    }

    const accent = dark ? 0x22d3ee : 0x0891b2;

    scene.fog = new Fog(dark ? 0x0b0c0e : 0xf4f5f7, 16, 34);
    ambient.intensity = (dark ? 0.55 : 1.05) * LEGACY_LIGHT;
    key.intensity = (dark ? 0.55 : 0.4) * LEGACY_LIGHT;
    key.color.setHex(accent);
    darkMat.color.setHex(dark ? 0x1a1d21 : 0xdde1e6);
    grayRim.color.setHex(dark ? EDGE_GRAY : 0x8e99a6);
    grayLine.color.copy(grayRim.color);
    glowMat.color.setHex(dark ? EDGE_BLUE : 0x67c8dc);
    glowMat.emissive.setHex(accent);
    edgeMat.color.setHex(accent);
    edgeMat.opacity = dark ? 0.32 : 0.5;
  };

  // Campo de colmeia
  const field = new Group();
  const cells: Cell[] = [];
  const rand = seeded(7);
  const cellGeometry = hexGeometry(cellSize * 0.93, 0.35);
  const cellEdges = new EdgesGeometry(cellGeometry);
  let maxDistance = 1;

  const columns = Math.ceil(FIELD_HALF_WIDTH / (cellSize * Math.sqrt(3))) + 5;

  for (let q = -columns; q <= columns; q++) {
    for (let r = -11; r <= 11; r++) {
      const x = cellSize * Math.sqrt(3) * (q + r / 2);
      const y = cellSize * 1.5 * r;

      if (Math.abs(x) > FIELD_HALF_WIDTH || Math.abs(y) > 15) continue;

      const lit = rand() < 0.045;
      const mesh = new Mesh(cellGeometry, lit ? glowMat : darkMat);
      const distance = Math.hypot(x, y);

      mesh.add(new LineSegments(cellEdges, edgeMat));
      maxDistance = Math.max(maxDistance, distance);
      cells.push({
        mesh,
        x,
        y,
        z: -13 + rand() * 1.2,
        distance,
        phase: rand() * 6.28,
        amplitude: 0.15 + rand() * 0.35,
      });
      field.add(mesh);
    }
  }

  cells.forEach((cell) => (cell.distance /= maxDistance));
  scene.add(field);

  // Logo: três peças que vêm dos cantos e se juntam; o ciano fica embaixo à esquerda
  const logo = new Group();
  const logoGeometries: CylinderGeometry[] = [];
  const logoEdges: EdgesGeometry[] = [];
  const makePart = (
    material: MeshStandardMaterial,
    x: number,
    y: number,
    ox: number,
    oy: number,
    oz: number,
    rz: number,
  ): LogoPart => {
    const geometry = hexGeometry(0.95, 0.4);
    const edges = new EdgesGeometry(geometry);
    const mesh = new Mesh(geometry, material);

    logoGeometries.push(geometry);
    logoEdges.push(edges);
    mesh.add(new LineSegments(edges, material === cyanMat ? blueLine : grayLine));
    logo.add(mesh);

    return { mesh, x, y, ox, oy, oz, rz };
  };
  const parts = [
    makePart(lightMat, 0, 1.12, -9, 7, 5, 2.4),
    makePart(cyanMat, -0.97, -0.56, -9, -7, 3, -2.8),
    makePart(lightMat, 0.97, -0.56, 9, -7, 6, 2.0),
  ];

  if (withLogo) {
    scene.add(logo);
  }

  const gather = (amount: number, time: number) => {
    parts.forEach((part, index) => {
      const k = easeOut(amount * (1 + 0.22 * 2) - index * 0.22);

      part.mesh.position.set(part.x + part.ox * (1 - k), part.y + part.oy * (1 - k), part.oz * (1 - k));
      part.mesh.rotation.z = part.rz * (1 - k);
      part.mesh.rotation.x = (1 - k) * 1.2;
    });

    if (amount > 0.98) parts[1].mesh.position.z += Math.sin(time * 1.1) * 0.25;
  };

  // Mouse e tamanho
  let mouseX = 0;
  let mouseY = 0;
  let targetX = 0;
  let targetY = 0;
  const onPointer = (event: PointerEvent) => {
    targetX = (event.clientX / window.innerWidth) * 2 - 1;
    targetY = (event.clientY / window.innerHeight) * 2 - 1;
  };
  const size = () =>
    fit === "canvas"
      ? { width: canvas.clientWidth || 320, height: canvas.clientHeight || 200 }
      : { width: window.innerWidth, height: window.innerHeight };
  const resize = () => {
    const { width, height } = size();

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (reduced) draw(0);
  };

  /** Unidades da cena por pixel da tela, no plano do logo (z = 0). */
  const unitsPerPixel = () => (2 * CAMERA_Z * Math.tan((FOV / 2) * (Math.PI / 180))) / window.innerHeight;

  const placeLogo = (time: number) => {
    const box = anchor?.getBoundingClientRect();
    const unit = unitsPerPixel();
    const scale = box && box.height > 0 ? (box.height * unit) / LOGO_HEIGHT : 1;
    const centerX = box && box.width > 0 ? box.left + box.width / 2 : window.innerWidth / 2;
    const centerY = box && box.height > 0 ? box.top + box.height / 2 : window.innerHeight * 0.25;

    logo.scale.setScalar(scale);
    logo.position.x = (centerX - window.innerWidth / 2) * unit;
    logo.position.y =
      -(centerY - window.innerHeight / 2) * unit - LOGO_CENTER_Y * scale + Math.sin(time * 0.9) * 0.1;
  };

  const clock = new Clock();
  let frameId = 0;

  function draw(time: number) {
    mouseX += (targetX - mouseX) * 0.05;
    mouseY += (targetY - mouseY) * 0.05;

    if (withLogo) {
      gather(reduced ? 1 : clamp01((time - 0.1) / 1.3), time);
      placeLogo(time);
      logo.rotation.y = Math.sin(time * 0.45) * 0.35 + mouseX * 0.45;
      logo.rotation.x = Math.sin(time * 0.5) * 0.12 - mouseY * 0.3;
    }

    field.rotation.x = -0.35 + mouseY * 0.06;
    field.rotation.y = mouseX * 0.08;

    cells.forEach((cell) => {
      const grow = smooth(1, cell.distance * 0.55, cell.distance * 0.55 + 0.45);

      cell.mesh.scale.setScalar(grow);
      cell.mesh.position.set(
        cell.x * grow,
        cell.y * grow,
        cell.z * grow + Math.sin(time * 0.6 + cell.phase) * cell.amplitude,
      );
    });
    glowMat.emissiveIntensity = 0.2 + Math.sin(time * 1.4) * 0.07;

    renderer.render(scene, camera);
  }

  const loop = () => {
    draw(clock.getElapsedTime());
    frameId = requestAnimationFrame(loop);
  };

  const observer = new MutationObserver(() => {
    applyTheme();
    if (reduced) draw(0);
  });

  applyTheme();
  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("pointermove", onPointer, { passive: true });
  const canvasObserver =
    fit === "canvas" && typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;

  canvasObserver?.observe(canvas);
  observer.observe(root, { attributes: true, attributeFilter: ["class", "data-accent"] });

  if (reduced) {
    draw(0);
  } else {
    loop();
  }

  return () => {
    cancelAnimationFrame(frameId);
    observer.disconnect();
    canvasObserver?.disconnect();
    window.removeEventListener("resize", resize);
    window.removeEventListener("pointermove", onPointer);
    cells.forEach((cell) => scene.remove(cell.mesh));
    [cellGeometry, cellEdges, ...logoGeometries, ...logoEdges].forEach((geometry) => geometry.dispose());
    [edgeMat, darkMat, glowMat, lightMat, cyanMat, grayLine, blueLine, grayRim].forEach((material) =>
      material.dispose(),
    );
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
