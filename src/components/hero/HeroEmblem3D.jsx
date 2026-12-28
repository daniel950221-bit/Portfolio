import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

const CYAN = "#22D3EE";
const DEEP_CYAN = "#0891B2";
const GOLD = "#D4AF37";

function extractKanjiTexture() {
  const source = document.createElement("canvas");
  const context = source.getContext("2d", { willReadFrequently: true });
  source.width = 512;
  source.height = 512;

  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      context.drawImage(image, 0, 0, 512, 512);
      const imageData = context.getImageData(0, 0, 512, 512);
      const pixels = imageData.data;

      for (let index = 0; index < pixels.length; index += 4) {
        const red = pixels[index];
        const green = pixels[index + 1];
        const blue = pixels[index + 2];
        const isWhite = red > 238 && green > 238 && blue > 238;
        const isWarmWhite = red > 225 && green > 225 && blue > 225 && Math.abs(red - green) < 18;

        if (isWhite || isWarmWhite) {
          pixels[index + 3] = 0;
        } else {
          const cyanBoost = Math.max(0, 34 - red);
          pixels[index] = Math.min(255, red + cyanBoost * 0.15);
          pixels[index + 1] = Math.min(255, green + 8);
          pixels[index + 2] = 255;
        }
      }

      context.putImageData(imageData, 0, 0);
      const texture = new THREE.CanvasTexture(source);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      resolve(texture);
    };
    image.src = "/img/me.png";
  });
}

function CircuitLines({ dark }) {
  const color = dark ? "#22D3EE" : "#0891B2";
  return (
    <group>
      {[1.74, 1.82].map((radius, index) => (
        <mesh key={radius} position={[0, 0, 0.15 + index * 0.018]} rotation={[0, 0, index * 0.22]}>
          <torusGeometry args={[radius, index === 0 ? 0.012 : 0.008, 8, 128, Math.PI * 1.35]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={dark ? 2.2 : 1.15}
            transparent
            opacity={0.75}
          />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5].map((index) => {
        const angle = (index / 6) * Math.PI * 2;
        return (
          <mesh
            key={index}
            position={[Math.cos(angle) * 1.66, Math.sin(angle) * 1.66, 0.17]}
            rotation={[0, 0, angle]}
          >
            <boxGeometry args={[0.18, 0.018, 0.018]} />
            <meshStandardMaterial
              color={GOLD}
              emissive={GOLD}
              emissiveIntensity={dark ? 0.65 : 0.25}
              metalness={0.8}
              roughness={0.2}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function SuspendedParticles({ dark, hovered, pulse }) {
  const pointsRef = useRef();
  const particles = useMemo(() => {
    const count = 34;
    const positions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    for (let index = 0; index < count; index += 1) {
      const angle = (index / count) * Math.PI * 2;
      const radius = 1.15 + ((index * 37) % 72) / 100;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = Math.sin(angle) * radius;
      positions[index * 3 + 2] = 0.05 + ((index * 19) % 24) / 100;
      phases[index] = (index * 0.73) % (Math.PI * 2);
    }
    return { positions, phases };
  }, []);

  useFrame((state) => {
    if (!pointsRef.current) return;
    const positions = pointsRef.current.geometry.attributes.position;
    for (let index = 0; index < particles.phases.length; index += 1) {
      positions.array[index * 3 + 2] =
        particles.positions[index * 3 + 2] +
        Math.sin(state.clock.elapsedTime * 0.55 + particles.phases[index]) * 0.08;
    }
    positions.needsUpdate = true;
    pointsRef.current.material.opacity =
      0.42 + (hovered ? 0.22 : 0) + (pulse.current > 0 ? 0.18 : 0);
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={particles.positions.length / 3}
          array={particles.positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        color={dark ? CYAN : DEEP_CYAN}
        size={dark ? 0.026 : 0.022}
        transparent
        opacity={0.5}
        sizeAttenuation
      />
    </points>
  );
}

function EmblemScene({ dark, active, pointer, hovered, pulse, reducedMotion, onClick }) {
  const groupRef = useRef();
  const ringRef = useRef();
  const glassRef = useRef();
  const kanjiRef = useRef();
  const highlightRef = useRef();
  const [kanjiTexture, setKanjiTexture] = useState(null);
  const scrollRotation = useRef(0);

  useEffect(() => {
    let disposed = false;
    extractKanjiTexture().then((texture) => {
      if (!disposed) setKanjiTexture(texture);
    });
    return () => {
      disposed = true;
    };
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const hero = document.getElementById("home");
      if (!hero) return;
      const rect = hero.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height * 0.9)));
      scrollRotation.current = progress;
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useFrame((state, delta) => {
    if (!active || !groupRef.current) return;
    const time = state.clock.elapsedTime;
    const pointerX = pointer.current.x;
    const pointerY = pointer.current.y;

    if (pulse.current > 0) pulse.current = Math.max(0, pulse.current - delta);
    const pulseProgress = 1 - pulse.current / 1.5;
    const pulseWave = pulse.current > 0 ? Math.sin(pulseProgress * Math.PI) : 0;

    const motionScale = reducedMotion ? 0 : 1;
    const targetRotationY = pointerX * 0.12 * motionScale + scrollRotation.current * 0.26;
    const targetRotationX = -pointerY * 0.08 * motionScale - scrollRotation.current * 0.06;
    const targetScale = (hovered.current ? 1.04 : 1) - scrollRotation.current * 0.08;
    const entranceProgress = reducedMotion ? 1 : THREE.MathUtils.clamp(time / 1.7, 0, 1);
    const entranceEase = 1 - Math.pow(1 - entranceProgress, 3);
    const entranceScale = 0.72 + entranceEase * 0.28;

    groupRef.current.rotation.y = THREE.MathUtils.damp(
      groupRef.current.rotation.y,
      targetRotationY + (reducedMotion ? 0 : Math.sin(time * 0.35) * 0.025),
      5,
      delta,
    );
    groupRef.current.rotation.x = THREE.MathUtils.damp(
      groupRef.current.rotation.x,
      targetRotationX + (reducedMotion ? 0 : Math.sin(time * 0.28) * 0.012),
      5,
      delta,
    );
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      reducedMotion ? 0 : Math.sin(time * 1.25) * 0.08,
      4,
      delta,
    );
    const scale = THREE.MathUtils.damp(
      groupRef.current.scale.x,
      targetScale * entranceScale,
      5,
      delta,
    );
    groupRef.current.scale.setScalar(scale);

    if (ringRef.current) {
      ringRef.current.rotation.z =
        time * (reducedMotion ? 0 : 0.018) + pulseWave * 0.18;
    }
    if (glassRef.current) {
      glassRef.current.position.z =
        0.02 + (pulseWave > 0 ? pulseWave * 0.1 : 0) + Math.abs(pointerX) * 0.018;
    }
    if (kanjiRef.current) {
      kanjiRef.current.position.z =
        0.32 + pulseWave * 0.28 + Math.abs(pointerY) * 0.015;
      kanjiRef.current.material.emissiveIntensity = THREE.MathUtils.damp(
        kanjiRef.current.material.emissiveIntensity,
        dark ? (hovered.current ? 2.4 : 1.75) : hovered.current ? 1.05 : 0.72,
        5,
        delta,
      );
    }
    if (highlightRef.current) {
      highlightRef.current.position.x =
        -2.5 + ((time * 0.16 + 1) % 1) * 5 + pointerX * 0.18;
      highlightRef.current.material.opacity =
        (hovered.current ? 0.16 : 0.07) + pulseWave * 0.12;
    }
  });

  const ringMetal = dark ? "#64748B" : "#CBD5E1";
  const glassColor = dark ? "#08131A" : "#F8FAFC";
  const entranceOpacity = 1;

  return (
    <group ref={groupRef} onPointerOver={() => hovered.current = true} onPointerOut={() => hovered.current = false} onClick={onClick}>
      <mesh ref={ringRef} rotation={[0, 0, 0]} position={[0, 0, -0.05]}>
        <torusGeometry args={[2.12, 0.16, 24, 160]} />
        <meshStandardMaterial
          color={ringMetal}
          metalness={0.96}
          roughness={dark ? 0.24 : 0.18}
          envMapIntensity={dark ? 0.75 : 1.15}
        />
      </mesh>
      <mesh position={[0, 0, -0.03]}>
        <torusGeometry args={[2.29, 0.035, 12, 160]} />
        <meshStandardMaterial
          color={GOLD}
          metalness={0.92}
          roughness={0.16}
          emissive={GOLD}
          emissiveIntensity={dark ? 0.16 : 0.08}
        />
      </mesh>
      <mesh ref={glassRef} position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[2.02, 2.02, 0.14, 128, 1, false]} />
        <meshPhysicalMaterial
          color={glassColor}
          transparent
          opacity={dark ? 0.34 : 0.22}
          transmission={dark ? 0.48 : 0.72}
          thickness={0.18}
          ior={1.45}
          roughness={0.1}
          metalness={0}
          clearcoat={1}
          clearcoatRoughness={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.94, 1.94, 0.08, 128]} />
        <meshPhysicalMaterial
          color={dark ? "#080D12" : "#EEF4F7"}
          transparent
          opacity={dark ? 0.82 : 0.58}
          roughness={0.32}
          metalness={0.08}
          clearcoat={0.6}
        />
      </mesh>
      {kanjiTexture && (
        <mesh ref={kanjiRef} position={[0, 0, 0.32]}>
          <planeGeometry args={[3.72, 3.72]} />
          <meshStandardMaterial
            map={kanjiTexture}
            transparent
            opacity={entranceOpacity}
            alphaTest={0.08}
            color={dark ? "#B7F5FF" : "#0891B2"}
            emissive={dark ? "#22D3EE" : "#0891B2"}
            emissiveMap={kanjiTexture}
            emissiveIntensity={dark ? 1.75 : 0.72}
            roughness={0.22}
            metalness={0.12}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
      <CircuitLines dark={dark} />
      <SuspendedParticles dark={dark} hovered={hovered} pulse={pulse} />
      <mesh ref={highlightRef} position={[-2.5, 0.25, 0.38]} rotation={[0, 0, -0.55]}>
        <planeGeometry args={[0.16, 3.9]} />
        <meshBasicMaterial color="#F8FAFC" transparent opacity={0.08} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Scene({ dark, active, pointer, hovered, pulse, reducedMotion, onClick }) {
  return (
    <>
      <ambientLight intensity={dark ? 0.52 : 0.82} />
      <directionalLight position={[-4, 5, 6]} intensity={dark ? 2.1 : 2.8} color="#F8FAFC" />
      <pointLight position={[-3, -2, 4]} intensity={dark ? 7 : 3.5} color="#22D3EE" distance={8} />
      <pointLight position={[3, 2, -2]} intensity={dark ? 4 : 2} color="#22C55E" distance={7} />
      <EmblemScene
        dark={dark}
        active={active}
        pointer={pointer}
        hovered={hovered}
        pulse={pulse}
        reducedMotion={reducedMotion}
        onClick={onClick}
      />
      <ContactShadows
        position={[0, -2.55, -0.2]}
        opacity={dark ? 0.42 : 0.28}
        scale={6}
        blur={2.4}
        far={3}
        color={dark ? "#22D3EE" : "#64748B"}
      />
    </>
  );
}

export function HeroEmblem3D({ onActivate }) {
  const containerRef = useRef();
  const pointer = useRef({ x: 0, y: 0 });
  const hovered = useRef(false);
  const pulse = useRef(0);
  const [active, setActive] = useState(true);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    setWebglAvailable(Boolean(context));

    const observer = new MutationObserver(() => {
      setDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleMotion = () => setReducedMotion(motionQuery.matches);
    motionQuery.addEventListener?.("change", handleMotion);

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener?.("change", handleMotion);
    };
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setActive(entry.isIntersecting),
      { threshold: 0.08 },
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleVisibility = () => setActive(!document.hidden);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const handlePointerMove = (event) => {
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = containerRef.current.getBoundingClientRect();
    pointer.current.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    pointer.current.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const handlePointerLeave = () => {
    pointer.current.x = 0;
    pointer.current.y = 0;
    hovered.current = false;
  };

  const handleActivate = (event) => {
    event?.stopPropagation();
    if (pulse.current > 0) return;
    pulse.current = 1.5;
    onActivate?.();
  };

  return (
    <div
      ref={containerRef}
      className="hero-emblem-3d"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerOver={() => (hovered.current = true)}
      onPointerOut={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) hovered.current = false;
      }}
      onClick={handleActivate}
      role="button"
      tabIndex={0}
      aria-label="Interactive Japanese Shinobi emblem"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") handleActivate(event);
      }}
    >
      <img
        className="hero-emblem-fallback"
        src="/img/me.png"
        alt="Japanese Shinobi calligraphy emblem"
      />
      {webglAvailable && (
        <Canvas
          camera={{ position: [0, 0, 7], fov: 38 }}
          dpr={[1, 1.65]}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
          frameloop={active ? "always" : "never"}
          onCreated={({ gl }) => {
            gl.setClearColor("#000000", 0);
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.toneMapping = THREE.ACESFilmicToneMapping;
            gl.toneMappingExposure = dark ? 1.05 : 1;
          }}
        >
          <Scene
            dark={dark}
            active={active}
            pointer={pointer}
            hovered={hovered}
            pulse={pulse}
            reducedMotion={reducedMotion}
            onClick={handleActivate}
          />
        </Canvas>
      )}
    </div>
  );
}
