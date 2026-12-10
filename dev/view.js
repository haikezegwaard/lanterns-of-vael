import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { G } from '../src/state.js';
import * as CH from '../src/chars.js';
G.Q = { high: true, shadows: false, bloom: false };
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa0b0);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
const cam = new THREE.PerspectiveCamera(35, 1, .1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.2)); const sun = new THREE.DirectionalLight(0xfff0dd, 2.5); sun.position.set(3, 6, 5); scene.add(sun);
const grid = new THREE.GridHelper(40, 40, 0x445566, 0x667788); scene.add(grid);
let items = [];
const fwd = new THREE.Mesh(new THREE.BoxGeometry(.03, .01, 1.2), new THREE.MeshBasicMaterial({ color: 0xff2200 })); fwd.position.set(0, .01, 1.2); scene.add(fwd); // marks +Z (forward) in front of x=0
window.V = {
  ready: CH.loadChars('models/').then(() => true),
  // specs: [{model, opts, attack:[kind,dur], state:{}, t: seconds to advance, x}]
  show(specs, w, h, camPos, look) {
    for (const i of items) scene.remove(i); items = [];
    renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px'; cam.aspect = w / h; cam.updateProjectionMatrix(); cam.position.set(...camPos); cam.lookAt(...look);
    for (const s of specs) {
      const m = s.creature ? CH.makeCreature(s.model, s.opts || {}) : CH.makeChar(s.model, s.opts || {}); m.position.x = s.x || 0; m.position.z = s.z || 0; m.rotation.y = s.ry || 0; scene.add(m); items.push(m);
      if (s.stick && m.userData.grip) { const b = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.1, .02), new THREE.MeshBasicMaterial({ color: 0xff3355 })); b.position.y = .5; m.userData.grip.add(b); }
      const st = s.state || {}; if (!s.tpose) { m.userData.anim(0.5, st); m.userData.anim(0.5, st); }
      if (s.attack) m.userData.attack(...s.attack);
      let t = s.t || 0; while (t > 1e-6) { const d = Math.min(1 / 60, t); m.userData.anim(d, typeof s.fn === 'string' ? eval(s.fn)(s.t - t) : st); t -= d; }
      if (s.pose) m.userData.pose(...s.pose);
    }
    renderer.render(scene, cam); return items.length;
  },
  CH, THREE, scene, get items() { return items; }, render: () => renderer.render(scene, cam),
};
