"use client";

import { useEffect, useRef, type MouseEvent } from "react";

export interface SlhttePhoto {
  src: string;
  alt: string;
}

export interface SlhtteNavItem {
  label: string;
  breakAfter?: string;
  href?: string;
}

export interface SlhtteHeroProps {
  photos?: [SlhttePhoto, SlhttePhoto, SlhttePhoto];
  navItems?: SlhtteNavItem[];
  languages?: SlhtteNavItem[];
  tagline?: [string, string];
  quickLinks?: SlhtteNavItem[];
  defaultActiveQuickLinkIndex?: number;
  contactLabel?: string;
  contactSublabel?: string;
  contactHref?: string;
  footerLeft?: string;
  footerRight?: string;
  className?: string;
}

const DEFAULT_PHOTOS: [SlhttePhoto, SlhttePhoto, SlhttePhoto] = [
  {
    src: "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261221_074548_50dfb81b-caf3-4f79-824c-cf516f42071f.png&w=1050&q=85",
    alt: "A small figure on a cracked salt flat wearing an enormous pleated cape",
  },
  {
    src: "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261221_074547_eeab1fd2-eaf5-4a92-ae5f-03829f1a32b6.png&w=1050&q=85",
    alt: "A black flower folded from pleated fabric",
  },
  {
    src: "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261221_074546_75f93862-a7f3-41e4-9c46-5a70ae0194f9.png&w=1050&q=85",
    alt: "Profile portrait of a woman with sculptural braided hair",
  },
];

const DEFAULT_NAV: SlhtteNavItem[] = [
  { label: "HOMEPAGE", href: "#homepage" },
  { label: "ABOUT US", href: "#about" },
  { label: "SERVICES", href: "#services" },
  { label: "CASE", breakAfter: "STUDIES", href: "#case-studies" },
  { label: "CONTACT", href: "#contact" },
];

const DEFAULT_LANGUAGES: SlhtteNavItem[] = [
  { label: "ENGLISH", href: "#en" },
  { label: "ICELANDIC", href: "#is" },
  { label: "FRENCH", href: "#fr" },
];

const DEFAULT_QUICK_LINKS: SlhtteNavItem[] = [
  { label: "Showreel", href: "#showreel" },
  { label: "Journals", href: "#journals" },
  { label: "Studio", href: "#studio" },
  { label: "Contacts", href: "#contacts" },
  { label: "Archive", href: "#archive" },
];

const PASS1_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aQuad;
layout(location = 1) in vec2 aCenter;
layout(location = 2) in float aRadius;
layout(location = 3) in float aStrength;
layout(location = 4) in float aAngle;

uniform vec2 uRes;

out vec2 vLocal;
out float vStrength;
out float vAngle;

void main() {
  vec2 local = aQuad * 1.15;
  vec2 px = aCenter + local * aRadius;
  vec2 ndc = vec2((px.x / uRes.x) * 2.0 - 1.0, 1.0 - (px.y / uRes.y) * 2.0);
  gl_Position = vec4(ndc, 0.0, 1.0);
  vLocal = local;
  vStrength = aStrength;
  vAngle = aAngle;
}`;

const PASS1_FS = `#version 300 es
precision highp float;
in vec2 vLocal;
in float vStrength;
in float vAngle;

out vec4 outColor;

void main() {
  float r = length(vLocal);
  float a = atan(vLocal.y, vLocal.x) + vAngle;
  float rd = r * (1.0 + 0.07 * sin(3.0 * a) + 0.05 * sin(5.0 * a + 1.7));
  float fall = 1.0 - smoothstep(0.5, 1.0, rd);
  float core = mix(0.45, 1.0, smoothstep(0.0, 0.55, rd));
  float v = fall * core * vStrength;
  outColor = vec4(v, 0.0, 0.0, 1.0);
}`;

const PASS2_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aPos;
uniform vec2 uRes;

out vec2 vTexUv;
out vec2 vCss;

void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
  vTexUv = aPos * 0.5 + 0.5;
  vCss = vec2(vTexUv.x * uRes.x, (1.0 - vTexUv.y) * uRes.y);
}`;

const PASS2_FS = `#version 300 es
precision highp float;
in vec2 vTexUv;
in vec2 vCss;

uniform sampler2D uField;
uniform sampler2D uTex0;
uniform sampler2D uTex1;
uniform sampler2D uTex2;
uniform vec4 uRect0;
uniform vec4 uRect1;
uniform vec4 uRect2;
uniform float uAspect0;
uniform float uAspect1;
uniform float uAspect2;
uniform float uScale;

out vec4 outColor;

vec3 samplePhoto(
  sampler2D tex,
  vec4 rect,
  float imgAspect,
  vec2 sp,
  vec2 dpx,
  vec2 dpy,
  out float alpha
) {
  vec2 minB = rect.xy;
  vec2 maxB = rect.xy + rect.zw;

  float pxW = max(length(vec2(dpx.x, dpy.x)), 1e-4);
  float pxH = max(length(vec2(dpx.y, dpy.y)), 1e-4);

  float aL = clamp((sp.x - minB.x) / pxW + 0.5, 0.0, 1.0);
  float aR = clamp((maxB.x - sp.x) / pxW + 0.5, 0.0, 1.0);
  float aT = clamp((sp.y - minB.y) / pxH + 0.5, 0.0, 1.0);
  float aB = clamp((maxB.y - sp.y) / pxH + 0.5, 0.0, 1.0);
  alpha = aL * aR * aT * aB;

  vec2 local = (sp - rect.xy) / rect.zw;
  float rectAspect = rect.z / max(rect.w, 1.0);
  vec2 scaleUv = vec2(1.0);
  if (imgAspect > rectAspect) {
    scaleUv.x = rectAspect / imgAspect;
  } else {
    scaleUv.y = imgAspect / rectAspect;
  }

  vec2 uv = (local - 0.5) * scaleUv + 0.5;
  vec2 uvFactor = scaleUv / max(rect.zw, vec2(1.0));
  vec2 duvDx = dpx * uvFactor;
  vec2 duvDy = dpy * uvFactor;

  vec3 col = textureGrad(tex, clamp(uv, 0.0, 1.0), duvDx, duvDy).rgb;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  return vec3(lum);
}

void main() {
  float v = texture(uField, vTexUv).r;
  float ang = 6.28318530718 * v;
  vec2 sp = vCss + vec2(sin(ang), cos(ang)) * v * 150.0 * uScale;

  vec2 dpx = dFdx(sp);
  vec2 dpy = dFdy(sp);

  float a0, a1, a2;
  vec3 c0 = samplePhoto(uTex0, uRect0, uAspect0, sp, dpx, dpy, a0);
  vec3 c1 = samplePhoto(uTex1, uRect1, uAspect1, sp, dpx, dpy, a1);
  vec3 c2 = samplePhoto(uTex2, uRect2, uAspect2, sp, dpx, dpy, a2);

  vec3 color = vec3(0.0);
  color = mix(color, c0, a0);
  color = mix(color, c1, a1);
  color = mix(color, c2, a2);

  outColor = vec4(color, 1.0);
}`;

interface Ripple {
  cx: number;
  cy: number;
  birth: number;
  startAngle: number;
}

type LayoutMode = "desktop" | "phone" | "tablet" | "landscape-short";

export function SlhtteHero({
  photos = DEFAULT_PHOTOS,
  navItems = DEFAULT_NAV,
  languages = DEFAULT_LANGUAGES,
  tagline = ["IDENTITY CUT TO SHAPE", "FOR MOVING BRANDS"],
  quickLinks = DEFAULT_QUICK_LINKS,
  defaultActiveQuickLinkIndex = 2,
  contactLabel = "Get in touch",
  contactSublabel = "WE ARE READY TO TALK",
  contactHref = "#contact",
  footerLeft = "ALL RIGHTS RESERVED",
  footerRight = "SLHTTE AGENCY \u00A9 2026",
  className = "",
}: SlhtteHeroProps) {
  const heroRef = useRef<HTMLElement>(null);
  const svhProbeRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const photo0Ref = useRef<HTMLImageElement>(null);
  const photo1Ref = useRef<HTMLImageElement>(null);
  const photo2Ref = useRef<HTMLImageElement>(null);
  const wordmarkRef = useRef<HTMLHeadingElement>(null);
  const wmLRef = useRef<HTMLSpanElement>(null);
  const wmProbeRef = useRef<HTMLSpanElement>(null);
  const guidesSvgRef = useRef<SVGSVGElement>(null);
  const guideXHeightRef = useRef<SVGLineElement>(null);
  const guideBaselineRef = useRef<SVGLineElement>(null);
  const navMainRef = useRef<HTMLElement>(null);
  const navLangRef = useRef<HTMLElement>(null);
  const taglineRef = useRef<HTMLDivElement>(null);
  const linkListRef = useRef<HTMLElement>(null);
  const linkListInnerRef = useRef<HTMLDivElement>(null);
  const linkBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    const svhProbe = svhProbeRef.current;
    const canvas = canvasRef.current;
    const photo0 = photo0Ref.current;
    const photo1 = photo1Ref.current;
    const photo2 = photo2Ref.current;
    const wordmark = wordmarkRef.current;
    const wmL = wmLRef.current;
    const wmProbe = wmProbeRef.current;
    const guidesSvg = guidesSvgRef.current;
    const guideXHeight = guideXHeightRef.current;
    const guideBaseline = guideBaselineRef.current;
    const navMain = navMainRef.current;
    const navLang = navLangRef.current;
    const taglineEl = taglineRef.current;
    const linkList = linkListRef.current;
    const linkListInner = linkListInnerRef.current;
    const linkBar = linkBarRef.current;

    if (
      !hero ||
      !svhProbe ||
      !canvas ||
      !photo0 ||
      !photo1 ||
      !photo2 ||
      !wordmark ||
      !wmL ||
      !wmProbe ||
      !guidesSvg ||
      !guideXHeight ||
      !guideBaseline ||
      !navMain ||
      !navLang ||
      !taglineEl ||
      !linkList ||
      !linkListInner ||
      !linkBar
    ) {
      return;
    }

    const photoEls = [photo0, photo1, photo2];
    const wmLetters = Array.from(
      wordmark.querySelectorAll<HTMLElement>(".slhtte-wm-letter")
    );
    const linkRows = Array.from(
      linkListInner.querySelectorAll<HTMLElement>(".slhtte-link-row")
    );

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reducedMotion) {
      hero.classList.add("slhtte-js-anim");
    }

    let disposed = false;
    const activeRowIndex = Math.max(
      0,
      Math.min(linkRows.length - 1, defaultActiveQuickLinkIndex)
    );
    let hoveredOrFocusedRow: number | null = null;
    let layoutMode: LayoutMode = "desktop";
    let currentPhotoHeightPx = 504;

    const measureCanvas = document.createElement("canvas");
    const measureCtx = measureCanvas.getContext("2d");

    const getSVH = () => {
      const h = svhProbe.getBoundingClientRect().height;
      return h > 0 ? h : window.innerHeight;
    };

    const clearInline = (el: HTMLElement | SVGElement) => {
      el.style.left = "";
      el.style.right = "";
      el.style.top = "";
      el.style.bottom = "";
      el.style.width = "";
      el.style.height = "";
      el.style.fontSize = "";
      el.style.transform = "";
    };

    const updateGuides = () => {
      const svgRect = guidesSvg.getBoundingClientRect();
      if (svgRect.width <= 0 || svgRect.height <= 0) return;

      const probeRect = wmProbe.getBoundingClientRect();
      const lStyle = window.getComputedStyle(wmL);
      const fontSize = parseFloat(lStyle.fontSize) || 100;

      let xHeightPx = fontSize * 0.54;
      if (measureCtx) {
        measureCtx.font = `400 ${fontSize}px ${lStyle.fontFamily}`;
        const metrics = measureCtx.measureText("x");
        if (metrics.actualBoundingBoxAscent && metrics.actualBoundingBoxAscent > 0) {
          xHeightPx = metrics.actualBoundingBoxAscent;
        }
      }

      const baselineViewportY = probeRect.top;
      const xHeightViewportY = baselineViewportY - xHeightPx;
      const scaleY = 900 / svgRect.height;

      const baseSvgY = (baselineViewportY - svgRect.top) * scaleY;
      const xhSvgY = (xHeightViewportY - svgRect.top) * scaleY;

      guideBaseline.setAttribute("y1", baseSvgY.toFixed(2));
      guideBaseline.setAttribute("y2", baseSvgY.toFixed(2));
      guideXHeight.setAttribute("y1", xhSvgY.toFixed(2));
      guideXHeight.setAttribute("y2", xhSvgY.toFixed(2));
    };

    const positionLinkBar = (index: number, instant: boolean) => {
      const row = linkRows[index] || linkRows[activeRowIndex];
      if (!row) return;
      const x = row.offsetLeft;
      const y = row.offsetTop + 2;
      const w = row.offsetWidth;
      const h = Math.max(4, row.offsetHeight - 4);

      if (instant) {
        const prev = linkBar.style.transition;
        linkBar.style.transition = "none";
        linkBar.style.width = `${w}px`;
        linkBar.style.height = `${h}px`;
        linkBar.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        void linkBar.offsetWidth;
        linkBar.style.transition = prev;
      } else {
        linkBar.style.width = `${w}px`;
        linkBar.style.height = `${h}px`;
        linkBar.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    };

    const applyLayout = () => {
      const vw = window.innerWidth;
      const svh = getSVH();
      const vh = window.innerHeight;
      const isPortraitOrSquare = vw <= vh;

      if (isPortraitOrSquare && vw < 600) {
        layoutMode = "phone";
      } else if (isPortraitOrSquare && vw >= 600) {
        layoutMode = "tablet";
      } else if (vh <= 540) {
        layoutMode = "landscape-short";
      } else {
        layoutMode = "desktop";
      }

      hero.dataset.mode = layoutMode;

      photoEls.forEach(clearInline);
      clearInline(wordmark);
      clearInline(guidesSvg);
      clearInline(taglineEl);
      clearInline(linkList);

      const heroRect = hero.getBoundingClientRect();
      const H = heroRect.height || svh;

      if (layoutMode === "desktop") {
        const rect0 = photoEls[0].getBoundingClientRect();
        currentPhotoHeightPx = rect0.height || 504;
      } else if (layoutMode === "landscape-short") {
        const targetH = Math.max(80, svh - 142);
        let photoH = targetH;
        let photoW = (photoH * 396) / 504;
        let gap = (photoW * 102) / 396;
        const maxRowW = vw - 32;
        const rawRowW = photoW * 3 + gap * 2;
        if (rawRowW > maxRowW && rawRowW > 0) {
          const s = maxRowW / rawRowW;
          photoW *= s;
          photoH *= s;
          gap *= s;
        }
        const topY = 44 + (targetH - photoH) / 2;
        const startX = (vw - (photoW * 3 + gap * 2)) / 2;

        photoEls.forEach((img, i) => {
          img.style.width = `${photoW}px`;
          img.style.height = `${photoH}px`;
          img.style.top = `${topY}px`;
          img.style.left = `${startX + i * (photoW + gap)}px`;
        });

        const wmCenterY = topY + photoH / 2;
        wordmark.style.left = "50%";
        wordmark.style.top = `${wmCenterY}px`;
        wordmark.style.fontSize = `${photoH * 0.42}px`;

        const u = Math.min(vw / 1440, svh / 900);
        guidesSvg.style.width = `${1440 * u}px`;
        guidesSvg.style.height = `${900 * u}px`;
        guidesSvg.style.left = "50%";
        guidesSvg.style.top = `${wmCenterY}px`;

        currentPhotoHeightPx = photoH;
      } else if (layoutMode === "phone") {
        const p = Math.min(vw / 390, H / 844);
        const rowH = Math.max(24, 23 * p);
        const margin = Math.max(16, 18 * p);

        const navRect = navMain.getBoundingClientRect();
        const topBottom = Math.max(
          navRect.bottom - heroRect.top,
          margin + rowH * 5
        );
        const linkRect = linkList.getBoundingClientRect();
        const bottomTop = linkRect.top - heroRect.top;
        const freeArea = Math.max(160, bottomTop - topBottom);

        let photoH = freeArea * 0.475;
        let photoW = photoH / 1.27;
        const maxHForGap = (freeArea - 18 - 16) / 2;
        if (photoH > maxHForGap) {
          photoH = Math.max(90, maxHForGap);
          photoW = photoH / 1.27;
        }
        const maxW = (vw - margin * 2 - 12) * 0.56;
        if (photoW > maxW) {
          photoW = maxW;
          photoH = photoW * 1.27;
        }

        const zigH = photoH * 2 + 18;
        const zigTop = topBottom + (freeArea - zigH) / 2;
        const leftX = margin;
        const rightX = vw - margin - photoW;
        const midY = zigTop + (zigH - photoH) / 2;

        photoEls[0].style.width = `${photoW}px`;
        photoEls[0].style.height = `${photoH}px`;
        photoEls[0].style.left = `${leftX}px`;
        photoEls[0].style.top = `${zigTop}px`;

        photoEls[1].style.width = `${photoW}px`;
        photoEls[1].style.height = `${photoH}px`;
        photoEls[1].style.left = `${rightX}px`;
        photoEls[1].style.top = `${midY}px`;

        photoEls[2].style.width = `${photoW}px`;
        photoEls[2].style.height = `${photoH}px`;
        photoEls[2].style.left = `${leftX}px`;
        photoEls[2].style.top = `${zigTop + photoH + 18}px`;

        const wmCenterY = zigTop + zigH / 2;
        const wmSize = Math.min(vw * 0.295, photoH * 0.72);
        wordmark.style.left = "50%";
        wordmark.style.top = `${wmCenterY}px`;
        wordmark.style.fontSize = `${wmSize}px`;

        const guideW = (vw * 1440) / 880;
        const guideH = (guideW * 900) / 1440;
        guidesSvg.style.width = `${guideW}px`;
        guidesSvg.style.height = `${guideH}px`;
        guidesSvg.style.left = "50%";
        guidesSvg.style.top = `${wmCenterY}px`;

        currentPhotoHeightPx = photoH;
      } else if (layoutMode === "tablet") {
        const p = Math.min(vw / 768, H / 1024);
        const rowH = Math.max(24, 23 * p);
        const margin = Math.max(16, 18 * p);

        const navRect = navMain.getBoundingClientRect();
        const topBottom = Math.max(
          navRect.bottom - heroRect.top,
          margin + rowH * 5
        );
        const linkRect = linkList.getBoundingClientRect();
        const bottomTop = linkRect.top - heroRect.top;
        const freeArea = Math.max(180, bottomTop - topBottom);

        const gap = vw * 0.034;
        let photoW = (vw - margin * 2 - gap * 2) / 3;
        let photoH = photoW * 1.42;
        if (photoH > freeArea - 24) {
          photoH = Math.max(120, freeArea - 24);
          photoW = photoH / 1.42;
        }
        const totalW = photoW * 3 + gap * 2;
        const startX = (vw - totalW) / 2;
        const rowTop = topBottom + (freeArea - photoH) / 2;

        photoEls.forEach((img, i) => {
          img.style.width = `${photoW}px`;
          img.style.height = `${photoH}px`;
          img.style.left = `${startX + i * (photoW + gap)}px`;
          img.style.top = `${rowTop}px`;
        });

        const wmCenterY = rowTop + photoH / 2;
        wordmark.style.left = "50%";
        wordmark.style.top = `${wmCenterY}px`;
        wordmark.style.fontSize = `${vw * 0.215}px`;

        const guideW = (vw * 1440) / 880;
        const guideH = (guideW * 900) / 1440;
        guidesSvg.style.width = `${guideW}px`;
        guidesSvg.style.height = `${guideH}px`;
        guidesSvg.style.left = "50%";
        guidesSvg.style.top = `${wmCenterY}px`;

        currentPhotoHeightPx = photoH;
      }

      updateGuides();
      positionLinkBar(
        hoveredOrFocusedRow !== null ? hoveredOrFocusedRow : activeRowIndex,
        true
      );
    };

    // Hover dimming handlers
    const dimCleanups: Array<() => void> = [];
    const bindHoverDim = (container: HTMLElement) => {
      const links = Array.from(container.querySelectorAll("a"));
      const update = () => {
        const hasActive = links.some(
          (a) => a.matches(":hover") || a === document.activeElement
        );
        container.classList.toggle("slhtte-hovering", hasActive);
      };
      const onLeaveContainer = () => {
        container.classList.remove("slhtte-hovering");
      };
      links.forEach((a) => {
        a.addEventListener("pointerenter", update);
        a.addEventListener("pointerleave", update);
        a.addEventListener("focus", update);
        a.addEventListener("blur", update);
      });
      container.addEventListener("pointerleave", onLeaveContainer);
      dimCleanups.push(() => {
        links.forEach((a) => {
          a.removeEventListener("pointerenter", update);
          a.removeEventListener("pointerleave", update);
          a.removeEventListener("focus", update);
          a.removeEventListener("blur", update);
        });
        container.removeEventListener("pointerleave", onLeaveContainer);
      });
    };
    bindHoverDim(navMain);
    bindHoverDim(navLang);

    // Quick links sliding bar
    const rowCleanups: Array<() => void> = [];
    linkRows.forEach((row, idx) => {
      const onEnter = () => {
        hoveredOrFocusedRow = idx;
        positionLinkBar(idx, false);
      };
      row.addEventListener("pointerenter", onEnter);
      row.addEventListener("focus", onEnter);
      rowCleanups.push(() => {
        row.removeEventListener("pointerenter", onEnter);
        row.removeEventListener("focus", onEnter);
      });
    });

    const onListLeave = () => {
      if (!linkListInner.contains(document.activeElement)) {
        hoveredOrFocusedRow = null;
        positionLinkBar(activeRowIndex, false);
      }
    };
    const onListFocusOut = (e: FocusEvent) => {
      if (!linkListInner.contains(e.relatedTarget as Node | null)) {
        hoveredOrFocusedRow = null;
        positionLinkBar(activeRowIndex, false);
      }
    };
    linkListInner.addEventListener("pointerleave", onListLeave);
    linkListInner.addEventListener("focusout", onListFocusOut);

    // WebGL 2 liquid ripple engine
    const MAX_RIPPLES = 160;
    const RIPPLE_LIFE = 2.6;
    const DROP_MIN_DIST = 1;
    const DROP_MIN_INTERVAL = 15;

    let gl: WebGL2RenderingContext | null = null;
    let webglReady = false;
    let contextLost = false;
    let pass1Prog: WebGLProgram | null = null;
    let pass2Prog: WebGLProgram | null = null;
    let quadBuf: WebGLBuffer | null = null;
    let instBuf: WebGLBuffer | null = null;
    let quadVao1: WebGLVertexArrayObject | null = null;
    let quadVao2: WebGLVertexArrayObject | null = null;
    let fieldFbo: WebGLFramebuffer | null = null;
    let fieldTex: WebGLTexture | null = null;
    let fieldW = 1;
    let fieldH = 1;
    let canvasW = 1;
    let canvasH = 1;
    let cssW = 1;
    let cssH = 1;
    const photoTextures: Array<WebGLTexture | null> = [null, null, null];
    const photoAspects = [1050 / 1406, 1050 / 1406, 1050 / 1406];
    let u1Res: WebGLUniformLocation | null = null;
    let u2: Record<string, WebGLUniformLocation | null> = {};

    const instData = new Float32Array(MAX_RIPPLES * 5);
    const ripples: Ripple[] = [];
    let nextAngle = 0;
    let rafId = 0;
    let resizeRaf = 0;
    let lastDropTime = -Infinity;
    let lastPointer: { x: number; y: number } | null = null;
    const activeTouches = new Map<number, { x: number; y: number }>();

    let sweepStartTime = 0;
    const sweepDuration = 1300;
    let sweepActive = false;
    let lastSweepDrop = -Infinity;
    let sweepTimeoutId = 0;
    let safetyTimerId = 0;
    let entranceStarted = false;
    let photosDecoded = false;

    const getRippleScale = () =>
      Math.max(0.45, Math.min(1.8, currentPhotoHeightPx / 500));

    const compileShader = (type: number, src: string) => {
      if (!gl) return null;
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const linkProgram = (vsSrc: string, fsSrc: string) => {
      if (!gl) return null;
      const vs = compileShader(gl.VERTEX_SHADER, vsSrc);
      const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      if (!p) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        return null;
      }
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        gl.deleteProgram(p);
        return null;
      }
      return p;
    };

    const createFieldTarget = (w: number, h: number) => {
      if (!gl) return false;
      if (fieldTex) gl.deleteTexture(fieldTex);
      if (fieldFbo) gl.deleteFramebuffer(fieldFbo);

      fieldW = Math.max(1, Math.round(w * 0.5));
      fieldH = Math.max(1, Math.round(h * 0.5));

      fieldTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, fieldTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      fieldFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fieldFbo);

      const configs: Array<[number, number, number]> = [
        [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT],
        [gl.R16F, gl.RED, gl.HALF_FLOAT],
        [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE],
      ];

      let ok = false;
      for (const [internalFormat, format, type] of configs) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          internalFormat,
          fieldW,
          fieldH,
          0,
          format,
          type,
          null
        );
        gl.framebufferTexture2D(
          gl.FRAMEBUFFER,
          gl.COLOR_ATTACHMENT0,
          gl.TEXTURE_2D,
          fieldTex,
          0
        );
        if (
          gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
        ) {
          ok = true;
          break;
        }
      }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return ok;
    };

    const resizeCanvas = () => {
      if (!gl || contextLost) return;
      const rect = hero.getBoundingClientRect();
      cssW = Math.max(1, rect.width);
      cssH = Math.max(1, rect.height);

      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cssW * dpr > 3000) {
        dpr = 3000 / cssW;
      }

      canvasW = Math.max(1, Math.round(cssW * dpr));
      canvasH = Math.max(1, Math.round(cssH * dpr));

      if (canvas.width !== canvasW || canvas.height !== canvasH) {
        canvas.width = canvasW;
        canvas.height = canvasH;
      }

      const targetW = Math.max(1, Math.round(cssW * 0.5));
      const targetH = Math.max(1, Math.round(cssH * 0.5));
      if (!fieldFbo || fieldW !== targetW || fieldH !== targetH) {
        createFieldTarget(cssW, cssH);
      }
    };

    const uploadTexture = (img: HTMLImageElement, idx: number) => {
      if (!gl) return;
      if (photoTextures[idx]) {
        gl.deleteTexture(photoTextures[idx]);
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img
      );
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(
        gl.TEXTURE_2D,
        gl.TEXTURE_MIN_FILTER,
        gl.LINEAR_MIPMAP_LINEAR
      );
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      const aniso =
        gl.getExtension("EXT_texture_filter_anisotropic") ||
        gl.getExtension("MOZ_EXT_texture_filter_anisotropic") ||
        gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
      if (aniso) {
        const maxAniso = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(
          gl.TEXTURE_2D,
          aniso.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(4, maxAniso)
        );
      }

      photoTextures[idx] = tex;
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        photoAspects[idx] = img.naturalWidth / img.naturalHeight;
      }
    };

    const sampleSweepPoint = (progress: number) => {
      const heroRect = hero.getBoundingClientRect();
      const c = photoEls.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left - heroRect.left + r.width * 0.5,
          y: r.top - heroRect.top + r.height * 0.5,
          h: r.height,
        };
      });

      const p0 = c[0];
      const p1 = c[1];
      const p2 = c[2];
      const ctrlX = 2 * p1.x - 0.5 * (p0.x + p2.x);
      const ctrlY = 2 * p1.y - 0.5 * (p0.y + p2.y);

      const isRow = layoutMode !== "phone";
      const t = isRow ? -0.06 + progress * 1.12 : progress;
      const omt = 1 - t;
      const x = omt * omt * p0.x + 2 * omt * t * ctrlX + t * t * p2.x;
      let y = omt * omt * p0.y + 2 * omt * t * ctrlY + t * t * p2.y;

      if (isRow) {
        const avgH = (p0.h + p1.h + p2.h) / 3;
        y += Math.sin(6.8 * progress) * 0.22 * avgH;
      }

      return { x, y };
    };

    const renderFrame = (now: number) => {
      if (!gl || !webglReady || contextLost || disposed) return;

      if (sweepActive) {
        const elapsed = now - sweepStartTime;
        const progress = Math.min(1, elapsed / sweepDuration);
        if (now - lastSweepDrop >= DROP_MIN_INTERVAL || elapsed === 0) {
          const pt = sampleSweepPoint(progress);
          if (ripples.length >= MAX_RIPPLES) ripples.shift();
          ripples.push({
            cx: pt.x,
            cy: pt.y,
            birth: now,
            startAngle: nextAngle,
          });
          nextAngle += 2.4;
          lastSweepDrop = now;
        }
        if (progress >= 1) sweepActive = false;
      }

      const scale = getRippleScale();

      let count = 0;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        const t = (now - rp.birth) * 0.001;
        if (t >= RIPPLE_LIFE) {
          ripples.splice(i, 1);
          continue;
        }
        let fade = 1;
        if (t >= 2.0) {
          const u = Math.min(1, (t - 2.0) / 0.6);
          fade = 1 - u * u * (3 - 2 * u);
        }
        const diameter = (600 - 410 * Math.exp(-t / 0.9)) * scale;
        const strength = 0.5 * Math.exp(-t / 0.33) * fade;
        const angle = rp.startAngle + 0.5 * t;

        const base = count * 5;
        instData[base] = rp.cx;
        instData[base + 1] = rp.cy;
        instData[base + 2] = diameter * 0.5;
        instData[base + 3] = strength;
        instData[base + 4] = angle;
        count++;
      }

      // Pass 1: half-res additive ripple field
      gl.bindFramebuffer(gl.FRAMEBUFFER, fieldFbo);
      gl.viewport(0, 0, fieldW, fieldH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (count > 0 && pass1Prog && quadVao1 && instBuf) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(pass1Prog);
        gl.uniform2f(u1Res, cssW, cssH);
        gl.bindVertexArray(quadVao1);
        gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, instData.subarray(0, count * 5));
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
        gl.disable(gl.BLEND);
      }

      // Pass 2: scene distortion over real DOM photo rects
      const heroRect = hero.getBoundingClientRect();
      const r0 = photoEls[0].getBoundingClientRect();
      const r1 = photoEls[1].getBoundingClientRect();
      const r2 = photoEls[2].getBoundingClientRect();

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvasW, canvasH);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);

      if (pass2Prog && quadVao2) {
        gl.useProgram(pass2Prog);
        gl.uniform2f(u2.uRes, cssW, cssH);
        gl.uniform1f(u2.uScale, scale);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, fieldTex);
        gl.uniform1i(u2.uField, 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, photoTextures[0]);
        gl.uniform1i(u2.uTex0, 1);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, photoTextures[1]);
        gl.uniform1i(u2.uTex1, 2);

        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, photoTextures[2]);
        gl.uniform1i(u2.uTex2, 3);

        gl.uniform4f(
          u2.uRect0,
          r0.left - heroRect.left,
          r0.top - heroRect.top,
          r0.width,
          r0.height
        );
        gl.uniform4f(
          u2.uRect1,
          r1.left - heroRect.left,
          r1.top - heroRect.top,
          r1.width,
          r1.height
        );
        gl.uniform4f(
          u2.uRect2,
          r2.left - heroRect.left,
          r2.top - heroRect.top,
          r2.width,
          r2.height
        );

        gl.uniform1f(u2.uAspect0, photoAspects[0]);
        gl.uniform1f(u2.uAspect1, photoAspects[1]);
        gl.uniform1f(u2.uAspect2, photoAspects[2]);

        gl.bindVertexArray(quadVao2);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        gl.bindVertexArray(null);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      renderFrame(now);
      if ((ripples.length > 0 || sweepActive) && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const scheduleFrame = () => {
      if (!rafId && webglReady && !contextLost && !disposed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const dropRipple = (cx: number, cy: number, now: number) => {
      if (!webglReady || contextLost || reducedMotion || disposed) return;
      if (ripples.length >= MAX_RIPPLES) ripples.shift();
      ripples.push({ cx, cy, birth: now, startAngle: nextAngle });
      nextAngle += 2.4;
      scheduleFrame();
    };

    const initWebGL = () => {
      if (reducedMotion || disposed) return false;
      try {
        gl = canvas.getContext("webgl2", {
          antialias: false,
          alpha: false,
          depth: false,
          stencil: false,
          premultipliedAlpha: false,
          preserveDrawingBuffer: false,
        });
      } catch {
        gl = null;
      }
      if (!gl) return false;

      gl.getExtension("EXT_color_buffer_float");
      gl.getExtension("EXT_color_buffer_half_float");

      pass1Prog = linkProgram(PASS1_VS, PASS1_FS);
      pass2Prog = linkProgram(PASS2_VS, PASS2_FS);
      if (!pass1Prog || !pass2Prog) return false;

      u1Res = gl.getUniformLocation(pass1Prog, "uRes");
      u2 = {
        uRes: gl.getUniformLocation(pass2Prog, "uRes"),
        uField: gl.getUniformLocation(pass2Prog, "uField"),
        uTex0: gl.getUniformLocation(pass2Prog, "uTex0"),
        uTex1: gl.getUniformLocation(pass2Prog, "uTex1"),
        uTex2: gl.getUniformLocation(pass2Prog, "uTex2"),
        uRect0: gl.getUniformLocation(pass2Prog, "uRect0"),
        uRect1: gl.getUniformLocation(pass2Prog, "uRect1"),
        uRect2: gl.getUniformLocation(pass2Prog, "uRect2"),
        uAspect0: gl.getUniformLocation(pass2Prog, "uAspect0"),
        uAspect1: gl.getUniformLocation(pass2Prog, "uAspect1"),
        uAspect2: gl.getUniformLocation(pass2Prog, "uAspect2"),
        uScale: gl.getUniformLocation(pass2Prog, "uScale"),
      };

      const quadVerts = new Float32Array([
        -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1,
      ]);

      quadVao1 = gl.createVertexArray();
      gl.bindVertexArray(quadVao1);

      quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, quadVerts, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      instBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.bufferData(gl.ARRAY_BUFFER, instData.byteLength, gl.DYNAMIC_DRAW);

      const stride = 5 * 4;
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 0);
      gl.vertexAttribDivisor(1, 1);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 8);
      gl.vertexAttribDivisor(2, 1);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 12);
      gl.vertexAttribDivisor(3, 1);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 16);
      gl.vertexAttribDivisor(4, 1);

      quadVao2 = gl.createVertexArray();
      gl.bindVertexArray(quadVao2);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      resizeCanvas();
      if (!fieldFbo) return false;

      for (let i = 0; i < 3; i++) {
        try {
          uploadTexture(photoEls[i], i);
        } catch {
          return false;
        }
      }

      webglReady = true;
      contextLost = false;
      hero.classList.add("slhtte-webgl-ready");
      renderFrame(performance.now());
      return true;
    };

    const startEntrance = (allowSweep: boolean) => {
      if (entranceStarted || disposed) return;
      entranceStarted = true;
      applyLayout();
      if (reducedMotion) return;

      const easing = "cubic-bezier(0.2, 0.7, 0.2, 1)";
      const duration = 900;

      wmLetters.forEach((el, i) => {
        const delay = 100 + i * 45;
        el.style.transition = `opacity ${duration}ms ${easing} ${delay}ms, transform ${duration}ms ${easing} ${delay}ms`;
        el.style.opacity = "1";
        el.style.transform = "translate3d(0, 0, 0)";
        el.addEventListener(
          "transitionend",
          () => {
            el.style.transition = "";
            el.style.willChange = "auto";
          },
          { once: true }
        );
      });

      const enterItems = Array.from(
        hero.querySelectorAll<HTMLElement>(".slhtte-enter-item")
      );
      enterItems.forEach((el, i) => {
        const delay = 200 + i * 22;
        el.style.transition = `opacity ${duration}ms ${easing} ${delay}ms, transform ${duration}ms ${easing} ${delay}ms`;
        el.style.opacity = "1";
        el.style.transform = "translate3d(0, 0, 0)";

        if (el === linkRows[activeRowIndex]) {
          linkBar.style.transition = `opacity ${duration}ms ${easing} ${delay}ms, transform 450ms cubic-bezier(0.22, 1, 0.36, 1), width 450ms cubic-bezier(0.22, 1, 0.36, 1), height 450ms cubic-bezier(0.22, 1, 0.36, 1)`;
          linkBar.style.opacity = "1";
        }

        el.addEventListener(
          "transitionend",
          () => {
            if (el.classList.contains("slhtte-dim-target")) {
              el.style.transition = "opacity 250ms ease";
            } else {
              el.style.transition = "";
            }
          },
          { once: true }
        );
      });

      if (allowSweep && webglReady && !contextLost) {
        sweepTimeoutId = window.setTimeout(() => {
          if (!webglReady || contextLost || reducedMotion || disposed) return;
          sweepStartTime = performance.now();
          sweepActive = true;
          lastSweepDrop = -Infinity;
          scheduleFrame();
        }, 900);
      }
    };

    const waitForImage = (img: HTMLImageElement) => {
      if (img.complete && img.naturalWidth > 0) {
        return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const done = () => {
          if (img.decode) {
            img.decode().catch(() => {}).finally(() => resolve());
          } else {
            resolve();
          }
        };
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || reducedMotion || !webglReady || contextLost)
        return;
      const now = performance.now();
      const heroRect = hero.getBoundingClientRect();
      const x = e.clientX - heroRect.left;
      const y = e.clientY - heroRect.top;

      if (lastPointer) {
        const dist = Math.hypot(x - lastPointer.x, y - lastPointer.y);
        if (dist <= DROP_MIN_DIST) return;
      }
      if (now - lastDropTime < DROP_MIN_INTERVAL) return;

      lastPointer = { x, y };
      lastDropTime = now;
      dropRipple(x, y, now);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (reducedMotion || !webglReady || contextLost) return;
      const now = performance.now();
      const heroRect = hero.getBoundingClientRect();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const x = touch.clientX - heroRect.left;
        const y = touch.clientY - heroRect.top;
        activeTouches.set(touch.identifier, { x, y });
        if (now - lastDropTime >= DROP_MIN_INTERVAL) {
          lastDropTime = now;
          dropRipple(x, y, now);
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (reducedMotion || !webglReady || contextLost) return;
      const now = performance.now();
      const heroRect = hero.getBoundingClientRect();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const x = touch.clientX - heroRect.left;
        const y = touch.clientY - heroRect.top;
        const prev = activeTouches.get(touch.identifier);
        if (prev && Math.hypot(x - prev.x, y - prev.y) <= DROP_MIN_DIST) continue;
        if (now - lastDropTime < DROP_MIN_INTERVAL) continue;
        activeTouches.set(touch.identifier, { x, y });
        lastDropTime = now;
        dropRipple(x, y, now);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        activeTouches.delete(e.changedTouches[i].identifier);
      }
    };

    const onResize = () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (disposed) return;
        applyLayout();
        resizeCanvas();
        if (webglReady && !contextLost) {
          renderFrame(performance.now());
        }
      });
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      webglReady = false;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      hero.classList.remove("slhtte-webgl-ready");
    };

    const onContextRestored = () => {
      if (photosDecoded && !reducedMotion && !disposed) {
        initWebGL();
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    window.addEventListener("resize", onResize);
    canvas.addEventListener("webglcontextlost", onContextLost);
    canvas.addEventListener("webglcontextrestored", onContextRestored);

    applyLayout();

    safetyTimerId = window.setTimeout(() => {
      startEntrance(false);
    }, 4000);

    const fontsReady =
      typeof document !== "undefined" && document.fonts
        ? document.fonts.ready
        : Promise.resolve();
    const photosReady = Promise.all(photoEls.map(waitForImage));

    fontsReady.then(() => {
      if (disposed) return;
      applyLayout();
      updateGuides();
    });

    Promise.all([fontsReady, photosReady]).then(() => {
      if (disposed) return;
      window.clearTimeout(safetyTimerId);
      const allLoaded = photoEls.every(
        (img) => img.complete && img.naturalWidth > 0
      );
      photosDecoded = allLoaded;

      applyLayout();
      if (allLoaded && !reducedMotion) {
        initWebGL();
      }
      startEntrance(allLoaded);
    });

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      window.clearTimeout(sweepTimeoutId);
      window.clearTimeout(safetyTimerId);

      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.removeEventListener("resize", onResize);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      canvas.removeEventListener("webglcontextrestored", onContextRestored);

      dimCleanups.forEach((fn) => fn());
      rowCleanups.forEach((fn) => fn());
      linkListInner.removeEventListener("pointerleave", onListLeave);
      linkListInner.removeEventListener("focusout", onListFocusOut);

      if (gl) {
        photoTextures.forEach((t) => {
          if (t) gl?.deleteTexture(t);
        });
        if (fieldTex) gl.deleteTexture(fieldTex);
        if (fieldFbo) gl.deleteFramebuffer(fieldFbo);
        if (quadBuf) gl.deleteBuffer(quadBuf);
        if (instBuf) gl.deleteBuffer(instBuf);
        if (quadVao1) gl.deleteVertexArray(quadVao1);
        if (quadVao2) gl.deleteVertexArray(quadVao2);
        if (pass1Prog) gl.deleteProgram(pass1Prog);
        if (pass2Prog) gl.deleteProgram(pass2Prog);
      }

      hero.classList.remove("slhtte-webgl-ready", "slhtte-js-anim");
    };
  }, [defaultActiveQuickLinkIndex]);

  const handleHashClick = (
    e: MouseEvent<HTMLAnchorElement>,
    href?: string
  ) => {
    if (!href || href.startsWith("#")) {
      e.preventDefault();
    }
  };

  return (
    <>
      <div className="slhtte-svh-probe" ref={svhProbeRef} aria-hidden="true" />
      <main
        className={`slhtte-hero ${className}`.trim()}
        ref={heroRef}
      >
        {/* Layer 1: Photos */}
        <div className="slhtte-photos-layer">
          <img
            className="slhtte-photo slhtte-photo--left"
            ref={photo0Ref}
            crossOrigin="anonymous"
            width={1050}
            height={1406}
            alt={photos[0].alt}
            src={photos[0].src}
          />
          <img
            className="slhtte-photo slhtte-photo--mid"
            ref={photo1Ref}
            crossOrigin="anonymous"
            width={1050}
            height={1406}
            alt={photos[1].alt}
            src={photos[1].src}
          />
          <img
            className="slhtte-photo slhtte-photo--right"
            ref={photo2Ref}
            crossOrigin="anonymous"
            width={1050}
            height={1406}
            alt={photos[2].alt}
            src={photos[2].src}
          />
        </div>

        {/* Layer 2: WebGL 2 canvas */}
        <canvas
          className="slhtte-canvas"
          ref={canvasRef}
          aria-hidden="true"
        />

        {/* Layer 3: Wordmark */}
        <h1 className="slhtte-wordmark" ref={wordmarkRef} aria-label="slhtte">
          <span className="slhtte-wm-letter slhtte-wm-italic" aria-hidden="true">
            s
          </span>
          <span
            className="slhtte-wm-letter slhtte-wm-sans"
            ref={wmLRef}
            aria-hidden="true"
          >
            l
          </span>
          <span className="slhtte-wm-letter slhtte-wm-serif" aria-hidden="true">
            h
          </span>
          <span className="slhtte-wm-letter slhtte-wm-sans" aria-hidden="true">
            t
          </span>
          <span className="slhtte-wm-letter slhtte-wm-italic" aria-hidden="true">
            t
          </span>
          <span className="slhtte-wm-letter slhtte-wm-serif" aria-hidden="true">
            e
          </span>
          <span
            className="slhtte-wm-probe"
            ref={wmProbeRef}
            aria-hidden="true"
          />
        </h1>

        {/* Layer 4: Drafting guide SVG */}
        <svg
          className="slhtte-guides-svg"
          ref={guidesSvgRef}
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <circle cx="720" cy="450" r="507" opacity="0.48" />
          <circle cx="720" cy="450" r="680" opacity="0.24" />
          <line x1="720" y1="-2600" x2="720" y2="3500" opacity="0.18" />
          <line x1="-2280" y1="-2550" x2="3720" y2="3450" opacity="0.18" />
          <line x1="-2280" y1="3450" x2="3720" y2="-2550" opacity="0.18" />
          <line
            ref={guideXHeightRef}
            x1="-3600"
            y1="400"
            x2="5040"
            y2="400"
            opacity="0.15"
          />
          <line
            ref={guideBaselineRef}
            x1="-3600"
            y1="500"
            x2="5040"
            y2="500"
            opacity="0.15"
          />
        </svg>

        {/* Layer 5: Text & navigation */}
        <nav
          className="slhtte-ui-anchor slhtte-nav-main"
          ref={navMainRef}
          aria-label="Primary"
        >
          {navItems.map((item) => (
            <a
              key={item.label}
              href={item.href ?? "#"}
              className="slhtte-enter-item slhtte-dim-target"
              onClick={(e) => handleHashClick(e, item.href)}
            >
              {item.label}
              {item.breakAfter ? (
                <span className="slhtte-case-break">{item.breakAfter}</span>
              ) : null}
            </a>
          ))}
        </nav>

        <div className="slhtte-ui-anchor slhtte-tagline" ref={taglineRef}>
          <span className="slhtte-enter-item">{tagline[0]}</span>
          <span className="slhtte-enter-item">{tagline[1]}</span>
        </div>

        <nav
          className="slhtte-ui-anchor slhtte-nav-lang"
          ref={navLangRef}
          aria-label="Language"
        >
          {languages.map((item) => (
            <a
              key={item.label}
              href={item.href ?? "#"}
              className="slhtte-enter-item slhtte-dim-target"
              onClick={(e) => handleHashClick(e, item.href)}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <nav
          className="slhtte-ui-anchor slhtte-link-list"
          ref={linkListRef}
          aria-label="Quick links"
        >
          <div className="slhtte-link-list-inner" ref={linkListInnerRef}>
            <div
              className="slhtte-link-bar"
              ref={linkBarRef}
              aria-hidden="true"
            />
            {quickLinks.map((item, idx) => (
              <a
                key={item.label}
                href={item.href ?? "#"}
                className="slhtte-link-row slhtte-enter-item"
                data-index={idx}
                onClick={(e) => handleHashClick(e, item.href)}
              >
                <span>{item.label}</span>
                <svg
                  className="slhtte-link-arrow"
                  viewBox="0 0 11 11"
                  aria-hidden="true"
                >
                  <path
                    d="M2.2 8.8L8.8 2.2M3.2 2.2H8.8V7.8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.3"
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  />
                </svg>
              </a>
            ))}
          </div>
        </nav>

        <div className="slhtte-ui-anchor slhtte-contact-block">
          <a
            href={contactHref}
            className="slhtte-contact-link slhtte-enter-item"
            onClick={(e) => handleHashClick(e, contactHref)}
          >
            {contactLabel}
          </a>
          <span className="slhtte-contact-sub slhtte-enter-item">
            {contactSublabel}
          </span>
        </div>

        <div className="slhtte-ui-anchor slhtte-footer-left slhtte-enter-item">
          {footerLeft}
        </div>
        <div className="slhtte-ui-anchor slhtte-footer-right slhtte-enter-item">
          {footerRight}
        </div>
      </main>
    </>
  );
}

export default SlhtteHero;
