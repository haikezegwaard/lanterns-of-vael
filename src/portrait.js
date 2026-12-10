// Face portraits: renders the head of a character that already stands in the world (so it always shows the real model)
// into a small off-screen target, lit by its own two lights, and copies the result to a 2D canvas.
import * as THREE from 'three';
import { G } from './state.js';

const S = 160, LAYER = 1;
let rt, cam, buf, renderer, lights;
const v = new THREE.Vector3(), q = new THREE.Vector3();

export function initPortrait(r) {
  renderer = r; rt = new THREE.WebGLRenderTarget(S, S, { depthBuffer: true }); buf = new Uint8Array(S * S * 4);
  cam = new THREE.PerspectiveCamera(24, 1, .1, 20); cam.layers.set(LAYER);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.6), fill = new THREE.DirectionalLight(0x9db8ff, .9), amb = new THREE.AmbientLight(0xffffff, .95);
  lights = [key, fill, amb]; for (const l of lights) { l.layers.set(LAYER); G.scene.add(l); if (l.target) G.scene.add(l.target); }
}
function headOf(model) {
  const u = model.userData; if (u.headBone !== undefined) return u.headBone;
  let b = null; model.traverse(o => { if (!b && o.isBone && /Head$/.test(o.name)) b = o; }); u.headBone = b;
  model.traverse(o => o.layers.enable(LAYER)); return b;
}
// draws the model's face into the given canvas; returns false when it could not
export function drawPortrait(model, canvas) {
  if (!renderer || !model || !model.parent) return false;
  const head = headOf(model); model.updateWorldMatrix(true, true);
  const sc = model.scale.y || 1, yaw = model.rotation.y;
  if (head) { head.getWorldPosition(v); v.y += .05 * sc; } else { new THREE.Box3().setFromObject(model).getCenter(q); const top = new THREE.Box3().setFromObject(model).max.y; v.set(q.x, top - .22 * sc, q.z); }
  const d = 1.75 * Math.max(.8, sc), fx = Math.sin(yaw), fz = Math.cos(yaw);
  cam.position.set(v.x + fx * d + fz * .2 * d, v.y + .06 * d, v.z + fz * d - fx * .2 * d); cam.lookAt(v.x, v.y - .02, v.z); cam.updateMatrixWorld();
  lights[0].position.set(cam.position.x + fz * 1.5, cam.position.y + 1.8, cam.position.z - fx * 1.5); lights[0].target.position.copy(v);
  lights[1].position.set(v.x - fz * 2 - fx, v.y + .4, v.z + fx * 2 - fz); lights[1].target.position.copy(v); lights[0].target.updateMatrixWorld(); lights[1].target.updateMatrixWorld();
  const scene = G.scene, bg = scene.background, fog = scene.fog, was = model.visible, prevRT = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), sh = renderer.shadowMap.autoUpdate;
  scene.background = null; model.visible = true; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, cam);
  renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
  renderer.setRenderTarget(prevRT); renderer.setClearAlpha(ca); scene.background = bg; scene.fog = fog; model.visible = was; renderer.shadowMap.autoUpdate = sh;
  canvas.width = canvas.height = S; const ctx = canvas.getContext('2d'), img = ctx.createImageData(S, S), o = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4;
    for (let k = 0; k < 3; k++) { const c = buf[i + k] / 255; o[j + k] = Math.min(255, Math.pow(c / (c * .25 + .82), 1 / 2.2) * 255); } // soft shoulder + gamma (the target holds linear light)
    o[j + 3] = buf[i + 3];
  }
  ctx.putImageData(img, 0, 0); return true;
}
