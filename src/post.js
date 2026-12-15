// Post-traitement « Ultra » : halos lumineux (bloom) + anticrénelage MSAA.
// Les autres niveaux de qualité rendent directement à l'écran (aucun coût).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export class Post {
  // overlay : scène dessinée par-dessus (vue à la 1re personne), sans être floutée par le bloom
  constructor(renderer, scene, camera, { overlay = null, overlayCam = null, strength = 0.42, radius = 0.55, threshold = 0.8 } = {}) {
    this.r = renderer; this.overlay = overlay; this.overlayCam = overlayCam;
    const pr = renderer.getPixelRatio(), w = Math.max(1, innerWidth), h = Math.max(1, innerHeight);
    const gl2 = renderer.capabilities.isWebGL2 !== false;
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: gl2 ? 4 : 0 });
    this.comp = new EffectComposer(renderer, rt);
    this.mainPass = new RenderPass(scene, camera);
    this.comp.addPass(this.mainPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), strength, radius, threshold);
    this.comp.addPass(this.bloom);
    if (overlay) {
      const vp = new RenderPass(overlay, overlayCam); vp.clear = false; vp.clearDepth = true;
      this.vmPass = vp; this.comp.addPass(vp);
    }
    this.comp.addPass(new OutputPass());
  }
  setCamera(cam) { this.mainPass.camera = cam; }
  render(showOverlay = true) {
    if (this.vmPass) this.vmPass.enabled = showOverlay;
    this.comp.render();
  }
  resize() { this.comp.setPixelRatio(this.r.getPixelRatio()); this.comp.setSize(innerWidth, innerHeight); }
  dispose() {
    this.comp.renderTarget1.dispose(); this.comp.renderTarget2.dispose();
    for (const p of this.comp.passes) if (p.dispose) p.dispose();
  }
}
