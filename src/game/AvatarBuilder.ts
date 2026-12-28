import * as THREE from 'three';
import { CharacterCustomization } from '../../shared/types';
import { createContactShadowTexture, createNameSprite } from './ProceduralTextures';

export interface AvatarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  emoteSprite: THREE.Sprite | null;
  dispose: () => void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;

function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  return sharedShadowTex;
}

export function buildAvatarRig(
  customization: CharacterCustomization,
  displayName?: string,
  subLabel?: string
): AvatarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isRobot = customization.style === 'robot';
  const isCoder = customization.style === 'coder';

  const skinMat = new THREE.MeshStandardMaterial({
    color: isRobot ? '#F1F5F9' : customization.skinColor,
    roughness: isRobot ? 0.25 : 0.62,
    metalness: isRobot ? 0.35 : 0.02,
  });

  const outfitMat = new THREE.MeshStandardMaterial({
    color: customization.outfitColor,
    roughness: isRobot ? 0.28 : 0.58,
    metalness: isRobot ? 0.42 : 0.08,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: customization.accentColor,
    roughness: 0.22,
    metalness: 0.55,
    emissive: customization.accentColor,
    emissiveIntensity: 0.14,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: customization.hairColor,
    roughness: 0.72,
    metalness: 0.04,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.45,
    metalness: 0.25,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.42,
    metalness: 0.05,
  });

  // Grounded soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 1.15),
    new THREE.MeshBasicMaterial({ map: getShadowTex(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  // Legs (pivot at hip y = 0.56 so bottom sits flush at y = 0)
  const makeLeg = (offsetX: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(offsetX, 0.56, 0);

    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.115, 0.26, 6, 12),
      isRobot ? skinMat : darkTrimMat
    );
    upper.position.y = -0.22;
    upper.castShadow = true;
    legGroup.add(upper);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.49, 0.05);
    shoe.castShadow = true;
    legGroup.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.35), accentMat);
    sole.position.set(0, -0.54, 0.05);
    legGroup.add(sole);

    bodyGroup.add(legGroup);
    return legGroup;
  };

  const leftLeg = makeLeg(-0.16);
  const rightLeg = makeLeg(0.16);

  // Torso (primary silhouette)
  const torso = new THREE.Mesh(
    isRobot
      ? new THREE.CylinderGeometry(0.32, 0.28, 0.68, 16)
      : new THREE.CapsuleGeometry(0.29, 0.36, 8, 16),
    outfitMat
  );
  torso.position.y = 0.92;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Chest tech emblem / stripe
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), accentMat);
  chestPlate.position.set(0, 1.0, 0.27);
  bodyGroup.add(chestPlate);

  // Collar / hoodie trim
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, isCoder ? 0.08 : 0.055, 8, 18),
    isCoder ? accentMat : darkTrimMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.24;
  bodyGroup.add(collar);

  // Backpack / Tech Pack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.2), darkTrimMat);
  pack.position.set(0, 0.98, -0.28);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const packLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.08, 0.04),
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.75,
      roughness: 0.2,
    })
  );
  packLight.position.set(0, 1.06, -0.39);
  bodyGroup.add(packLight);

  // Arms (pivot at shoulder y = 1.18)
  const makeArm = (offsetX: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(offsetX, 1.16, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), outfitMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), skinMat);
    hand.position.y = -0.43;
    hand.castShadow = true;
    armGroup.add(hand);

    bodyGroup.add(armGroup);
    return armGroup;
  };

  const leftArm = makeArm(-0.39);
  const rightArm = makeArm(0.39);

  // Head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(
    isRobot ? new THREE.BoxGeometry(0.64, 0.54, 0.54) : new THREE.SphereGeometry(0.34, 22, 18),
    skinMat
  );
  head.castShadow = true;
  headGroup.add(head);

  if (isRobot) {
    // Glowing ceramic visor screen
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.28, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#0EA5E9',
        emissive: '#0EA5E9',
        emissiveIntensity: 0.65,
        roughness: 0.15,
        metalness: 0.2,
      })
    );
    visor.position.set(0, 0.02, 0.26);
    headGroup.add(visor);
  } else {
    // Friendly eyes
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.15 });
    const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), eyeMat);
    leftEye.position.set(-0.11, 0.04, 0.31);
    const rightEye = leftEye.clone();
    rightEye.position.x = 0.11;
    headGroup.add(leftEye, rightEye);

    // Hair cap sculpted silhouette
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.365, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairCrown.position.y = 0.03;
    hairCrown.rotation.x = -0.18;
    headGroup.add(hairCrown);

    if (isCoder) {
      // Neat side hair buns
      const bunL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), hairMat);
      bunL.position.set(-0.26, -0.02, -0.22);
      const bunR = bunL.clone();
      bunR.position.x = 0.26;
      headGroup.add(bunL, bunR);
    }
  }

  // Accessories
  if (customization.accessory === 'glasses') {
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.11, 0.06),
      new THREE.MeshStandardMaterial({
        color: '#0284C7',
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.4,
      })
    );
    rim.position.set(0, 0.05, 0.34);
    headGroup.add(rim);
  } else if (customization.accessory === 'headphones') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.04, 8, 18, Math.PI),
      darkTrimMat
    );
    band.position.y = 0.04;
    headGroup.add(band);
    const earGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14);
    const earL = new THREE.Mesh(earGeo, accentMat);
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.36, 0.03, 0);
    const earR = earL.clone();
    earR.position.x = 0.36;
    headGroup.add(earL, earR);
  } else if (customization.accessory === 'cap') {
    const capTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      accentMat
    );
    capTop.position.y = 0.08;
    headGroup.add(capTop);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.3), darkTrimMat);
    brim.position.set(0, 0.15, 0.36);
    headGroup.add(brim);
  } else if (customization.accessory === 'antenna') {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.36, 8), darkTrimMat);
    rod.position.set(0, 0.44, 0);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 12, 12),
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.9,
      })
    );
    orb.position.set(0, 0.64, 0);
    headGroup.add(rod, orb);
  }

  // Name sprite overhead
  if (displayName) {
    const nameSprite = createNameSprite(displayName, subLabel, customization.accentColor || '#0284C7');
    nameSprite.position.set(0, 2.48, 0);
    root.add(nameSprite);
  }

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat && !(mat as THREE.MeshBasicMaterial).map?.isTexture) {
          mat.dispose();
        }
      }
      if ((obj as THREE.Sprite).isSprite) {
        const spr = obj as THREE.Sprite;
        spr.material.map?.dispose();
        spr.material.dispose();
      }
    });
  };

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    emoteSprite: null,
    dispose,
  };
}

export function animateAvatarRig(
  rig: AvatarRig,
  time: number,
  moving: boolean,
  jumping: boolean
) {
  if (moving && !jumping) {
    const swing = Math.sin(time * 10.5) * 0.58;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.85;
    rig.rightArm.rotation.x = swing * 0.85;
    rig.bodyGroup.position.y = Math.abs(Math.sin(time * 10.5)) * 0.08;
    rig.headGroup.rotation.z = Math.sin(time * 5.25) * 0.04;
  } else if (jumping) {
    rig.leftLeg.rotation.x = -0.35;
    rig.rightLeg.rotation.x = 0.25;
    rig.leftArm.rotation.x = -1.2;
    rig.rightArm.rotation.x = -1.2;
    rig.bodyGroup.position.y = 0;
  } else {
    rig.leftLeg.rotation.x *= 0.82;
    rig.rightLeg.rotation.x *= 0.82;
    rig.leftArm.rotation.x *= 0.82;
    rig.rightArm.rotation.x *= 0.82;
    rig.bodyGroup.position.y = Math.sin(time * 2.4) * 0.025;
    rig.headGroup.rotation.z = Math.sin(time * 1.4) * 0.02;
  }
}
