import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CharacterCustomization } from '../../shared/types';
import { animateAvatarRig, buildAvatarRig } from '../game/AvatarBuilder';
import { detectSoftwareWebGL } from '../game/WorldEngine';

interface CharacterPreview3DProps {
  customization: CharacterCustomization;
  displayName?: string;
}

export function CharacterPreview3D({ customization, displayName }: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef<{
    scene: THREE.Scene;
    rig: ReturnType<typeof buildAvatarRig> | null;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
  } | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const isSoftwareGl = detectSoftwareWebGL();
    const width = Math.max(el.clientWidth, 240);
    const height = Math.max(el.clientHeight, 260);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#E0F2FE', '#CBD5E1', 1.1);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF7ED', 1.7);
    key.position.set(4, 6, 5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#7DD3FC', 0.85);
    rim.position.set(-4, 3, -4);
    scene.add(rim);

    // Subtle podium pedestal
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.24, 32),
      new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.4, metalness: 0.2 })
    );
    podium.position.y = -0.12;
    scene.add(podium);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 1.65, 4.35);
    camera.lookAt(0, 1.05, 0);

    const rig = buildAvatarRig(customization, displayName);
    scene.add(rig.root);

    stateRef.current = { scene, rig, renderer, camera };

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const renderLoop = () => {
      if (disposed || !stateRef.current) return;
      const t = clock.getElapsedTime();
      if (stateRef.current.rig) {
        stateRef.current.rig.root.rotation.y = Math.sin(t * 0.7) * 0.55;
        animateAvatarRig(stateRef.current.rig, t, false, false);
      }
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(renderLoop, 120);
      } else {
        frameId = requestAnimationFrame(renderLoop);
      }
    };
    renderLoop();

    const handleResize = () => {
      if (!el || disposed) return;
      const nw = Math.max(el.clientWidth, 240);
      const nh = Math.max(el.clientHeight, 260);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      if (stateRef.current?.rig) stateRef.current.rig.dispose();
      renderer.dispose();
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ctx = stateRef.current;
    if (!ctx) return;
    if (ctx.rig) {
      ctx.scene.remove(ctx.rig.root);
      ctx.rig.dispose();
    }
    const nextRig = buildAvatarRig(customization, displayName);
    ctx.scene.add(nextRig.root);
    ctx.rig = nextRig;
  }, [customization, displayName]);

  return (
    <div
      ref={mountRef}
      className="w-full h-[290px] rounded-xl overflow-hidden bg-gradient-to-b from-[#E0F2FE] via-[#F1F5F9] to-[#E2E8F0] border border-[#DCE5F0]"
      aria-label="Pratinjau karakter 3D"
    />
  );
}
