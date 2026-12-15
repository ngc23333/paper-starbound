import * as THREE from '../vendor/three.module.js';

/** Generated torn-paper portraits retain their source aspect, with feet at y=0.
 * No limb deformation, non-uniform scaling, or primitive replacement character.
 * The scene owns group placement, textures and disposal on chapter changes.
 */
export function createPaperNPC(npc, levelIndex, glowTexture) {
  const group = new THREE.Group(); group.name = `paper-npc-${levelIndex}`;
  const visual = new THREE.Group(); group.add(visual);
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, alphaTest: .035, depthWrite: false, side: THREE.DoubleSide });
  const portrait = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  portrait.visible = false; visual.add(portrait);
  const haloMaterial = new THREE.MeshBasicMaterial({ color: 0xffdb94, map: glowTexture, transparent: true, opacity: .12, depthWrite: false, blending: THREE.AdditiveBlending });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(135, 135), haloMaterial); halo.position.set(0, 73, -4); group.add(halo);
  let cancelled = false;
  const result = {
    group, name: npc.name, loaded: false, error: null, sourceAspect: null,
    update(time, near = false) {
      // Original generated artwork faces left, towards the approaching traveller.
      visual.rotation.z = Math.sin(time * 1.15 + levelIndex) * .012;
      visual.position.y = Math.sin(time * 1.4 + levelIndex) * .65;
      haloMaterial.opacity = (near ? .2 : .08) + Math.sin(time * 1.8) * .025;
    },
    dispose() { cancelled = true; material.map?.dispose(); portrait.geometry.dispose(); material.dispose(); halo.geometry.dispose(); haloMaterial.dispose(); }
  };
  result.ready = new THREE.TextureLoader().loadAsync(`assets/npc/npc-${levelIndex}.png`).then(texture => {
    if (cancelled) { texture.dispose(); return false; }
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
    result.sourceAspect = texture.image.width / texture.image.height;
    const height = 140, width = height * result.sourceAspect;
    portrait.geometry.dispose(); portrait.geometry = new THREE.PlaneGeometry(width, height);
    portrait.position.y = height / 2; material.map = texture; material.needsUpdate = true;
    portrait.visible = true; result.loaded = true; return true;
  }).catch(error => {
    result.error = error; result.loaded = false;
    // The page remains playable; no mismatched substitute artwork is shown.
    console.warn(`NPC artwork unavailable: assets/npc/npc-${levelIndex}.png`);
    return false;
  });
  return result;
}
