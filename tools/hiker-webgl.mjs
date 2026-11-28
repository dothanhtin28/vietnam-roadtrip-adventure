import {
  AmbientLight, AnimationMixer, DirectionalLight, Group, PerspectiveCamera,
  Quaternion, Scene, Vector3, WebGLRenderer
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

function footChain(model, side) {
  const thigh = model.getObjectByName(side + 'Thigh');
  const shin = model.getObjectByName(side + 'Shin');
  const boot = model.getObjectByName(side + 'Foot');
  const upper = shin.position.length(), lower = boot.position.length();
  const thighAxis = shin.position.clone().normalize(), shinAxis = boot.position.clone().normalize();
  const fromParent = (point, joint) => point.applyQuaternion(joint.quaternion).add(joint.position);
  function current() {
    const position = fromParent(fromParent(fromParent(boot.position.clone(), shin), thigh), thigh.parent);
    const rotation = thigh.parent.quaternion.clone().multiply(thigh.quaternion).multiply(shin.quaternion).multiply(boot.quaternion);
    return { position, rotation };
  }
  const neutral = current();
  return {
    current,
    settle(contact, progress, lift) {
      const hip = fromParent(thigh.position.clone(), thigh.parent);
      const goal = contact.position.clone().lerp(neutral.position, progress);
      goal.y += lift;
      const delta = goal.clone().sub(hip), direction = delta.clone().normalize();
      const length = Math.max(Math.abs(upper - lower) + .001, Math.min(upper + lower - .001, delta.length()));
      const reach = (upper * upper - lower * lower + length * length) / (2 * length);
      const bend = new Vector3(0, 0, 1).addScaledVector(direction, -direction.z).normalize();
      const knee = hip.clone().addScaledVector(direction, reach).addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - reach * reach)));
      const ankle = hip.clone().addScaledVector(direction, length);
      const thighRotation = new Quaternion().setFromUnitVectors(thighAxis, knee.clone().sub(hip).normalize());
      const shinRotation = new Quaternion().setFromUnitVectors(shinAxis, ankle.clone().sub(knee).normalize());
      const inverseThigh = thighRotation.clone().invert(), inverseShin = shinRotation.clone().invert();
      thigh.quaternion.copy(thigh.parent.quaternion.clone().invert().multiply(thighRotation));
      shin.position.copy(knee.clone().sub(hip).applyQuaternion(inverseThigh));
      shin.quaternion.copy(inverseThigh.multiply(shinRotation));
      boot.position.copy(ankle.sub(knee).applyQuaternion(inverseShin));
      boot.quaternion.copy(inverseShin.multiply(contact.rotation.clone().slerp(neutral.rotation, progress)));
    }
  };
}

function create() {
  const asset = globalThis.TrailHikerGLB;
  if (!asset) return null;
  let renderer;
  try {
    renderer = new WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  renderer.setClearColor(0, 0);
  const scene = new Scene(), camera = new PerspectiveCamera(45, 1, 1.25, 500);
  const mount = new Group(), target = new Vector3();
  scene.add(mount, new AmbientLight(0xffefda, 1.55));
  const daylight = new DirectionalLight(0xffefd3, 2.1);
  daylight.position.set(-3, 7, 4);
  scene.add(daylight);
  mount.matrixAutoUpdate = false;
  let mixer, idle, walk, left, right, turn, stride, feet;
  let settling = null, walkingBefore = false;
  let walking = 0, turning = 0, angle = 0, turnQuiet = 1, width = 0, height = 0;
  const clamp = v => Math.max(0, Math.min(v, 1));
  const follow = (a, b, dt, rate) => a + (b - a) * (1 - Math.exp(-dt * rate));
  const payload = Uint8Array.from(atob(asset), ch => ch.charCodeAt(0));
  new GLTFLoader().parse(payload.buffer, '', result => {
    const model = result.scene;
    mount.add(model);
    result.scene.traverse(object => { if (object.isMesh) object.frustumCulled = false; });
    mixer = new AnimationMixer(model);
    const action = name => mixer.clipAction(result.animations.find(clip => clip.name === name)).play();
    idle = action('Idle');
    walk = action('Walk');
    left = action('TurnLeft');
    right = action('TurnRight');
    turn = right;
    stride = result.parser.json.asset.extras.stride;
    feet = ['Left', 'Right'].map(side => footChain(model, side));
  }, () => renderer.dispose());

  return {
    render({ cam, pos, cameraAxes, heading, scale, grade, dt, seconds, moving, distance, turnDelta, reduced,
      bounds, canvasWidth, canvasHeight, horizon, focal }) {
      if (!mixer || renderer.getContext().isContextLost()) return null;
      const { left: x, top: y, width: w, height: h } = bounds;
      if (!w || !h) return null;
      if (w !== width || h !== height) {
        width = w;
        height = h;
        renderer.setSize(w, h, false);
      }
      const step = moving && distance > .0003;
      if (step) walk.time = (walk.time + distance / (stride * scale)) % walk.getClip().duration;
      const yawSpeed = dt ? Math.abs(turnDelta) / dt : 0;
      const pivot = !step && yawSpeed > .16;
      if (step || pivot) settling = null;
      else if (walkingBefore && walking > .22) {
        const contacts = feet.map(foot => foot.current());
        const [a, b] = contacts.map(contact => contact.position);
        const first = Math.abs(a.y - b.y) > .025 ? Number(b.y > a.y) : Number(b.z < a.z);
        settling = { contacts, first, time: 0 };
      }
      walkingBefore = step;
      if (pivot) {
        const direction = turnDelta < 0 ? left : right;
        if (turnQuiet > .18 || turn !== direction) angle = 0;
        turn = direction;
        angle = Math.min(Math.PI, angle + Math.abs(turnDelta));
        turnQuiet = 0;
      } else turnQuiet += dt;
      // The clip is retimed by distance, so slow walking keeps the same full contact poses.
      walking = follow(walking, step ? 1 : 0, dt, step ? 15 : 13);
      turning = follow(turning, pivot ? clamp(yawSpeed / .75) : 0, dt, 15);
      const walkWeight = walking;
      const turnWeight = (1 - walkWeight) * turning * (reduced ? .52 : 1);
      idle.time = seconds % idle.getClip().duration;
      idle.setEffectiveWeight(1 - walkWeight - turnWeight);
      walk.setEffectiveWeight(walkWeight);
      const other = turn === left ? right : left;
      turn.time = Math.min(.99999, angle / Math.PI) * turn.getClip().duration;
      turn.setEffectiveWeight(turnWeight);
      other.setEffectiveWeight(0);
      mixer.update(0);
      if (settling) {
        for (const [i, foot] of feet.entries()) {
          const delay = i === settling.first ? 0 : .13;
          const elapsed = clamp((settling.time - delay) / .24);
          const ease = elapsed * elapsed * (3 - 2 * elapsed);
          foot.settle(settling.contacts[i], ease, Math.sin(ease * Math.PI) * (i === settling.first ? .071 : .044));
        }
        settling.time += dt;
        if (settling.time > .37) settling = null;
      }

      const { fx, fz, cp, sp } = cameraAxes;
      camera.position.set(cam.x, cam.h, -cam.z);
      camera.up.set(fx * sp, cp, -fz * sp);
      target.set(cam.x + fx * cp, cam.h - sp, -cam.z - fz * cp);
      camera.lookAt(target);
      camera.fov = Math.atan(canvasHeight / (2 * focal)) * 360 / Math.PI;
      camera.setViewOffset(canvasWidth, canvasHeight, x, y + canvasHeight / 2 - horizon, w, h);

      const c = Math.cos(heading), s = Math.sin(heading);
      mount.matrix.set(
        c * scale, 0, s * scale, pos.x,
        0, scale, grade * scale, pos.h,
        s * scale, 0, -c * scale, -pos.z,
        0, 0, 0, 1
      );
      mount.matrixWorldNeedsUpdate = true;
      renderer.render(scene, camera);
      return renderer.domElement;
    },
    reset() {
      walking = turning = angle = 0;
      turnQuiet = 1;
      settling = null;
      walkingBefore = false;
      if (walk) walk.time = left.time = right.time = 0;
    }
  };
}

globalThis.TrailHikerMotion = { create };
