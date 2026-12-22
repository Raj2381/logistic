"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

function Ocean({ motionEnabled }: { motionEnabled: boolean }) {
  const mesh = useRef<THREE.Mesh>(null);

  const geometry = useMemo(() => {
    const value = new THREE.PlaneGeometry(110, 100, 70, 70);
    value.rotateX(-Math.PI / 2);
    return value;
  }, []);

  const original = useMemo(
    () =>
      new Float32Array(
        geometry.attributes.position.array as ArrayLike<number>,
      ),
    [geometry],
  );

  useFrame(({ clock }) => {
    if (!mesh.current || !motionEnabled) return;

    const time = clock.elapsedTime;
    const positions = geometry.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < positions.count; i++) {
      const x = original[i * 3];
      const z = original[i * 3 + 2];

      const wave =
        Math.sin(x * 0.16 + time * 0.65) * 0.10 +
        Math.cos(z * 0.19 + time * 0.5) * 0.07 +
        Math.sin((x + z) * 0.1 + time * 0.35) * 0.045;

      positions.setY(i, wave);
    }

    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      position={[0, -1.25, 0]}
      receiveShadow
    >
      <meshStandardMaterial
        color="#14506a"
        roughness={0.34}
        metalness={0.27}
        envMapIntensity={0.65}
      />
    </mesh>
  );
}

function Container({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.64, 0.82]} />
        <meshStandardMaterial color={color} roughness={0.78} />
      </mesh>

    </group>
  );
}

function CargoShip({ motionEnabled }: { motionEnabled: boolean }) {
  const vessel = useRef<THREE.Group>(null);

  const colors = [
    "#b64c42",
    "#234d69",
    "#b78a4c",
    "#367e83",
    "#a94d3c",
    "#344d63",
  ];

  useFrame(({ clock }) => {
    if (!vessel.current || !motionEnabled) return;

    const time = clock.elapsedTime;
    vessel.current.position.y = Math.sin(time * 0.75) * 0.075;
    vessel.current.rotation.z = Math.sin(time * 0.55) * 0.008;
    vessel.current.rotation.x = Math.sin(time * 0.42) * 0.012;
  });

  return (
    <group ref={vessel} position={[0, -0.05, 0]} rotation={[0, 0.035, 0]}>
      {/* Main steel hull */}
      <mesh position={[0, -0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[13.8, 1.25, 3.35]} />
        <meshStandardMaterial
          color="#263d50"
          roughness={0.42}
          metalness={0.48}
        />
      </mesh>

      {/* Bow */}
      <mesh position={[7.55, -0.31, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <coneGeometry args={[1.67, 3.6, 4]} />
        <meshStandardMaterial color="#263d50" roughness={0.42} />
      </mesh>

      {/* Red waterline */}
      <mesh position={[0, -0.77, 0]}>
        <boxGeometry args={[12.7, 0.22, 3.28]} />
        <meshStandardMaterial color="#a43c3e" roughness={0.65} />
      </mesh>

      {/* Container deck */}
      <mesh position={[0, 0.38, 0]}>
        <boxGeometry args={[12.4, 0.16, 3.25]} />
        <meshStandardMaterial color="#526575" metalness={0.35} />
      </mesh>

      {/* Container stacks */}
      {Array.from({ length: 7 }, (_, x) =>
        Array.from({ length: 3 }, (_, z) =>
          Array.from({ length: 2 }, (_, level) => (
            <Container
              key={`${x}-${z}-${level}`}
              position={[
                -4.5 + x * 1.35,
                0.82 + level * 0.68,
                -0.91 + z * 0.91,
              ]}
              color={colors[(x * 2 + z + level) % colors.length]}
            />
          )),
        ),
      )}

      {/* Ship bridge */}
      <group position={[-5.65, 1.2, 0]}>
        <mesh castShadow position={[0, 0.65, 0]}>
          <boxGeometry args={[1.5, 1.55, 2.15]} />
          <meshStandardMaterial color="#dce2df" roughness={0.48} />
        </mesh>

        <mesh position={[0.78, 0.72, 0]}>
          <boxGeometry args={[0.05, 0.78, 1.82]} />
          <meshStandardMaterial color="#253c4c" metalness={0.5} />
        </mesh>

        <mesh position={[0, 1.55, 0]}>
          <boxGeometry args={[1.1, 0.16, 1.25]} />
          <meshStandardMaterial color="#f0f0e8" />
        </mesh>

        <mesh position={[0, 1.75, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.65, 8]} />
          <meshStandardMaterial color="#e4e9e7" />
        </mesh>

        <mesh position={[0.02, 0.82, 1.09]}>
          <boxGeometry args={[1.12, 0.46, 0.025]} />
          <meshStandardMaterial
            color="#6b9ba8"
            metalness={0.55}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Deck railings */}
      {Array.from({ length: 14 }, (_, index) => (
        <mesh
          key={index}
          position={[-5.7 + index * 0.85, 0.65, 1.67]}
        >
          <boxGeometry args={[0.035, 0.32, 0.035]} />
          <meshStandardMaterial color="#c5d0d2" metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function CargoAircraft({ motionEnabled }: { motionEnabled: boolean }) {
  const aircraft = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!aircraft.current || !motionEnabled) return;

    const time = clock.elapsedTime;
    aircraft.current.position.x = 3.0 + Math.sin(time * 0.12) * 2.4;
    aircraft.current.position.y = 7.1 + Math.sin(time * 0.2) * 0.2;
    aircraft.current.position.z = -7.5 + Math.cos(time * 0.12) * 0.65;
    aircraft.current.rotation.y = -0.12 + Math.cos(time * 0.12) * 0.045;
    aircraft.current.rotation.z = Math.cos(time * 0.12) * 0.018;
  });

  return (
    <group ref={aircraft} scale={0.92}>
      {/* Fuselage */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.39, 0.47, 6.1, 20, 1]} />
        <meshStandardMaterial
          color="#dce3e7"
          metalness={0.48}
          roughness={0.3}
        />
      </mesh>

      {/* Nose */}
      <mesh position={[3.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.39, 0.8, 20]} />
        <meshStandardMaterial color="#dce3e7" metalness={0.45} />
      </mesh>

      {/* Main wings */}
      <mesh position={[-0.1, -0.04, 0]} castShadow>
        <boxGeometry args={[1.5, 0.13, 8.4]} />
        <meshStandardMaterial color="#c4cfd6" metalness={0.4} roughness={0.35} />
      </mesh>

      {/* Wing details */}
      {[-2.7, 2.7].map((z) => (
        <group key={z} position={[-0.35, -0.28, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.29, 0.34, 1.05, 18]} />
            <meshStandardMaterial color="#344d60" metalness={0.5} />
          </mesh>
          <mesh position={[0, -0.54, 0]}>
            <cylinderGeometry args={[0.21, 0.21, 0.025, 16]} />
            <meshStandardMaterial color="#aebbc5" metalness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Tail plane */}
      <mesh position={[-2.55, 0.12, 0]}>
        <boxGeometry args={[0.85, 0.11, 2.7]} />
        <meshStandardMaterial color="#c6d1d8" metalness={0.35} />
      </mesh>

      {/* Vertical tail */}
      <mesh position={[-2.65, 0.62, 0]}>
        <boxGeometry args={[0.95, 1.1, 0.13]} />
        <meshStandardMaterial color="#a43b48" roughness={0.4} />
      </mesh>

      {/* Cockpit glazing */}
      <mesh position={[2.65, 0.17, 0]}>
        <boxGeometry args={[0.36, 0.22, 0.59]} />
        <meshStandardMaterial color="#24465b" metalness={0.6} roughness={0.15} />
      </mesh>

      {/* Tail cargo markings */}
      <mesh position={[-2.18, 0.18, 0.08]}>
        <boxGeometry args={[0.32, 0.06, 0.12]} />
        <meshStandardMaterial color="#b23d4b" />
      </mesh>
    </group>
  );
}

function Clouds() {
  const cloudPositions: [number, number, number][] = [
    [-14, 8, -18],
    [12, 10, -24],
    [-5, 12, -30],
    [20, 8, -12],
    [-21, 7, -10],
  ];

  return (
    <>
      {cloudPositions.map((position, index) => (
        <group key={index} position={position} scale={0.8 + (index % 3) * 0.25}>
          {[-1, 0, 1].map((offset) => (
            <mesh
              key={offset}
              position={[offset * 0.9, Math.abs(offset) * 0.25, 0]}
            >
              <sphereGeometry args={[0.95, 12, 10]} />
              <meshStandardMaterial
                color="#dce8ed"
                transparent
                opacity={0.45}
                roughness={1}
              />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

function ShipWake() {
  return (
    <group position={[-2, -1.15, 0]}>
      {[0, 1, 2].map((index) => (
        <mesh
          key={index}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-index * 1.4, 0.01 + index * 0.003, 0]}
        >
          <torusGeometry args={[2.5 + index * 0.9, 0.035, 5, 60, Math.PI]} />
          <meshBasicMaterial
            color="#b6e7e8"
            transparent
            opacity={0.28 - index * 0.055}
          />
        </mesh>
      ))}
    </group>
  );
}

function SceneContent({ motionEnabled }: { motionEnabled: boolean }) {
  return (
    <>
      <color attach="background" args={["#9bb9c7"]} />
      <fog attach="fog" args={["#9bb9c7", 28, 72]} />

      <PerspectiveCamera makeDefault position={[0, 8.8, 28]} rotation={[0.22, 0, 0]} fov={42} />

      <ambientLight intensity={0.8} color="#d9e8f1" />
      <hemisphereLight args={["#d7edf7", "#244253", 1.2]} />

      <directionalLight
        position={[-10, 18, 9]}
        intensity={2.2}
        color="#fff1dc"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      <directionalLight
        position={[10, 8, -12]}
        intensity={0.7}
        color="#a4d9f2"
      />


      <Clouds />
      <Ocean motionEnabled={motionEnabled} />
      <ShipWake />
      <CargoShip motionEnabled={motionEnabled} />
      <CargoAircraft motionEnabled={motionEnabled} />

      <mesh position={[0, -1.4, -45]}>
        <planeGeometry args={[200, 100]} />
        <meshBasicMaterial color="#829eaa" />
      </mesh>
    </>
  );
}

export default function LoginScene() {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileQuery = window.matchMedia("(max-width: 760px)");

    const updatePreferences = () => {
      setReducedMotion(motionQuery.matches);
      setIsMobile(mobileQuery.matches);
    };

    updatePreferences();
    motionQuery.addEventListener("change", updatePreferences);
    mobileQuery.addEventListener("change", updatePreferences);

    return () => {
      motionQuery.removeEventListener("change", updatePreferences);
      mobileQuery.removeEventListener("change", updatePreferences);
    };
  }, []);

  return (
    <Canvas
      shadows={!isMobile}
      dpr={isMobile ? 1 : [1, 1.25]}
      camera={{ position: [0, 12, 25], fov: 43 }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      }}
      fallback={
        <div className="login-scene-fallback">
          RTC LOGISTICS · GLOBAL OPERATIONS
        </div>
      }
    >
      <SceneContent motionEnabled={!reducedMotion} />
    </Canvas>
  );
}
