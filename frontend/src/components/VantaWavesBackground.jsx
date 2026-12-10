import React, { useEffect, useRef, useState } from 'react';

const THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r121/three.min.js';
const VANTA_WAVES_URL = 'https://cdn.jsdelivr.net/npm/vanta@latest/dist/vanta.waves.min.js';

const scriptPromises = new Map();

function loadExternalScript(src) {
  if (scriptPromises.has(src)) {
    return scriptPromises.get(src);
  }

  const existing = document.querySelector(`script[src="${src}"]`);
  if (existing && existing.dataset.loaded === 'true') {
    return Promise.resolve();
  }

  const promise = new Promise((resolve, reject) => {
    const script = existing || document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => {
      scriptPromises.delete(src);
      reject(new Error(`Failed to load ${src}`));
    };
    if (!existing) {
      document.head.appendChild(script);
    }
  });

  scriptPromises.set(src, promise);
  return promise;
}

export function VantaWavesBackground({ children, className = '' }) {
  const containerRef = useRef(null);
  const vantaInstanceRef = useRef(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (prefersReducedMotion) {
      setFallbackActive(true);
      return undefined;
    }

    async function initVanta() {
      try {
        if (!window.THREE) {
          await loadExternalScript(THREE_URL);
        }
        if (!window.VANTA?.WAVES) {
          await loadExternalScript(VANTA_WAVES_URL);
        }

        if (cancelled || !containerRef.current || !window.VANTA?.WAVES || !window.THREE) {
          return;
        }

        vantaInstanceRef.current = window.VANTA.WAVES({
          el: containerRef.current,
          THREE: window.THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1,
          scaleMobile: 1,
          color: 0xc27803,
          shininess: 36,
          waveHeight: 16,
          waveSpeed: 0.72,
          zoom: 0.92,
        });
      } catch {
        if (!cancelled) {
          setFallbackActive(true);
        }
      }
    }

    initVanta();

    return () => {
      cancelled = true;
      if (vantaInstanceRef.current && typeof vantaInstanceRef.current.destroy === 'function') {
        try {
          vantaInstanceRef.current.destroy();
        } catch {
          // Ignore cleanup errors if WebGL context already lost
        }
        vantaInstanceRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-gradient-to-br from-[#FACC15] via-[#EAB308] to-[#A16207] ${className}`}
      data-vanta-fallback={fallbackActive ? 'true' : 'false'}
    >
      {/* Subtle warm golden readability veil above WebGL canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#FFF4B8]/45 via-[#FFF8D6]/25 to-[#FFF4B8]/70"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
