"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

const MAX_RIPPLES = 16;
const MIN_MOVE_DIST_SQ = 16 * 16; // 16px drag threshold
const MIN_MOVE_MS = 40; // 40ms move throttle

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision highp float;

  varying vec2 v_uv;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec4 u_ripples[${MAX_RIPPLES}];

  /**
   * Evaluate 6 wide, silky, domain-warped Gerstner-like rolling swells
   * with exact analytical partial derivatives so wave crests, troughs,
   * and shadows blend seamlessly like clear coastal water (zero stiff
   * corners or clumpy high-frequency blotches). Plus the 16-slot circular
   * ripple buffer in exact bottom-up aspect-corrected UV coordinates.
   */
  vec3 evalWaterField(vec2 uv, float aspect, float t) {
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * 2.0;

    float h = 0.0;
    vec2 grad = vec2(0.0);

    // Gentle low-frequency domain warp for fluid, non-rigid organic flow
    float wx = sin(p.y * 0.68 + t * 0.22) * 0.28 + cos(p.x * 0.52 - t * 0.18) * 0.18;
    float wy = cos(p.x * 0.64 - t * 0.20) * 0.26 + sin(p.y * 0.48 + t * 0.16) * 0.16;
    vec2 wp = p + vec2(wx, wy);

    // 6 wide, smooth directional swell octaves (no harsh high-freq chop)
    const vec2 d0 = vec2(0.24, 0.971);
    const vec2 d1 = vec2(-0.52, 0.854);
    const vec2 d2 = vec2(0.76, 0.650);
    const vec2 d3 = vec2(-0.82, 0.572);
    const vec2 d4 = vec2(0.38, -0.925);
    const vec2 d5 = vec2(-0.90, -0.436);

    float a0 = dot(wp, d0) * 1.85 + t * 0.62;
    float a1 = dot(wp, d1) * 2.65 + t * 0.78;
    float a2 = dot(wp, d2) * 3.85 + t * 0.96;
    float a3 = dot(wp, d3) * 5.20 - t * 1.08;
    float a4 = dot(wp, d4) * 7.10 + t * 1.32;
    float a5 = dot(wp, d5) * 9.60 - t * 1.54;

    float s0 = sin(a0); float c0 = cos(a0);
    float s1 = sin(a1); float c1 = cos(a1);
    float s2 = sin(a2); float c2 = cos(a2);

    // Broad, silky primary rolling swells with subtle Gerstner rounding
    float k0 = 0.068;
    h += (s0 + 0.12 * sin(2.0 * a0)) * k0;
    grad += d0 * (1.85 * k0 * (c0 + 0.24 * cos(2.0 * a0)));

    float k1 = 0.044;
    h += (s1 + 0.10 * sin(2.0 * a1)) * k1;
    grad += d1 * (2.65 * k1 * (c1 + 0.20 * cos(2.0 * a1)));

    float k2 = 0.026;
    h += (s2 + 0.08 * sin(2.0 * a2)) * k2;
    grad += d2 * (3.85 * k2 * (c2 + 0.16 * cos(2.0 * a2)));

    // Smooth secondary undulations
    float k3 = 0.015;
    h += sin(a3) * k3;
    grad += d3 * (5.20 * k3 * cos(a3));

    float k4 = 0.0085;
    h += sin(a4) * k4;
    grad += d4 * (7.10 * k4 * cos(a4));

    // Delicate glassy micro-swell sheen
    float k5 = 0.0042;
    h += sin(a5) * k5;
    grad += d5 * (9.60 * k5 * cos(a5));

    // 16-slot interactive circular ripple buffer with exact aspect-corrected distance
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 rp = u_ripples[i];
      float age = t - rp.z;
      if (age > 0.0 && age < 3.4 && rp.w > 0.001) {
        vec2 rPos = vec2((rp.x - 0.5) * aspect, rp.y - 0.5) * 2.0;
        vec2 delta = p - rPos;
        float dist = sqrt(dot(delta, delta) + 0.0005);
        vec2 dir = delta / dist;

        float speed = 0.64;
        float freq = 26.0;
        float sigma = 14.0;
        float x = dist - age * speed;

        // Silky attack/decay envelope: zero popping, clipping, or stuttering
        float env = smoothstep(0.0, 0.07, age) * exp(-age * 1.25) * smoothstep(3.4, 0.0, age);
        float radialFade = 1.0 / (1.0 + dist * 0.44);
        float amp = 0.068 * rp.w * env * radialFade;

        float packet = exp(-x * x * sigma);
        float sx = sin(x * freq);
        float cx = cos(x * freq);
        float dWave = packet * (freq * cx - 2.0 * sigma * x * sx);

        h += amp * packet * sx;
        grad += dir * (amp * dWave);
      }
    }

    return vec3(h, grad);
  }

  // Soft, organic caustic interference beneath sunlit swells
  float causticNet(vec2 p, float t) {
    float w1 = sin(p.x * 1.9 + cos(p.y * 1.7 + t * 0.62));
    float w2 = cos(p.y * 2.1 - sin(p.x * 1.8 - t * 0.54));
    float w3 = sin((p.x - p.y) * 1.5 + t * 0.46);
    float v = (w1 + w2 + w3) * 0.3333 + 0.5;
    return pow(max(v, 0.0), 3.0);
  }

  // Wide, silky golden-hour coastal sky for soft Fresnel reflections
  vec3 sampleCalmSky(vec3 dir, vec3 sunDir) {
    float elev = clamp(dir.y * 0.55 + 0.45, 0.0, 1.0);

    vec3 horizonWarm = vec3(0.76, 0.78, 0.76);
    vec3 midSilver   = vec3(0.48, 0.64, 0.76);
    vec3 zenithBlue  = vec3(0.26, 0.44, 0.58);

    vec3 sky = mix(horizonWarm, midSilver, smoothstep(0.0, 0.52, elev));
    sky = mix(sky, zenithBlue, smoothstep(0.40, 1.0, elev));

    float sunDot = max(dot(dir, sunDir), 0.0);
    sky += vec3(0.96, 0.86, 0.68) * pow(sunDot, 10.0) * 0.14;
    sky += vec3(1.0, 0.94, 0.84) * pow(sunDot, 90.0) * 0.14;
    return sky;
  }

  void main() {
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((v_uv.x - 0.5) * aspect, v_uv.y - 0.5) * 2.0;

    vec3 field = evalWaterField(v_uv, aspect, u_time);
    float h = field.x;
    // Softened normal tilt for silky, glass-like shading without rigid edges
    vec3 normal = normalize(vec3(-field.y * 0.72, -field.z * 0.72, 1.0));

    // Elevated perspective view vector
    vec3 viewDir = normalize(vec3(-p.x * 0.14, -p.y * 0.14 - 0.06, 1.0));

    // Calm side-angled golden-hour sun (upper-right)
    vec3 sunDir = normalize(vec3(0.60, 0.64, 0.68));

    // Soft luminous chromatic caustics
    vec2 causticUV = p * 1.12 + normal.xy * 0.28;
    float disp = 0.016 + length(normal.xy) * 0.042;
    float cR = causticNet(causticUV + vec2(disp, 0.0), u_time);
    float cG = causticNet(causticUV, u_time);
    float cB = causticNet(causticUV - vec2(disp, 0.0), u_time);
    vec3 caustics = vec3(cR, cG, cB) * vec3(0.36, 0.64, 0.78) * 0.16;

    // Luminous, balanced sapphire-teal-slate coastal water palette
    vec3 deepBase = vec3(0.065, 0.185, 0.290);
    vec3 midWater = vec3(0.115, 0.305, 0.430);
    vec3 crestSSS = vec3(0.200, 0.520, 0.600);

    float waveShade = smoothstep(-0.11, 0.12, h);
    vec3 waterBody = mix(deepBase, midWater, waveShade);

    // Ultra-smooth wrap lighting so shadows blend effortlessly without dark blotches
    float wrapLight = clamp((dot(normal, sunDir) + 0.65) / 1.65, 0.0, 1.0);
    waterBody *= mix(0.88, 1.08, smoothstep(0.0, 1.0, wrapLight));

    // Gentle translucent turquoise subsurface scattering on wave faces & crests
    float sssBack = pow(clamp(dot(viewDir, -sunDir + normal * 0.48), 0.0, 1.0), 1.9);
    float sssCrest = smoothstep(-0.04, 0.12, h) * (0.28 + sssBack * 0.48);
    waterBody += crestSSS * sssCrest * 0.34;

    vec3 underwater = waterBody + caustics * (0.40 + waveShade * 0.60);

    // Very soft, wide-falloff Schlick Fresnel sky reflection
    float cosTheta = clamp(dot(normal, viewDir), 0.0, 1.0);
    float fresnel = 0.02 + 0.98 * pow(1.0 - cosTheta, 3.6);
    fresnel = clamp(fresnel * 0.72 + 0.08, 0.0, 0.64);

    vec3 reflDir = reflect(-viewDir, normal);
    vec3 skyRefl = sampleCalmSky(reflDir, sunDir);

    vec3 color = mix(underwater, skyRefl, fresnel);

    // Subtle golden-hour sunlight glints (low glare so text stays crystal clear)
    vec3 halfVec = normalize(sunDir + viewDir);
    float ndoth = max(dot(normal, halfVec), 0.0);

    float broadGlint = pow(ndoth, 14.0) * 0.06;
    float crispGlint = pow(ndoth, 68.0) * 0.18;
    float sparkGlint = pow(ndoth, 180.0) * 0.24;

    vec3 sunGold = vec3(0.96, 0.84, 0.64);
    vec3 sunSoft = vec3(0.98, 0.95, 0.90);
    color += sunGold * broadGlint + mix(sunGold, sunSoft, 0.5) * crispGlint + sunSoft * sparkGlint;

    // Delicate glassy sheen along expanding ripple rings
    float ridgeLight = smoothstep(0.05, 0.28, length(normal.xy));
    color += vec3(0.78, 0.90, 0.97) * ridgeLight * 0.08;

    // Smooth ACES-like filmic tone mapping
    color = (color * (2.51 * color + 0.03)) / (color * (2.43 * color + 0.59) + 0.14);
    color = clamp(color, 0.0, 1.0);

    // Very soft outer framing vignette
    float radial = length((v_uv - 0.5) * vec2(1.0, 1.08));
    color *= 1.0 - smoothstep(0.60, 1.48, radial) * 0.12;

    gl_FragColor = vec4(color, 1.0);
  }
`;

export interface SunlitWaterProps {
  /** Editorial display headline. */
  title?: string;
  /** First matching word or phrase inside `title` to render in italic serif. */
  italicWord?: string;
  /** Uppercase interaction hint shown below the headline until first click/drag. */
  subtitle?: string;
  /** Additional classes applied to the root container. */
  className?: string;
}

export function SunlitWater({
  title = "Stillness is not the absence of motion.",
  italicWord = "absence",
  subtitle = "Click or drag anywhere across the surface",
  className = "",
}: SunlitWaterProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rippleDataRef = useRef<Float32Array>(new Float32Array(MAX_RIPPLES * 4));
  const quadVerticesRef = useRef<Float32Array>(
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])
  );

  const [mounted, setMounted] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const headlineParts = useMemo(() => {
    const trimmed = italicWord.trim();
    if (!trimmed) {
      return { before: title, match: "", after: "" };
    }
    const index = title.toLowerCase().indexOf(trimmed.toLowerCase());
    if (index === -1) {
      return { before: title, match: "", after: "" };
    }
    return {
      before: title.slice(0, index),
      match: title.slice(index, index + trimmed.length),
      after: title.slice(index + trimmed.length),
    };
  }, [title, italicWord]);

  useEffect(() => {
    let innerRaf = 0;
    const outerRaf = window.requestAnimationFrame(() => {
      innerRaf = window.requestAnimationFrame(() => {
        setMounted(true);
      });
    });

    return () => {
      window.cancelAnimationFrame(outerRaf);
      window.cancelAnimationFrame(innerRaf);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      (canvas.getContext("webgl2", {
        antialias: true,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      }) as WebGL2RenderingContext | WebGLRenderingContext | null) ||
      (canvas.getContext("webgl", {
        antialias: true,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: "high-performance",
      }) as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);

    if (!gl) {
      setWebglUnsupported(true);
      return;
    }

    setWebglUnsupported(false);

    const rippleData = rippleDataRef.current;
    const quadVertices = quadVerticesRef.current;
    rippleData.fill(0);

    // Simulation & input state
    let rippleCursor = 0;
    let simTime = 0;
    let lastFrameTime = 0;
    let isDragging = false;
    let lastSpawnX = -9999;
    let lastSpawnY = -9999;
    let lastSpawnMs = 0;
    let lastDownMs = 0;
    let localHintDismissed = false;
    let rafId = 0;
    let isDisposed = false;

    const dismissHint = () => {
      if (!localHintDismissed) {
        localHintDismissed = true;
        setHintDismissed(true);
      }
    };

    const spawnRippleAtClient = (
      clientX: number,
      clientY: number,
      strength: number
    ) => {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left) / Math.max(rect.width, 1);
      const y = 1.0 - (clientY - rect.top) / Math.max(rect.height, 1);

      const idx = rippleCursor << 2;
      rippleData[idx] = x;
      rippleData[idx + 1] = y;
      rippleData[idx + 2] = simTime;
      rippleData[idx + 3] = strength;
      rippleCursor = (rippleCursor + 1) & (MAX_RIPPLES - 1);
    };

    const spawnRippleUV = (u: number, v: number, strength: number) => {
      const idx = rippleCursor << 2;
      rippleData[idx] = u;
      rippleData[idx + 1] = v;
      rippleData[idx + 2] = simTime;
      rippleData[idx + 3] = strength;
      rippleCursor = (rippleCursor + 1) & (MAX_RIPPLES - 1);
    };

    const handleDown = (clientX: number, clientY: number) => {
      const now = performance.now();
      if (now - lastDownMs < 12) return;
      lastDownMs = now;

      isDragging = true;
      lastSpawnX = clientX;
      lastSpawnY = clientY;
      lastSpawnMs = now;

      dismissHint();
      spawnRippleAtClient(clientX, clientY, 1.35);
    };

    const handleMove = (clientX: number, clientY: number) => {
      const now = performance.now();
      const dx = clientX - lastSpawnX;
      const dy = clientY - lastSpawnY;
      if (
        dx * dx + dy * dy >= MIN_MOVE_DIST_SQ ||
        now - lastSpawnMs >= MIN_MOVE_MS
      ) {
        lastSpawnX = clientX;
        lastSpawnY = clientY;
        lastSpawnMs = now;
        if (isDragging) dismissHint();
        spawnRippleAtClient(clientX, clientY, isDragging ? 0.92 : 0.45);
      }
    };

    const handleUp = () => {
      isDragging = false;
    };

    const onPointerDown = (e: PointerEvent) => handleDown(e.clientX, e.clientY);
    const onPointerMove = (e: PointerEvent) => handleMove(e.clientX, e.clientY);
    const onMouseDown = (e: MouseEvent) => handleDown(e.clientX, e.clientY);
    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        handleDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const supportsPointer = "PointerEvent" in window;
    if (supportsPointer) {
      window.addEventListener("pointerdown", onPointerDown, { passive: true });
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("pointerup", handleUp, { passive: true });
      window.addEventListener("pointercancel", handleUp, { passive: true });
    } else {
      window.addEventListener("mousedown", onMouseDown, { passive: true });
      window.addEventListener("mousemove", onMouseMove, { passive: true });
      window.addEventListener("mouseup", handleUp, { passive: true });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
      window.addEventListener("touchmove", onTouchMove, { passive: true });
      window.addEventListener("touchend", handleUp, { passive: true });
    }

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(
      gl.FRAGMENT_SHADER,
      FRAGMENT_SHADER_SOURCE
    );

    const program = gl.createProgram();
    if (!vertexShader || !fragmentShader || !program) {
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      if (program) gl.deleteProgram(program);
      if (supportsPointer) {
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
      } else {
        window.removeEventListener("mousedown", onMouseDown);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", handleUp);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", handleUp);
      }
      setWebglUnsupported(true);
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.detachShader(program, vertexShader);
      gl.detachShader(program, fragmentShader);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
      if (supportsPointer) {
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
      } else {
        window.removeEventListener("mousedown", onMouseDown);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", handleUp);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", handleUp);
      }
      setWebglUnsupported(true);
      return;
    }

    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Cache uniform locations outside animation loop
    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uRipples = gl.getUniformLocation(program, "u_ripples");

    const resize = () => {
      if (isDisposed) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const targetW = Math.max(1, Math.floor(rect.width * dpr));
      const targetH = Math.max(1, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
        gl.viewport(0, 0, targetW, targetH);
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(canvas);
    }

    resize();
    // Subtle automatic ambient ripple on load at center
    spawnRippleUV(0.5, 0.5, 0.95);

    const render = (now: number) => {
      if (isDisposed) return;
      if (lastFrameTime === 0) lastFrameTime = now;
      const rawDt = (now - lastFrameTime) * 0.001;
      const dt = Math.min(rawDt, 0.05);
      lastFrameTime = now;
      simTime += dt;

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, simTime);
      gl.uniform4fv(uRipples, rippleData);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      isDisposed = true;
      window.cancelAnimationFrame(rafId);

      window.removeEventListener("resize", resize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }

      if (supportsPointer) {
        window.removeEventListener("pointerdown", onPointerDown);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", handleUp);
        window.removeEventListener("pointercancel", handleUp);
      } else {
        window.removeEventListener("mousedown", onMouseDown);
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", handleUp);
        window.removeEventListener("touchstart", onTouchStart);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", handleUp);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, null);
      if (buffer) {
        gl.deleteBuffer(buffer);
      }
      gl.detachShader(program, vertexShader);
      gl.detachShader(program, fragmentShader);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <div
      className={`relative w-full h-screen overflow-hidden bg-[#0f2940] text-[#f4f8fb] font-['Inter',-apple-system,BlinkMacSystemFont,sans-serif] antialiased [text-rendering:optimizeLegibility] touch-none cursor-pointer select-none ${
        webglUnsupported
          ? "bg-[linear-gradient(180deg,#2a5672_0%,#1b4563_48%,#0f2940_100%)]"
          : ""
      } ${className}`.trim()}
    >
      {/* Native-resolution WebGL 3D water surface — zero CSS blur */}
      <canvas
        ref={canvasRef}
        aria-label="Interactive sunlit 3D water surface"
        className="absolute inset-0 w-full h-full block z-0 touch-none cursor-pointer"
      />

      {/* Barely perceptible radial dark tint strictly behind centered text for effortless legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none bg-[radial-gradient(ellipse_52%_42%_at_50%_50%,rgba(8,22,36,0.24)_0%,rgba(8,22,36,0.08)_55%,rgba(8,22,36,0)_100%)]"
      />

      {/* Minimalist Swiss-editorial typography overlay (100% click-through) */}
      <main className="absolute inset-0 z-[2] pointer-events-none flex flex-col items-center justify-center text-center px-7 select-none">
        {title && (
          <h1
            className={`font-['Instrument_Serif',Georgia,serif] font-normal text-[clamp(2.85rem,7vw,6rem)] leading-none tracking-[-0.022em] text-[rgba(250,252,255,0.98)] max-w-[15ch] mb-[1.35rem] [text-shadow:0_2px_28px_rgba(2,10,18,0.52),0_1px_6px_rgba(2,10,18,0.32)] transform-gpu transition-[opacity,transform] duration-[1100ms] ease-[cubic-bezier(0.16,1,0.3,1)] delay-150 ${
              mounted
                ? "opacity-100 translate-y-0"
                : "opacity-0 translate-y-[14px]"
            }`}
          >
            {headlineParts.before}
            {headlineParts.match && (
              <em className="italic font-normal text-[rgba(232,244,254,1)]">
                {headlineParts.match}
              </em>
            )}
            {headlineParts.after}
          </h1>
        )}

        {subtitle && (
          <p
            className={`font-['Inter',-apple-system,BlinkMacSystemFont,sans-serif] font-normal text-[clamp(0.75rem,1.05vw,0.875rem)] tracking-[0.20em] uppercase text-[rgba(220,234,246,0.80)] [text-shadow:0_1px_14px_rgba(2,10,18,0.62)] transform-gpu transition-[opacity,transform] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              hintDismissed
                ? "opacity-0 translate-y-[6px] duration-[850ms] delay-0"
                : mounted
                  ? "opacity-100 translate-y-0 duration-[1100ms] delay-[350ms]"
                  : "opacity-0 translate-y-[10px] duration-[1100ms] delay-[350ms]"
            }`}
          >
            {subtitle}
          </p>
        )}
      </main>
    </div>
  );
}

/**
 * Minimal full-screen usage demo wrapper (ready for UI Showcase preview)
 */
export function SunlitWaterDemo() {
  return (
    <SunlitWater
      title="Stillness is not the absence of motion."
      italicWord="absence"
      subtitle="Click or drag anywhere across the surface"
    />
  );
}

export default SunlitWater;
