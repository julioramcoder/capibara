"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState, useEffect } from "react";
import { AdditiveBlending } from "three";
import type { BufferAttribute, BufferGeometry, Group, LineBasicMaterial } from "three";

export type NeuralVariant = "auth" | "admin" | "supervisor" | "learning";

interface VariantCfg {
  nodeCount: number;
  particleCount: number;
  threshold2: number;
  speed: number;
  nodeColor: string;
  glowColor: string;
  lineColor: string;
  deepLineColor: string;
  particleColor: string;
  sparkColor: string;
  nodeSize: number;
  lineOpacity: number;
  nodeOpacity: number;
  cameraZ: number;
  spread: number;
  bgColor: string;
}

const VARIANTS: Record<NeuralVariant, VariantCfg> = {
  auth: {
    nodeCount: 240,
    particleCount: 480,
    threshold2: 1.44,
    speed: 0.038,
    nodeColor: "#aaeeff",
    glowColor: "#0099ff",
    lineColor: "#0099ff",
    deepLineColor: "#0033aa",
    particleColor: "#0044bb",
    sparkColor: "#ffffff",
    nodeSize: 0.026,
    lineOpacity: 0.45,
    nodeOpacity: 0.90,
    cameraZ: 2.3,
    spread: 2.2,
    bgColor: "#020510",
  },
  admin: {
    nodeCount: 300,
    particleCount: 600,
    threshold2: 1.69,
    speed: 0.030,
    nodeColor: "#00ffee",
    glowColor: "#0077ff",
    lineColor: "#0077ff",
    deepLineColor: "#002299",
    particleColor: "#0033aa",
    sparkColor: "#aaffff",
    nodeSize: 0.022,
    lineOpacity: 0.38,
    nodeOpacity: 0.82,
    cameraZ: 3.2,
    spread: 2.9,
    bgColor: "#010812",
  },
  supervisor: {
    nodeCount: 260,
    particleCount: 520,
    threshold2: 1.44,
    speed: 0.042,
    nodeColor: "#55eeff",
    glowColor: "#00aaff",
    lineColor: "#00aaff",
    deepLineColor: "#002266",
    particleColor: "#003388",
    sparkColor: "#ccffff",
    nodeSize: 0.024,
    lineOpacity: 0.40,
    nodeOpacity: 0.80,
    cameraZ: 2.8,
    spread: 2.6,
    bgColor: "#010a14",
  },
  learning: {
    nodeCount: 200,
    particleCount: 400,
    threshold2: 1.21,
    speed: 0.026,
    nodeColor: "#66eeff",
    glowColor: "#0088cc",
    lineColor: "#0088cc",
    deepLineColor: "#001a55",
    particleColor: "#003366",
    sparkColor: "#bbffff",
    nodeSize: 0.020,
    lineOpacity: 0.33,
    nodeOpacity: 0.72,
    cameraZ: 2.6,
    spread: 2.4,
    bgColor: "#010a14",
  },
};

// Quadratic Bezier curve parameters
const CURVE_SEGS = 6;
const VERTS_PER_CONN = CURVE_SEGS * 2;          // 12 vertices per curved connection
const MAX_PRIMARY_CONN = 1500;
const MAX_DEEP_CONN = 750;
const MAX_P_FLOATS = MAX_PRIMARY_CONN * VERTS_PER_CONN * 3; // 54000
const MAX_D_FLOATS = MAX_DEEP_CONN * VERTS_PER_CONN * 3;   // 27000
const SPARK_COUNT = 80;

// Module-level stable offsets for Bezier control points — keyed by node-pair hash
const OFFSET_TABLE_SIZE = 4096;
const offTable = new Float32Array(OFFSET_TABLE_SIZE * 3);
for (let k = 0; k < OFFSET_TABLE_SIZE * 3; k++) offTable[k] = Math.random() * 2 - 1;

// Writes one quadratic Bezier as CURVE_SEGS line-segment pairs (no heap allocation).
function writeQBez(
  buf: Float32Array, o: number,
  p1x: number, p1y: number, p1z: number,
  cx: number,  cy: number,  cz: number,
  p2x: number, p2y: number, p2z: number,
): number {
  for (let k = 0; k < CURVE_SEGS; k++) {
    const t0 = k / CURVE_SEGS, t1 = (k + 1) / CURVE_SEGS;
    const a0 = (1 - t0) * (1 - t0), b0 = 2 * (1 - t0) * t0, c0 = t0 * t0;
    const a1 = (1 - t1) * (1 - t1), b1 = 2 * (1 - t1) * t1, c1 = t1 * t1;
    buf[o++] = a0*p1x + b0*cx + c0*p2x; buf[o++] = a0*p1y + b0*cy + c0*p2y; buf[o++] = a0*p1z + b0*cz + c0*p2z;
    buf[o++] = a1*p1x + b1*cx + c1*p2x; buf[o++] = a1*p1y + b1*cy + c1*p2y; buf[o++] = a1*p1z + b1*cz + c1*p2z;
  }
  return o;
}

function NeuralScene({ cfg }: { cfg: VariantCfg }) {
  const groupRef    = useRef<Group>(null);
  const lineGeoRef  = useRef<BufferGeometry>(null);
  const deepGeoRef  = useRef<BufferGeometry>(null);
  const nodeGeoRef  = useRef<BufferGeometry>(null);
  const nodeGlowRef = useRef<BufferGeometry>(null);
  const lineMat     = useRef<LineBasicMaterial>(null);
  const deepMat     = useRef<LineBasicMaterial>(null);

  const data = useMemo(() => {
    const N = cfg.nodeCount;
    const P = cfg.particleCount;

    const basePos     = new Float32Array(N * 3);
    const phases      = new Float32Array(N * 3);
    const freqs       = new Float32Array(N);
    const animPos     = new Float32Array(N * 3);
    const curvePbuf   = new Float32Array(MAX_P_FLOATS);
    const curveDuf    = new Float32Array(MAX_D_FLOATS);
    const particlePos = new Float32Array(P * 3);
    const sparkPos    = new Float32Array(SPARK_COUNT * 3);

    for (let i = 0; i < N; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = Math.cbrt(Math.random()) * cfg.spread;
      basePos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      basePos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.60;
      basePos[i * 3 + 2] = r * Math.cos(phi) * 0.76;
      phases[i * 3]      = Math.random() * Math.PI * 2;
      phases[i * 3 + 1]  = Math.random() * Math.PI * 2;
      phases[i * 3 + 2]  = Math.random() * Math.PI * 2;
      freqs[i]           = 0.20 + Math.random() * 0.30;
      animPos[i * 3]     = basePos[i * 3];
      animPos[i * 3 + 1] = basePos[i * 3 + 1];
      animPos[i * 3 + 2] = basePos[i * 3 + 2];
    }

    for (let i = 0; i < P; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = cfg.spread * (1.05 + Math.random() * 0.60);
      particlePos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      particlePos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.62;
      particlePos[i * 3 + 2] = r * Math.cos(phi) * 0.74;
    }

    for (let i = 0; i < SPARK_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi   = Math.acos(2 * Math.random() - 1);
      const r     = Math.random() * cfg.spread * 0.9;
      sparkPos[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      sparkPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.60;
      sparkPos[i * 3 + 2] = r * Math.cos(phi) * 0.76;
    }

    return { N, basePos, phases, freqs, animPos, curvePbuf, curveDuf, particlePos, sparkPos };
  }, [cfg.nodeCount, cfg.particleCount, cfg.spread]);

  useFrame((state, delta) => {
    // Bail out if renderer lost context — avoids all null-property crashes
    if (!state.gl.domElement) return;

    const t   = state.clock.elapsedTime;
    const amp = 0.058;
    const { N, basePos, phases, freqs, animPos, curvePbuf, curveDuf } = data;
    const thr2     = cfg.threshold2;
    const deepThr2 = thr2 * 2.4;

    for (let i = 0; i < N; i++) {
      const ix = i * 3;
      animPos[ix]     = basePos[ix]     + Math.sin(t * freqs[i] + phases[ix])     * amp;
      animPos[ix + 1] = basePos[ix + 1] + Math.sin(t * freqs[i] + phases[ix + 1]) * amp * 0.68;
      animPos[ix + 2] = basePos[ix + 2] + Math.sin(t * freqs[i] + phases[ix + 2]) * amp;
    }

    const nodePos  = nodeGeoRef.current?.attributes?.position  as BufferAttribute | undefined;
    const glowPos  = nodeGlowRef.current?.attributes?.position as BufferAttribute | undefined;
    if (nodePos)  nodePos.needsUpdate  = true;
    if (glowPos)  glowPos.needsUpdate  = true;

    let pF = 0;
    let dF = 0;
    const maxPF = MAX_P_FLOATS - VERTS_PER_CONN * 3;
    const maxDF = MAX_D_FLOATS - VERTS_PER_CONN * 3;

    outer: for (let i = 0; i < N; i++) {
      const px = animPos[i * 3], py = animPos[i * 3 + 1], pz = animPos[i * 3 + 2];
      for (let j = i + 1; j < N; j++) {
        if (pF >= maxPF && dF >= maxDF) break outer;
        const rx = animPos[j * 3], ry = animPos[j * 3 + 1], rz = animPos[j * 3 + 2];
        const dx = px - rx, dy = py - ry, dz = pz - rz;
        const d2 = dx * dx + dy * dy + dz * dz;

        if (d2 < thr2 && pF < maxPF) {
          const len  = Math.sqrt(d2);
          const mx   = (px + rx) * 0.5, my = (py + ry) * 0.5, mz = (pz + rz) * 0.5;
          const key  = ((i * 997 + j * 1009) >>> 0) & (OFFSET_TABLE_SIZE - 1);
          const curv = (0.18 + (key & 7) * 0.028) * len;
          const cpx  = mx + offTable[key * 3]     * curv;
          const cpy  = my + offTable[key * 3 + 1] * curv * 0.62;
          const cpz  = mz + offTable[key * 3 + 2] * curv;
          pF = writeQBez(curvePbuf, pF, px, py, pz, cpx, cpy, cpz, rx, ry, rz);
        } else if (d2 >= thr2 && d2 < deepThr2 && dF < maxDF) {
          const len  = Math.sqrt(d2);
          const mx   = (px + rx) * 0.5, my = (py + ry) * 0.5, mz = (pz + rz) * 0.5;
          const key  = ((i * 997 + j * 1009) >>> 0) & (OFFSET_TABLE_SIZE - 1);
          const curv = (0.12 + (key & 7) * 0.018) * len;
          const cpx  = mx + offTable[key * 3]     * curv;
          const cpy  = my + offTable[key * 3 + 1] * curv * 0.62;
          const cpz  = mz + offTable[key * 3 + 2] * curv;
          dF = writeQBez(curveDuf, dF, px, py, pz, cpx, cpy, cpz, rx, ry, rz);
        }
      }
    }

    if (lineGeoRef.current?.attributes?.position) {
      (lineGeoRef.current.attributes.position as BufferAttribute).needsUpdate = true;
      lineGeoRef.current.setDrawRange(0, pF / 3);
    }
    if (deepGeoRef.current?.attributes?.position) {
      (deepGeoRef.current.attributes.position as BufferAttribute).needsUpdate = true;
      deepGeoRef.current.setDrawRange(0, dF / 3);
    }

    if (lineMat.current)
      lineMat.current.opacity = cfg.lineOpacity + Math.sin(t * 1.15) * 0.06;
    if (deepMat.current)
      deepMat.current.opacity = cfg.lineOpacity * 0.22 + Math.sin(t * 0.78 + 1.2) * 0.03;

    if (groupRef.current) {
      groupRef.current.rotation.y += delta * cfg.speed;
      groupRef.current.rotation.x += (state.pointer.y * 0.18 - groupRef.current.rotation.x) * Math.min(delta * 2.0, 0.08);
      groupRef.current.rotation.z += (-state.pointer.x * 0.05 - groupRef.current.rotation.z) * Math.min(delta * 2.0, 0.08);
    }
  });

  const { animPos, curvePbuf, curveDuf, particlePos, sparkPos } = data;

  return (
    <group ref={groupRef}>
      {/* Primary organic curved connections */}
      <lineSegments>
        <bufferGeometry ref={lineGeoRef}>
          <bufferAttribute attach="attributes-position" args={[curvePbuf, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          ref={lineMat}
          color={cfg.lineColor}
          transparent
          opacity={cfg.lineOpacity}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>

      {/* Deep curved connections — dimmer, far-range */}
      <lineSegments>
        <bufferGeometry ref={deepGeoRef}>
          <bufferAttribute attach="attributes-position" args={[curveDuf, 3]} />
        </bufferGeometry>
        <lineBasicMaterial
          ref={deepMat}
          color={cfg.deepLineColor}
          transparent
          opacity={cfg.lineOpacity * 0.22}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </lineSegments>

      {/* Node glow halos */}
      <points>
        <bufferGeometry ref={nodeGlowRef}>
          <bufferAttribute attach="attributes-position" args={[animPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={cfg.glowColor}
          size={cfg.nodeSize * 6}
          sizeAttenuation
          transparent
          opacity={cfg.nodeOpacity * 0.09}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Node cores */}
      <points>
        <bufferGeometry ref={nodeGeoRef}>
          <bufferAttribute attach="attributes-position" args={[animPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={cfg.nodeColor}
          size={cfg.nodeSize}
          sizeAttenuation
          transparent
          opacity={cfg.nodeOpacity}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Ambient particles */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particlePos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={cfg.particleColor}
          size={0.010}
          sizeAttenuation
          transparent
          opacity={0.50}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Spark synapse bursts */}
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={cfg.sparkColor}
          size={0.006}
          sizeAttenuation
          transparent
          opacity={0.60}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
}

interface NeuralCanvasProps {
  variant?: NeuralVariant;
  className?: string;
}

export function NeuralCanvas({ variant = "auth", className }: NeuralCanvasProps) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const cfg = VARIANTS[variant];

  useEffect(() => {
    try {
      const c  = document.createElement("canvas");
      const gl = c.getContext("webgl") ?? c.getContext("webgl2");
      setSupported(gl !== null);
    } catch {
      setSupported(false);
    }
  }, []);

  const fallbackGradient = (
    <div
      className={className}
      style={{
        width: "100%",
        height: "100%",
        background: `radial-gradient(ellipse at 50% 50%, rgba(0,80,220,0.22) 0%, ${cfg.bgColor} 65%)`,
      }}
    />
  );

  if (supported === false) return fallbackGradient;

  if (supported === null) {
    return (
      <div
        className={className}
        style={{ width: "100%", height: "100%", background: cfg.bgColor }}
      />
    );
  }

  return (
    <Canvas
      className={className}
      camera={{ position: [0, 0, cfg.cameraZ], fov: 60 }}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance" }}
      dpr={[1, 1.5]}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          setSupported(false);
        });
      }}
    >
      <color attach="background" args={[cfg.bgColor]} />
      <NeuralScene cfg={cfg} />
    </Canvas>
  );
}
