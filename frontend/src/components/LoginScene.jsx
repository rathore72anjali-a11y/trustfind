import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TEAL = 0x3ce3ca;
const MINT = 0xa5fff1;
const VIOLET = 0x8b8cff;
const GOLD = 0xe6b45c;

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.22, 'rgba(155,255,239,0.55)');
  glow.addColorStop(0.6, 'rgba(50,180,165,0.12)');
  glow.addColorStop(1, 'rgba(20,80,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function roundedRect(ctx, x, y, width, height, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
}

function makePhoneTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  const base = ctx.createLinearGradient(0, 0, 320, 640);
  base.addColorStop(0, '#0b3b44');
  base.addColorStop(0.55, '#071d2b');
  base.addColorStop(1, '#040b13');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 320, 640);

  const aura = ctx.createRadialGradient(160, 280, 8, 160, 280, 230);
  aura.addColorStop(0, 'rgba(71,234,209,0.52)');
  aura.addColorStop(0.55, 'rgba(31,119,125,0.16)');
  aura.addColorStop(1, 'rgba(4,11,19,0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, 320, 640);

  ctx.fillStyle = 'rgba(210,246,241,0.7)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('9:41', 24, 34);
  ctx.beginPath();
  ctx.arc(284, 28, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(246,255,253,0.96)';
  ctx.font = '700 27px system-ui, sans-serif';
  ctx.fillText('TrustFind', 24, 86);
  ctx.fillStyle = 'rgba(160,255,241,0.52)';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillText('CAMPUS LOST & FOUND', 24, 106);

  ctx.strokeStyle = 'rgba(75,239,213,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(160, 272, 64, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(75,239,213,0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(160, 272, 88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(213,255,248,0.85)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(204, 318);
  ctx.lineTo(228, 344);
  ctx.stroke();

  ctx.fillStyle = 'rgba(240,255,252,0.92)';
  ctx.textAlign = 'center';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Match found', 160, 394);
  ctx.fillStyle = 'rgba(160,255,241,0.52)';
  ctx.font = '500 11px system-ui, sans-serif';
  ctx.fillText('Black phone · Central Library', 160, 416);

  roundedRect(ctx, 24, 462, 272, 66, 16, 'rgba(255,255,255,0.055)');
  roundedRect(ctx, 24, 542, 272, 66, 16, 'rgba(255,255,255,0.035)');
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(252,255,255,0.85)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Black leather wallet', 42, 489);
  ctx.fillStyle = 'rgba(156,255,241,0.55)';
  ctx.font = '500 10px system-ui, sans-serif';
  ctx.fillText('94% match · Canteen', 42, 509);
  ctx.fillStyle = 'rgba(252,255,255,0.7)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Wireless earbuds', 42, 569);
  ctx.fillStyle = 'rgba(156,255,241,0.55)';
  ctx.font = '500 10px system-ui, sans-serif';
  ctx.fillText('87% match · Library', 42, 589);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeMagnifier(materials) {
  const group = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.28, 0.105, 32, 128),
    materials.ring
  );
  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(1.13, 0.014, 10, 160),
    materials.innerRing
  );
  inner.position.z = 0.02;
  const lens = new THREE.Mesh(new THREE.CircleGeometry(1.2, 96), materials.lens);
  lens.position.z = 0.015;
  const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.9, 12, 24), materials.ring);
  handle.position.set(0.98, -1.06, 0);
  handle.rotation.z = -Math.PI / 4;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 12, 32), materials.metalTrim);
  collar.position.set(0.82, -0.88, 0);
  collar.rotation.z = -Math.PI / 4;

  group.add(ring, inner, lens, handle, collar);
  group.position.set(0.15, 0.35, 0);
  return group;
}

function makePhone(materials, screenTexture) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(0.9, 1.72, 0.15, 5, 0.09),
    materials.graphite
  );
  const bezel = new THREE.Mesh(
    new RoundedBoxGeometry(0.81, 1.63, 0.02, 5, 0.07),
    materials.black
  );
  bezel.position.z = 0.075;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.77, 1.57), materials.screen(screenTexture));
  screen.position.z = 0.088;
  const camera = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20), materials.black);
  camera.rotation.x = Math.PI / 2;
  camera.position.set(-0.22, 0.77, 0.088);

  group.add(body, bezel, screen, camera);
  group.position.set(-2.02, 1.02, 0.55);
  group.rotation.set(0.1, 0.55, -0.18);
  return group;
}

function makeWallet(materials) {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(new RoundedBoxGeometry(1.34, 0.9, 0.26, 5, 0.09), materials.leather);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.5, 0.28, 5, 0.08), materials.leatherDark);
  flap.position.set(0, -0.18, 0.015);
  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.045, 24), materials.gold);
  clasp.rotation.x = Math.PI / 2;
  clasp.position.set(0, -0.18, 0.17);
  const card = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.42, 0.02, 3, 0.035), materials.card);
  card.position.set(-0.15, 0.47, -0.01);
  card.rotation.z = 0.08;
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.08), materials.cardStripe);
  stripe.position.set(-0.15, 0.52, 0.004);
  stripe.rotation.z = 0.08;

  group.add(shell, flap, clasp, card, stripe);
  group.position.set(2.06, -0.92, 0.9);
  group.rotation.set(0.44, -0.56, 0.1);
  return group;
}

function makeKey(materials, scale = 1) {
  const key = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 16, 40), materials.gold);
  ring.position.y = 0.46;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.62, 16), materials.gold);
  shaft.position.y = 0.05;
  const toothA = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.055), materials.gold);
  toothA.position.set(0.085, -0.19, 0);
  const toothB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 0.055), materials.gold);
  toothB.position.set(0.055, -0.29, 0);
  key.add(ring, shaft, toothA, toothB);
  key.scale.setScalar(scale);
  return key;
}

function makeKeys(materials) {
  const group = new THREE.Group();
  const first = makeKey(materials, 1);
  first.rotation.z = 0.1;
  first.position.x = -0.08;
  const second = makeKey(materials, 0.78);
  second.rotation.z = 0.62;
  second.position.set(0.09, -0.02, 0.04);
  group.add(first, second);
  group.position.set(1.98, 1.32, 0.15);
  group.rotation.set(-0.32, 0.35, 0.28);
  return group;
}

export default function LoginScene() {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const canvas = document.createElement('canvas');
    canvas.className = 'login-canvas';
    host.appendChild(canvas);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      if (!renderer.getContext()) throw new Error('WebGL unavailable');
    } catch (err) {
      canvas.remove();
      setFailed(true);
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
    camera.position.set(0, 0.1, 8.2);

    const world = new THREE.Group();
    scene.add(world);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    scene.environment = environment.texture;
    room.dispose();
    pmrem.dispose();

    const materials = {
      ring: new THREE.MeshPhysicalMaterial({
        color: 0x0c5b56,
        metalness: 0.82,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.16,
        emissive: 0x0a3b38,
        emissiveIntensity: 0.55,
        envMapIntensity: 1.15
      }),
      innerRing: new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.9 }),
      lens: new THREE.MeshPhysicalMaterial({
        color: 0xd8fff9,
        metalness: 0,
        roughness: 0.12,
        transparent: true,
        opacity: 0.05,
        depthWrite: false,
        side: THREE.DoubleSide,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
        emissive: 0x2dbfae,
        emissiveIntensity: 0.05,
        envMapIntensity: 0.3
      }),
      metalTrim: new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 1,
        roughness: 0.25,
        envMapIntensity: 1.3
      }),
      graphite: new THREE.MeshPhysicalMaterial({
        color: 0x0b1420,
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.85,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.25
      }),
      black: new THREE.MeshStandardMaterial({ color: 0x02060c, metalness: 0.45, roughness: 0.4 }),
      leather: new THREE.MeshStandardMaterial({
        color: 0x75401f,
        metalness: 0.12,
        roughness: 0.56,
        envMapIntensity: 0.8
      }),
      leatherDark: new THREE.MeshStandardMaterial({
        color: 0x5c3017,
        metalness: 0.1,
        roughness: 0.6,
        envMapIntensity: 0.8
      }),
      card: new THREE.MeshPhysicalMaterial({
        color: 0xbffcf2,
        metalness: 0.1,
        roughness: 0.35,
        emissive: 0x1f8f83,
        emissiveIntensity: 0.22
      }),
      cardStripe: new THREE.MeshBasicMaterial({ color: 0x0f766e }),
      gold: new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 1,
        roughness: 0.22,
        envMapIntensity: 1.45
      }),
      screen: (map) =>
        new THREE.MeshBasicMaterial({
          map,
          toneMapped: false
        })
    };

    const magnifier = makeMagnifier(materials);
    const phone = makePhone(materials, makePhoneTexture());
    const wallet = makeWallet(materials);
    const keys = makeKeys(materials);
    world.add(magnifier, phone, wallet, keys);

    const orbitA = new THREE.Mesh(
      new THREE.TorusGeometry(2.75, 0.007, 8, 220),
      new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.16, depthWrite: false })
    );
    orbitA.rotation.set(1.16, 0.28, 0.14);
    const orbitB = new THREE.Mesh(
      new THREE.TorusGeometry(3.24, 0.006, 8, 220),
      new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.1, depthWrite: false })
    );
    orbitB.rotation.set(1.42, -0.32, -0.22);
    world.add(orbitA, orbitB);

    const glowTexture = makeGlowTexture();
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: TEAL,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.set(0.15, 0.35, -1.6);
    halo.scale.setScalar(4.6);
    world.add(halo);

    const bokeh = [];
    [
      [-2.9, 1.9, -1.2, 0.52, 0],
      [2.95, 2.05, -1.5, 0.66, 1],
      [-2.55, -1.75, 0.3, 0.4, 2],
      [2.7, -1.9, -0.7, 0.5, 0],
      [0.15, 2.7, -2.1, 0.38, 1],
      [-1.25, 2.45, 0.9, 0.26, 2],
      [3.15, 0.25, -0.9, 0.32, 1]
    ].forEach(([x, y, z, size, palette], index) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture,
          color: [TEAL, VIOLET, MINT][palette],
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(size);
      world.add(sprite);
      bokeh.push({ sprite, baseY: y, phase: index * 1.37, amplitude: 0.07 + (index % 3) * 0.03 });
    });

    const heroLight = new THREE.DirectionalLight(0xffffff, 2.5);
    heroLight.position.set(4, 5, 6);
    const rimLight = new THREE.DirectionalLight(0x8a8dff, 1.6);
    rimLight.position.set(-4, -3, -4);
    const tealLight = new THREE.PointLight(TEAL, 24, 16, 2);
    tealLight.position.set(-3.5, 1.5, 4);
    const violetLight = new THREE.PointLight(VIOLET, 18, 16, 2);
    violetLight.position.set(3.4, -2.4, 3.2);
    scene.add(new THREE.HemisphereLight(0x9fe9ff, 0x040b14, 0.85));
    scene.add(heroLight, rimLight, tealLight, violetLight);

    const movers = [
      { object: magnifier, baseY: magnifier.position.y, float: 0.11, speed: 0.72, phase: 0, swayY: 0.2, swayX: 0.06 },
      { object: phone, baseY: phone.position.y, float: 0.16, speed: 0.8, phase: 1.4, swayY: 0.28, swayX: 0.07 },
      { object: wallet, baseY: wallet.position.y, float: 0.13, speed: 0.64, phase: 2.8, swayY: 0.2, swayX: 0.06 },
      { object: keys, baseY: keys.position.y, float: 0.19, speed: 0.9, phase: 3.6, swayY: 0.32, swayX: 0.1 }
    ].map((mover) => ({
      ...mover,
      baseRotX: mover.object.rotation.x,
      baseRotY: mover.object.rotation.y
    }));

    const startTime = performance.now();
    const pointer = { x: 0, y: 0, currentX: 0, currentY: 0 };
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    function onPointerMove(event) {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    function onPointerLeave() {
      pointer.x = 0;
      pointer.y = 0;
    }

    if (!reduceMotion) {
      host.addEventListener('pointermove', onPointerMove, { passive: true });
      host.addEventListener('pointerleave', onPointerLeave);
    }

    function resize() {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      const viewWidth =
        2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
      const fit = THREE.MathUtils.clamp(viewWidth / 6.2, 0.55, 1);
      world.scale.setScalar(fit);

      if (reduceMotion) renderer.render(scene, camera);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    function frame() {
      const time = (performance.now() - startTime) / 1000;

      pointer.currentX += (pointer.x - pointer.currentX) * 0.045;
      pointer.currentY += (pointer.y - pointer.currentY) * 0.045;
      world.rotation.y = pointer.currentX * 0.12;
      world.rotation.x = -pointer.currentY * 0.06;

      for (const mover of movers) {
        const phase = time * mover.speed + mover.phase;
        mover.object.position.y = mover.baseY + Math.sin(phase) * mover.float;
        mover.object.rotation.y = mover.baseRotY + Math.sin(phase * 0.7) * mover.swayY;
        mover.object.rotation.x = mover.baseRotX + Math.sin(phase * 0.55) * mover.swayX;
      }

      magnifier.rotation.z = Math.sin(time * 0.24) * 0.06;
      orbitA.rotation.z = 0.14 + Math.sin(time * 0.12) * 0.05;
      orbitB.rotation.z = -0.22 + Math.cos(time * 0.1) * 0.04;

      for (const item of bokeh) {
        item.sprite.position.y = item.baseY + Math.sin(time * 0.4 + item.phase) * item.amplitude;
      }

      renderer.render(scene, camera);
    }

    const onContextLost = (event) => {
      event.preventDefault();
      renderer.setAnimationLoop(null);
      setFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    if (reduceMotion) {
      frame();
    } else {
      renderer.setAnimationLoop(frame);
    }

    return () => {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      const geometries = new Set();
      const materialSet = new Set();
      const textures = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        const list = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of list) {
          if (!material) continue;
          materialSet.add(material);
          for (const value of Object.values(material)) {
            if (value?.isTexture) textures.add(value);
          }
        }
      });
      textures.forEach((texture) => texture.dispose());
      materialSet.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      environment.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div
      className={`login-scene${failed ? ' is-fallback' : ''}`}
      ref={hostRef}
      aria-hidden="true"
    >
      {failed && (
        <div className="login-scene-fallback">
          <span className="login-fallback-orbit orbit-one" />
          <span className="login-fallback-orbit orbit-two" />
          <span className="login-fallback-core" />
        </div>
      )}
    </div>
  );
}
