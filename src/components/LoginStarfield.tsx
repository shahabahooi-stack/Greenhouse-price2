import { useEffect, useRef } from "react";
import * as THREE from "three";

// Lightweight starfield tunnel for the login screen (three.js loaded in the browser only).
export function LoginStarfield() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false;
    let cleanup = () => {};
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    void Promise.resolve().then(() => {
      if (disposed) return;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      } catch {
        // No WebGL on this device: keep the static gradient background.
        return;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(host.clientWidth, host.clientHeight);
      renderer.setClearColor(0x05060f, 1);
      host.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(45, host.clientWidth / host.clientHeight, 0.1, 80);
      camera.position.set(0, 0, 5);

      const count = window.innerWidth < 640 ? 2200 : 4200;
      const depth = 30;
      const pos = new Float32Array(count * 3);
      const scale = new Float32Array(count);
      const phase = new Float32Array(count);
      const pal = new Float32Array(count);
      const bright = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 24;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 16;
        pos[i * 3 + 2] = (Math.random() - 0.5) * depth;
        pal[i] = Math.floor(Math.random() * 3);
        bright[i] = 0.7 + Math.random() * 0.6;
        scale[i] = 0.5 + Math.pow(Math.random(), 1.4) * 2.5;
        phase[i] = Math.random();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("aScale", new THREE.BufferAttribute(scale, 1));
      geo.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
      geo.setAttribute("aPalette", new THREE.BufferAttribute(pal, 1));
      geo.setAttribute("aBright", new THREE.BufferAttribute(bright, 1));

      let U!: {
        uTime: { value: number }; uSize: { value: number }; uOpacity: { value: number };
        uDrift: { value: number }; uDepth: { value: number }; uCursor: { value: InstanceType<typeof THREE.Vector3> };
        uActivity: { value: number }; uColorA: { value: InstanceType<typeof THREE.Color> };
        uColorB: { value: InstanceType<typeof THREE.Color> }; uColorC: { value: InstanceType<typeof THREE.Color> };
        uBrightness: { value: number };
      };
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: (U = {
          uTime: { value: 0 },
          uSize: { value: 50 * renderer.getPixelRatio() },
          uOpacity: { value: 0 },
          uDrift: { value: 0 },
          uDepth: { value: depth },
          uCursor: { value: new THREE.Vector3() },
          uActivity: { value: 0 },
          uColorA: { value: new THREE.Color("#aef6cf") },
          uColorB: { value: new THREE.Color("#5fe6a0") },
          uColorC: { value: new THREE.Color("#eafff2") },
          uBrightness: { value: 1.85 },
        }),
        vertexShader: `
          uniform float uTime, uSize, uDrift, uDepth, uActivity;
          uniform vec3 uCursor, uColorA, uColorB, uColorC;
          attribute float aScale, aPhase, aPalette, aBright;
          varying vec3 vColor; varying float vTwinkle;
          void main(){
            vec3 p = position;
            p.z = mod(p.z + uDrift + uDepth*0.5, uDepth) - uDepth*0.5;
            vTwinkle = 0.55 + 0.45*sin(uTime*1.6 + aPhase*6.2831);
            vec4 mp = modelMatrix * vec4(p,1.0);
            vec3 tp = mp.xyz - uCursor;
            float f = smoothstep(5.0, 0.0, length(tp));
            mp.xyz += normalize(tp + vec3(0.0001)) * f * 0.35 * uActivity;
            vec4 vp = viewMatrix * mp;
            gl_Position = projectionMatrix * vp;
            gl_PointSize = uSize * aScale / -vp.z;
            vec3 b = aPalette < 0.5 ? uColorA : (aPalette < 1.5 ? uColorB : uColorC);
            vColor = b * aBright;
          }`,
        fragmentShader: `
          uniform float uOpacity, uBrightness;
          varying vec3 vColor; varying float vTwinkle;
          void main(){
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float s = pow(1.0 - d*2.0, 4.0);
            gl_FragColor = vec4(vColor * s * uBrightness, s * uOpacity * vTwinkle);
          }`,
      });
      const group = new THREE.Group();
      group.add(new THREE.Points(geo, mat));
      scene.add(group);

      const ndc = { x: 0, y: 0, sx: 0, sy: 0, active: false, last: 0 };
      const world = new THREE.Vector3();
      const target = new THREE.Vector3();
      const onMove = (e: PointerEvent) => {
        ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
        ndc.y = -((e.clientY / window.innerHeight) * 2 - 1);
        ndc.active = true;
        ndc.last = performance.now();
      };
      const onLeave = () => (ndc.active = false);
      const onResize = () => {
        renderer.setSize(host.clientWidth, host.clientHeight);
        camera.aspect = host.clientWidth / host.clientHeight;
        camera.updateProjectionMatrix();
      };
      window.addEventListener("pointermove", onMove);
      document.addEventListener("pointerleave", onLeave);
      window.addEventListener("resize", onResize);

      const start = performance.now();
      let t0 = start / 1000;
      let raf = 0;
      const frame = () => {
        raf = requestAnimationFrame(frame);
        if (document.hidden) return;
        const now = performance.now();
        const t = now / 1000;
        const dt = Math.min(0.05, t - t0);
        t0 = t;
        const speed = reduce ? 0.15 : 1;
        U.uTime.value = t;
        U.uDrift.value += dt * 2.35 * speed;
        U.uOpacity.value = Math.min(1, Math.max(0, (now - start - 300) / 1400)) * 2;
        group.rotation.z += dt * 0.03 * speed;

        ndc.sx += (ndc.x - ndc.sx) * 0.06;
        ndc.sy += (ndc.y - ndc.sy) * 0.06;
        target.set(0, 0, 0);
        if (ndc.active) {
          const v = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(camera).sub(camera.position).normalize();
          if (Math.abs(v.z) > 1e-4) {
            const k = -camera.position.z / v.z;
            if (k > 0 && Number.isFinite(k)) target.copy(camera.position).addScaledVector(v, k);
          }
        }
        world.lerp(target, 0.12);
        const want = ndc.active && now - ndc.last < 3000 ? 1 : 0;
        U.uActivity.value += (want - U.uActivity.value) * 0.06;
        U.uCursor.value.copy(world);

        camera.position.set(ndc.sx * 0.6, ndc.sy * 0.6, 5);
        camera.lookAt(ndc.sx * 0.6, ndc.sy * 0.6, -10);
        renderer.render(scene, camera);
      };
      frame();
      host.dataset["sceneReady"] = "true";

      cleanup = () => {
        cancelAnimationFrame(raf);
        window.removeEventListener("pointermove", onMove);
        document.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("resize", onResize);
        geo.dispose();
        mat.dispose();
        renderer.dispose();
        renderer.domElement.remove();
      };
    });

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-0"
      style={{ background: "radial-gradient(ellipse at center, #0a0a24 0%, #03040a 100%)" }}
    />
  );
}
