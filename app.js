/**
 * EcoRadar — Lógica de animación orgánica al scroll y primera plana en tiempo real
 */

const state = {
  news: [],
  videos: [],
  nasaEvents: [],
  officialLinks: [],
  heroStory: null,
  activeCategory: 'all',
  searchQuery: '',
  visibleCount: 11,
  windSpeedKmh: 15,
  targetScroll: 0,
  smoothScroll: 0,
  lastScrollY: 0,
  scrollVelocity: 0,
  rotorAngle: 0,
  timeTick: 0,
};

const CATEGORY_LABELS = {
  'el-nino': 'Fenómeno del Niño',
  ingenieria: 'Ingeniería Ambiental',
  regional: 'Trujillo · La Libertad',
  biodiversidad: 'Perú · Biodiversidad',
  latam: 'Latinoamérica',
  mundo: 'Mundo',
  clima: 'Clima y Energía',
};

const REGION_LABELS = {
  trujillo: 'Trujillo · La Libertad',
  peru: 'Perú',
  latam: 'Latinoamérica',
  mundo: 'Mundo',
};

const NASA_CATEGORY_ES = {
  wildfires: { label: 'Incendio Forestal', icon: '🔥' },
  severeStorms: { label: 'Tormenta Severa', icon: '🌀' },
  volcanoes: { label: 'Actividad Volcánica', icon: '🌋' },
  floods: { label: 'Inundación', icon: '🌊' },
  drought: { label: 'Sequía', icon: '🏜️' },
  seaLakeIce: { label: 'Hielo / Glaciares', icon: '🧊' },
  earthquakes: { label: 'Sismo', icon: '📡' },
  landslides: { label: 'Deslizamiento', icon: '⛰️' },
  tempExtremes: { label: 'Temperatura Extrema', icon: '🌡️' },
};

const SKY_KEYFRAMES = [
  { t: 0.0, top: [16, 27, 55], mid: [108, 66, 108], bot: [224, 138, 96], orb: [253, 186, 116], stars: 0.34 },
  { t: 0.34, top: [8, 76, 115], mid: [20, 132, 171], bot: [84, 197, 184], orb: [254, 249, 195], stars: 0.0 },
  { t: 0.68, top: [28, 29, 66], mid: [155, 58, 85], bot: [232, 135, 79], orb: [251, 146, 60], stars: 0.34 },
  { t: 1.0, top: [3, 11, 20], mid: [8, 28, 44], bot: [14, 52, 70], orb: [226, 232, 240], stars: 0.94 },
];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function lerpRgb(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(
    lerp(c1[2], c2[2], t)
  )})`;
}

function sampleSkyPalette(t) {
  const clamped = clamp(t, 0, 1);
  for (let i = 0; i < SKY_KEYFRAMES.length - 1; i++) {
    const a = SKY_KEYFRAMES[i];
    const b = SKY_KEYFRAMES[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const localT = (clamped - a.t) / (b.t - a.t);
      return {
        top: lerpRgb(a.top, b.top, localT),
        mid: lerpRgb(a.mid, b.mid, localT),
        bot: lerpRgb(a.bot, b.bot, localT),
        orb: lerpRgb(a.orb, b.orb, localT),
        stars: lerp(a.stars, b.stars, localT),
      };
    }
  }
  const last = SKY_KEYFRAMES[SKY_KEYFRAMES.length - 1];
  return {
    top: `rgb(${last.top.join(',')})`,
    mid: `rgb(${last.mid.join(',')})`,
    bot: `rgb(${last.bot.join(',')})`,
    orb: `rgb(${last.orb.join(',')})`,
    stars: last.stars,
  };
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRelativeDate(isoStr) {
  if (!isoStr) return 'Reciente';
  const date = new Date(isoStr);
  if (Number.isNaN(date.getTime())) return 'Reciente';
  const diffHours = Math.floor((Date.now() - date.getTime()) / 3600000);
  if (diffHours < 1) return 'Hace menos de 1 h';
  if (diffHours < 24) return `Hace ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;
  return date.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
}

function describeAqiLabel(aqi) {
  if (aqi == null) return '';
  if (aqi <= 50) return 'Aire bueno';
  if (aqi <= 100) return 'Aire moderado';
  return 'Aire sensible';
}

/* =========================================================
   MOTOR 60FPS: PARALLAX + SOL 24H + HOJA CAYENDO AL SCROLL
   ========================================================= */
function startPlanetaryEngine() {
  const skyBackdrop = document.getElementById('skyBackdrop');
  const starsLayer = document.getElementById('starsLayer');
  const orbitLayer = document.getElementById('orbitLayer');
  const nasaSatellite = document.getElementById('nasaSatellite');
  const celestialOrb = document.getElementById('celestialOrb');
  const orbCore = celestialOrb?.querySelector('.orb-core');
  const cloudsLeft = document.getElementById('cloudsLeft');
  const cloudsRight = document.getElementById('cloudsRight');
  const horizonLayer = document.getElementById('horizonLayer');
  const oceanLayer = document.getElementById('oceanLayer');
  const heroImg = document.getElementById('heroStoryImg');
  const progressFill = document.getElementById('scrollProgressFill');
  const rotors = document.querySelectorAll('.js-rotor');

  // Tallo verde y hoja viva que desciende con el scroll
  const vinePath = document.getElementById('vineProgressPath');
  const leafGroup = document.getElementById('fallingLeafGroup');
  let vineLength = 250;
  if (vinePath && typeof vinePath.getTotalLength === 'function') {
    vineLength = vinePath.getTotalLength();
    vinePath.style.strokeDasharray = `${vineLength}`;
    vinePath.style.strokeDashoffset = `${vineLength}`;
  }

  // Canvas 3D interactivo: Esfera planetaria 3D + Terreno topográfico 3D + Ondas y hojas al toque
  const canvas = document.getElementById('ambientCanvas');
  const ctx = canvas?.getContext('2d');
  let cw = 0;
  let ch = 0;
  let dpr = 1;
  const particles = [];
  const ripples = [];
  const bursts = [];

  // Inclinación 3D (mouse en PC / giroscopio + tacto en celular)
  const tilt = { targetX: 0, targetY: 0, x: 0, y: 0 };

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = window.innerWidth;
    ch = window.innerHeight;
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const isMobile = () => cw < 720;

  const pCount = window.innerWidth < 720 ? 22 : 42;
  for (let i = 0; i < pCount; i++) {
    particles.push({
      x: Math.random() * (cw || 1200),
      y: Math.random() * (ch || 800),
      len: 14 + Math.random() * 34,
      size: 1.5 + Math.random() * 2.2,
      speed: 0.65 + Math.random() * 1.4,
      alpha: 0.1 + Math.random() * 0.25,
    });
  }

  // Puntos sobre una esfera 3D (Fibonacci sphere para distribución uniforme sin saturar)
  const globePoints = [];
  const globeCount = window.innerWidth < 720 ? 64 : 96;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < globeCount; i++) {
    const y = 1 - (i / (globeCount - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    globePoints.push({
      x: Math.cos(theta) * radiusAtY,
      y,
      z: Math.sin(theta) * radiusAtY,
      accent: i % 5 === 0,
    });
  }

  function spawnTouchEffect(x, y, strong = true) {
    // Onda expansiva luminosa
    ripples.push({
      x,
      y,
      r: 8,
      maxR: strong ? (isMobile() ? 105 : 135) : 58,
      alpha: strong ? 0.68 : 0.34,
      color: state.smoothScroll > 0.55 ? '56, 189, 248' : '52, 211, 153',
    });

    // Brote de hojitas y destellos que reaccionan al viento
    const count = strong ? (isMobile() ? 8 : 11) : 2;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = strong ? 1.4 + Math.random() * 2.8 : 0.7 + Math.random() * 1.3;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * spd + 0.5,
        vy: Math.sin(angle) * spd - 0.6,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16,
        size: strong ? 4.5 + Math.random() * 4.5 : 3 + Math.random() * 2.5,
        life: 1,
        decay: strong ? 0.016 + Math.random() * 0.012 : 0.028,
        isLeaf: i % 2 === 0,
      });
    }

    // Pequeño impulso al viento de los aerogeneradores al interactuar
    state.scrollVelocity = Math.min(18, state.scrollVelocity + (strong ? 4.2 : 0.9));
  }

  // Interactividad en celular y PC (sin bloquear scroll ni clics)
  window.addEventListener(
    'pointerdown',
    (e) => {
      spawnTouchEffect(e.clientX, e.clientY, true);
      tilt.targetX = ((e.clientX / Math.max(1, cw)) - 0.5) * 1.4;
      tilt.targetY = ((e.clientY / Math.max(1, ch)) - 0.5) * 1.2;
    },
    { passive: true }
  );

  let lastTrailAt = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      tilt.targetX = ((e.clientX / Math.max(1, cw)) - 0.5) * 1.2;
      tilt.targetY = ((e.clientY / Math.max(1, ch)) - 0.5) * 1.0;

      // Estela suave cuando el usuario arrastra el dedo en celular
      if (e.pointerType === 'touch' && performance.now() - lastTrailAt > 75) {
        lastTrailAt = performance.now();
        spawnTouchEffect(e.clientX, e.clientY, false);
      }
    },
    { passive: true }
  );

  // Giroscopio en celulares para efecto 3D real al inclinar el teléfono
  window.addEventListener(
    'deviceorientation',
    (e) => {
      if (e.gamma == null || e.beta == null) return;
      tilt.targetX = clamp(e.gamma / 32, -1, 1);
      tilt.targetY = clamp((e.beta - 45) / 38, -1, 1);
    },
    { passive: true }
  );

  function draw3DGlobe(s) {
    const globeAlpha = clamp(1 - s * 2.1, 0, 1) * 0.55;
    if (globeAlpha <= 0.02) return;

    const radius = isMobile() ? Math.min(cw * 0.34, 145) : Math.min(cw * 0.2, 195);
    const cx = (isMobile() ? cw * 0.78 : cw * 0.82) + tilt.x * 22;
    const cy = (isMobile() ? ch * 0.24 : ch * 0.28) - s * 130 + tilt.y * 16;
    const rotY = state.timeTick * 0.32 + tilt.x * 0.45 + s * 1.6;
    const rotX = 0.28 + tilt.y * 0.25;

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    // Anillo orbital 3D inclinado alrededor del planeta
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28 + tilt.x * 0.12);
    ctx.strokeStyle = `rgba(56, 189, 248, ${(globeAlpha * 0.42).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 1.38, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Proyección 3D de puntos y conexiones sutiles
    const projected = [];
    for (const pt of globePoints) {
      // Rotación Y
      const x1 = pt.x * cosY - pt.z * sinY;
      const z1 = pt.x * sinY + pt.z * cosY;
      // Rotación X
      const y2 = pt.y * cosX - z1 * sinX;
      const z2 = pt.y * sinX + z1 * cosX;

      const scale = 3.2 / (3.2 - z2);
      const sx = cx + x1 * radius * scale;
      const sy = cy + y2 * radius * scale;
      const depthAlpha = clamp((z2 + 1.15) / 2.15, 0.08, 1);

      projected.push({ sx, sy, z2, depthAlpha, accent: pt.accent });
    }

    // Líneas meridianas sutiles entre puntos cercanos en el frente
    ctx.lineWidth = 0.75;
    for (let i = 0; i < projected.length; i++) {
      const a = projected[i];
      if (a.z2 < -0.15) continue;
      for (let j = i + 1; j < Math.min(projected.length, i + 7); j++) {
        const b = projected[j];
        if (b.z2 < -0.15) continue;
        const distSq = (a.sx - b.sx) ** 2 + (a.sy - b.sy) ** 2;
        if (distSq < (radius * 0.44) ** 2) {
          ctx.strokeStyle = `rgba(110, 231, 183, ${(globeAlpha * a.depthAlpha * 0.24).toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }
      }
    }

    // Nodos 3D de la esfera
    for (const p of projected) {
      const rDot = (p.accent ? 2.4 : 1.45) * (0.7 + p.depthAlpha * 0.55);
      ctx.fillStyle = p.accent
        ? `rgba(110, 231, 183, ${(globeAlpha * p.depthAlpha * 0.95).toFixed(3)})`
        : `rgba(186, 230, 253, ${(globeAlpha * p.depthAlpha * 0.7).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rDot, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw3DTerrainGrid(s) {
    // Malla topográfica 3D en perspectiva que emerge suavemente al descender
    const terrainAlpha = clamp((s - 0.16) * 2.2, 0, 1) * 0.26;
    if (terrainAlpha <= 0.015) return;

    const cols = isMobile() ? 11 : 18;
    const rows = isMobile() ? 8 : 11;
    const horizonY = ch * 0.56 + tilt.y * 20;
    const fov = isMobile() ? 240 : 340;
    const speedOffset = s * 6.5 + state.timeTick * 0.35;

    ctx.lineWidth = 0.95;

    for (let r = 1; r <= rows; r++) {
      const z = r * 0.95 - (speedOffset % 0.95) + 0.65;
      const depthFade = clamp(1 - r / (rows + 1), 0.08, 1);
      ctx.strokeStyle =
        s > 0.65
          ? `rgba(52, 211, 153, ${(terrainAlpha * depthFade).toFixed(3)})`
          : `rgba(56, 189, 248, ${(terrainAlpha * depthFade).toFixed(3)})`;

      ctx.beginPath();
      for (let c = -cols / 2; c <= cols / 2; c++) {
        const worldX = c * 1.15 - tilt.x * 1.2;
        const waveY =
          Math.sin(c * 0.55 + speedOffset * 0.9) * 0.28 +
          Math.cos(r * 0.65 - speedOffset * 0.6) * 0.22;
        const worldY = 1.65 + waveY;

        const sx = cw * 0.5 + (worldX / z) * fov;
        const sy = horizonY + (worldY / z) * fov;

        if (c === -cols / 2) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  }

  function drawTouchEffects() {
    // Ondas expansivas
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * 0.1 + 1.4;
      rp.alpha *= 0.93;

      ctx.strokeStyle = `rgba(${rp.color}, ${rp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();

      if (rp.alpha < 0.02 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    // Hojitas y destellos interactivos
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.x += b.vx + state.windSpeedKmh * 0.03;
      b.y += b.vy;
      b.vy += 0.035; // gravedad suave
      b.vx *= 0.985;
      b.rot += b.vRot;
      b.life -= b.decay;

      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      if (b.isLeaf) {
        ctx.fillStyle = `rgba(52, 211, 153, ${(b.life * 0.88).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -b.size);
        ctx.quadraticCurveTo(b.size * 0.85, 0, 0, b.size);
        ctx.quadraticCurveTo(-b.size * 0.85, 0, 0, -b.size);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(186, 230, 253, ${(b.life * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, b.size * 0.36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function updateScrollTarget() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const y = window.scrollY || window.pageYOffset || 0;
    state.targetScroll = clamp(y / maxScroll, 0, 1);
    const delta = Math.abs(y - state.lastScrollY);
    state.scrollVelocity = Math.min(18, state.scrollVelocity + delta * 0.045);
    state.lastScrollY = y;
  }

  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  updateScrollTarget();

  function frame() {
    state.timeTick += 0.025;
    state.smoothScroll = lerp(state.smoothScroll, state.targetScroll, 0.085);
    state.scrollVelocity *= 0.92;
    tilt.x = lerp(tilt.x, tilt.targetX, 0.06);
    tilt.y = lerp(tilt.y, tilt.targetY, 0.06);

    const s = state.smoothScroll;
    const palette = sampleSkyPalette(s);

    // 1. Cielo & Estrellas
    if (skyBackdrop) {
      skyBackdrop.style.background = `linear-gradient(180deg, ${palette.top} 0%, ${palette.mid} 54%, ${palette.bot} 100%)`;
    }
    if (starsLayer) {
      starsLayer.style.opacity = palette.stars.toFixed(2);
      starsLayer.style.transform = `translate3d(0, ${(-s * 42).toFixed(1)}px, 0)`;
    }

    // 2. Sol / Luna
    if (celestialOrb) {
      let orbX;
      let orbY;
      if (s <= 0.78) {
        const sunNorm = s / 0.78;
        orbX = 12 + sunNorm * 76;
        orbY = 48 - Math.sin(sunNorm * Math.PI) * 34;
      } else {
        const moonNorm = (s - 0.78) / 0.22;
        orbX = 24 + moonNorm * 52;
        orbY = 26 - Math.sin(moonNorm * Math.PI) * 10;
      }
      celestialOrb.style.left = `${orbX.toFixed(2)}%`;
      celestialOrb.style.top = `${orbY.toFixed(2)}%`;
      if (orbCore) {
        orbCore.style.background = palette.orb;
        orbCore.style.boxShadow = `0 0 46px 14px ${palette.orb}`;
      }
    }

    // 3. Satélite & Órbita
    if (orbitLayer) {
      orbitLayer.style.opacity = clamp(1 - s * 2.6, 0, 1).toFixed(2);
      orbitLayer.style.transform = `translate3d(0, ${(-s * 160).toFixed(1)}px, 0)`;
    }
    if (nasaSatellite) {
      const satX = 980 - s * 480;
      const satY = 115 + Math.sin(s * 6) * 24;
      nasaSatellite.setAttribute(
        'transform',
        `translate(${satX.toFixed(1)}, ${satY.toFixed(1)}) rotate(${(-s * 18).toFixed(1)})`
      );
    }

    // 4. Nubes en Parallax
    if (cloudsLeft && cloudsRight) {
      const cloudFade = clamp(1 - Math.abs(s - 0.32) * 2.2, 0.08, 0.36);
      cloudsLeft.style.opacity = cloudFade.toFixed(2);
      cloudsRight.style.opacity = cloudFade.toFixed(2);
      cloudsLeft.style.transform = `translate3d(${(-s * 220).toFixed(1)}px, ${(s * 60).toFixed(1)}px, 0)`;
      cloudsRight.style.transform = `translate3d(${(s * 220).toFixed(1)}px, ${(s * 45).toFixed(1)}px, 0)`;
    }

    // 5. Horizonte + Molinos Eólicos con profundidad 3D al inclinar celular/puntero
    if (horizonLayer) {
      const zoom = 0.94 + Math.sin(clamp(s, 0, 0.85) * Math.PI) * 0.22;
      const yShift = s > 0.62 ? (s - 0.62) * 95 : (0.35 - s) * 28;
      const hOpacity = clamp(1 - Math.max(0, s - 0.72) * 1.4, 0.45, 1);
      const tx = (-tilt.x * 18).toFixed(1);
      const rx = (tilt.y * 2.8).toFixed(2);
      horizonLayer.style.transform = `translate3d(${tx}px, ${yShift.toFixed(1)}px, 0) rotateX(${rx}deg) scale(${zoom.toFixed(3)})`;
      horizonLayer.style.opacity = hOpacity.toFixed(2);
    }

    const baseWindStep = Math.max(0.55, state.windSpeedKmh * 0.085);
    state.rotorAngle = (state.rotorAngle + baseWindStep + state.scrollVelocity * 0.38) % 360000;
    rotors.forEach((rotor) => {
      const mult = Number(rotor.getAttribute('data-speed')) || 1;
      rotor.setAttribute('transform', `rotate(${(state.rotorAngle * mult).toFixed(2)})`);
    });

    // 6. Ondas Oceánicas
    if (oceanLayer) {
      const oceanVis = clamp((s - 0.45) * 3.1, 0, 1) * clamp(1 - (s - 0.85) * 3.5, 0.35, 1);
      oceanLayer.style.opacity = oceanVis.toFixed(2);
      oceanLayer.style.transform = `translate3d(0, ${((1 - oceanVis) * 45).toFixed(1)}px, 0)`;
    }

    // 7. Parallax interno en portada
    if (heroImg && window.scrollY < window.innerHeight * 1.2) {
      heroImg.style.transform = `translate3d(0, ${(window.scrollY * 0.16).toFixed(1)}px, 0)`;
    }

    // 8. Barra de progreso + Tallo y Hoja cayendo suavemente con el viento
    if (progressFill) progressFill.style.width = `${(s * 100).toFixed(1)}%`;
    if (vinePath) {
      vinePath.style.strokeDashoffset = `${(vineLength * (1 - s)).toFixed(1)}`;
    }
    if (leafGroup) {
      const leafY = 16 + s * 228;
      const swayX = 32 + Math.sin(s * Math.PI * 3.5 + state.timeTick * 0.7) * 11;
      const leafRot = Math.cos(s * Math.PI * 3.5 + state.timeTick * 0.7) * 28 + state.scrollVelocity * 1.4;
      leafGroup.setAttribute(
        'transform',
        `translate(${swayX.toFixed(1)}, ${leafY.toFixed(1)}) rotate(${leafRot.toFixed(1)})`
      );
    }

    // 9. Escena 3D (Esfera planetaria + Terreno topográfico + Partículas + Toques interactivos)
    if (ctx && cw && ch) {
      ctx.clearRect(0, 0, cw, ch);
      draw3DGlobe(s);
      draw3DTerrainGrid(s);

      const windFactor = Math.max(0.65, state.windSpeedKmh / 14) + state.scrollVelocity * 0.12;
      const bioMode = clamp((s - 0.65) * 3, 0, 1);

      for (const p of particles) {
        if (bioMode > 0.4) {
          p.y -= p.speed * 0.52;
          p.x += Math.sin(p.y * 0.02) * 0.45;
          if (p.y < -10) {
            p.y = ch + 10;
            p.x = Math.random() * cw;
          }
          ctx.fillStyle = `rgba(52, 211, 153, ${(p.alpha * 1.35).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          p.x += p.speed * windFactor * 1.25;
          p.y += Math.sin(p.x * 0.008) * 0.2;
          if (p.x - p.len > cw) {
            p.x = -p.len;
            p.y = Math.random() * ch;
          }
          ctx.strokeStyle = `rgba(186, 230, 253, ${p.alpha.toFixed(2)})`;
          ctx.lineWidth = 1.15;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.len, p.y);
          ctx.stroke();
        }
      }

      drawTouchEffects();
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

/* =========================================================
   REVELADO SUAVE AL SCROLL
   ========================================================= */
let revealObserver = null;

function observeRevealElements() {
  if (!('IntersectionObserver' in window)) {
    document.querySelectorAll('.reveal-up').forEach((el) => el.classList.add('is-visible'));
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
  }
  document.querySelectorAll('.reveal-up:not(.is-visible)').forEach((el) => revealObserver.observe(el));
}

/* =========================================================
   RENDERIZADO EDITORIAL
   ========================================================= */
function renderEditionHeader() {
  const dateEl = document.getElementById('editionDate');
  if (!dateEl) return;
  dateEl.textContent = new Date().toLocaleDateString('es-PE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function renderTelemetry(telemetry) {
  if (!telemetry) return;
  const w = telemetry.currentWeather || {};
  const a = telemetry.currentAir || {};
  const weatherEl = document.getElementById('editionWeather');

  if (w.wind_speed_10m != null) state.windSpeedKmh = w.wind_speed_10m;

  const parts = ['Trujillo'];
  if (w.temperature_2m != null) parts.push(`${w.temperature_2m.toFixed(1)} °C`);
  if (w.wind_speed_10m != null) parts.push(`Viento ${w.wind_speed_10m.toFixed(1)} km/h`);
  const aqiText = describeAqiLabel(a.us_aqi);
  if (aqiText) parts.push(aqiText);

  if (weatherEl) weatherEl.textContent = parts.join(' · ');
}

function renderHeroStory() {
  if (!state.news.length) return;
  const hero =
    state.news.find((n) => (n.region === 'trujillo' || n.region === 'peru') && n.hasRealPhoto) ||
    state.news[0];
  state.heroStory = hero;

  const imgEl = document.getElementById('heroStoryImg');
  const badgesEl = document.getElementById('heroStoryBadges');
  const titleEl = document.getElementById('heroStoryTitle');
  const leadEl = document.getElementById('heroStoryLead');
  const metaEl = document.getElementById('heroStoryMeta');
  const srcLink = document.getElementById('heroSourceLink');
  const readBtn = document.getElementById('heroReadBtn');

  if (imgEl) {
    imgEl.src = hero.imageUrl;
    imgEl.alt = hero.title;
  }
  if (badgesEl) {
    const regionLabel = REGION_LABELS[hero.region] || 'Perú';
    const impactText = hero.impact === 'critico' ? 'Portada · Alto impacto' : 'Portada';
    badgesEl.innerHTML = `
      <span class="badge badge-${hero.impact || 'alto'}">${impactText}</span>
      <span class="badge badge-cat">${escapeHtml(regionLabel)}</span>
    `;
  }
  if (titleEl) titleEl.textContent = hero.title;
  if (leadEl) leadEl.textContent = hero.summary;
  if (metaEl) metaEl.textContent = `${hero.source} · ${formatRelativeDate(hero.publishedAt)}`;
  if (srcLink) srcLink.href = hero.url;
  if (readBtn) readBtn.setAttribute('data-open-article', hero.id);
}

function renderTicker() {
  const tickerEl = document.getElementById('breakingTicker');
  if (!tickerEl || !state.news.length) return;
  tickerEl.innerHTML = state.news
    .slice(0, 10)
    .map(
      (n) =>
        `<span style="margin-right:2.6rem;"><strong>${escapeHtml(n.source)}:</strong> ${escapeHtml(
          n.title
        )}</span>`
    )
    .join('');
}

function getFilteredNews() {
  const q = state.searchQuery.trim().toLowerCase();
  return state.news.filter((item) => {
    if (state.activeCategory === 'all' && !q && state.heroStory && item.id === state.heroStory.id) {
      return false;
    }
    const matchCat =
      state.activeCategory === 'all'
        ? true
        : state.activeCategory === 'trujillo'
        ? item.region === 'trujillo'
        : state.activeCategory === 'peru'
        ? item.region === 'peru' || item.region === 'trujillo'
        : state.activeCategory === 'latam'
        ? item.region === 'latam'
        : state.activeCategory === 'mundo'
        ? item.region === 'mundo'
        : item.category === state.activeCategory;
    if (!matchCat) return false;
    if (!q) return true;
    return `${item.title} ${item.summary} ${item.source} ${item.category} ${item.region || ''}`
      .toLowerCase()
      .includes(q);
  });
}

function renderEditorialMosaic() {
  const grid = document.getElementById('editorialMosaic');
  const loadMoreBtn = document.getElementById('loadMoreBtn');
  if (!grid) return;

  const filtered = getFilteredNews();
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">No hay noticias que coincidan con esa búsqueda.</div>`;
    if (loadMoreBtn) loadMoreBtn.hidden = true;
    return;
  }

  const visible = filtered.slice(0, state.visibleCount);
  grid.innerHTML = visible
    .map((item, idx) => {
      const impactLabel =
        item.impact === 'critico' ? 'Crítico' : item.impact === 'alto' ? 'Alto impacto' : 'Actualidad';
      const catLabel = REGION_LABELS[item.region] || CATEGORY_LABELS[item.category] || 'Ambiental';

      if (idx < 2) {
        return `
          <article class="story-card-featured reveal-up" data-open-article="${escapeHtml(item.id)}">
            <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <div class="story-featured-overlay"></div>
            <div class="story-featured-body">
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <span class="badge badge-${item.impact || 'relevante'}">${impactLabel}</span>
                <span class="badge badge-cat">${escapeHtml(catLabel)}</span>
              </div>
              <h3 class="story-featured-title">${escapeHtml(item.title)}</h3>
              <p class="story-featured-lead">${escapeHtml(item.summary)}</p>
              <div class="story-meta" style="border-top-color:rgba(255,255,255,0.18);color:#cfe9e5;">
                <span>${escapeHtml(item.source)}</span>
                <span>${formatRelativeDate(item.publishedAt)}</span>
              </div>
            </div>
          </article>
        `;
      }

      return `
        <article class="story-card reveal-up" data-open-article="${escapeHtml(item.id)}">
          <div class="story-thumb-wrap">
            <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title)}" loading="lazy" />
            <div class="story-thumb-badges">
              <span class="badge badge-${item.impact || 'relevante'}">${impactLabel}</span>
              <span class="badge badge-cat">${escapeHtml(catLabel)}</span>
            </div>
          </div>
          <div class="story-card-body">
            <div>
              <h3 class="story-title">${escapeHtml(item.title)}</h3>
              <p class="story-summary">${escapeHtml(item.summary)}</p>
            </div>
            <div>
              <div class="story-meta">
                <span>${escapeHtml(item.source)}</span>
                <span>${formatRelativeDate(item.publishedAt)}</span>
              </div>
              <div class="story-actions">
                <button type="button" class="card-btn" data-open-article="${escapeHtml(item.id)}">
                  Leer resumen
                </button>
                <a
                  href="${escapeHtml(item.url)}"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="card-btn card-btn-ext"
                  onclick="event.stopPropagation()"
                >
                  Fuente ↗
                </a>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  if (loadMoreBtn) {
    loadMoreBtn.hidden = visible.length >= filtered.length;
    loadMoreBtn.textContent = `Ver más noticias (${filtered.length - visible.length} más)`;
  }

  observeRevealElements();
}

function renderVideos() {
  const grid = document.getElementById('videosGrid');
  if (!grid || !state.videos.length) return;

  grid.innerHTML = state.videos
    .map(
      (v) => `
      <article class="video-card reveal-up" data-open-video="${escapeHtml(v.id)}">
        <div class="video-thumb">
          <img
            src="https://img.youtube.com/vi/${escapeHtml(v.youtubeId)}/hqdefault.jpg"
            alt="${escapeHtml(v.title)}"
            loading="lazy"
          />
          <div class="video-play-btn" aria-hidden="true">▶</div>
          <span class="video-duration">${escapeHtml(v.duration)}</span>
        </div>
        <div class="video-body">
          <span class="video-cat">${escapeHtml(v.category)}</span>
          <h3 class="video-title">${escapeHtml(v.title)}</h3>
          <div class="video-source">${escapeHtml(v.source)}</div>
        </div>
      </article>
    `
    )
    .join('');

  observeRevealElements();
}

function renderNasaEvents() {
  const grid = document.getElementById('nasaEventsGrid');
  const countLabel = document.getElementById('nasaCountLabel');
  if (!grid) return;

  if (countLabel) {
    countLabel.textContent = `${state.nasaEvents.length} eventos registrados`;
  }

  grid.innerHTML = state.nasaEvents
    .slice(0, 8)
    .map((ev) => {
      const catInfo = NASA_CATEGORY_ES[ev.categoryId] || {
        label: ev.categoryTitle || 'Evento Natural',
        icon: '🌍',
      };
      const coordText =
        Array.isArray(ev.coordinates) && ev.coordinates.length >= 2
          ? `${Number(ev.coordinates[1]).toFixed(2)}°, ${Number(ev.coordinates[0]).toFixed(2)}°`
          : 'Ubicación satelital';

      return `
        <article class="nasa-card reveal-up">
          <div>
            <span class="nasa-cat">${catInfo.icon} ${escapeHtml(catInfo.label)}</span>
            <h3 class="nasa-title">${escapeHtml(ev.title)}</h3>
            <div class="nasa-coords">${coordText}</div>
          </div>
          <div class="nasa-footer">
            <span>${formatRelativeDate(ev.date)}</span>
            <a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener noreferrer" class="nasa-link">
              Ver reporte ↗
            </a>
          </div>
        </article>
      `;
    })
    .join('');

  observeRevealElements();
}

function renderOfficialLinks() {
  const listEl = document.getElementById('officialLinksList');
  if (!listEl) return;
  listEl.innerHTML = state.officialLinks
    .map((link, idx) => {
      const shortName = link.name.split('—')[0].trim();
      const dot = idx < state.officialLinks.length - 1 ? '<span class="biblio-dot">·</span>' : '';
      return `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(
        link.name
      )}">${escapeHtml(shortName)}</a>${dot}`;
    })
    .join('');
}

/* =========================================================
   MODALES Y QR
   ========================================================= */
function openArticleModal(newsId) {
  const item = state.news.find((n) => n.id === newsId);
  if (!item) return;

  const modal = document.getElementById('articleModal');
  document.getElementById('articleImg').src = item.imageUrl;
  document.getElementById('articleImg').alt = item.title;
  document.getElementById('articleBadges').innerHTML = `
    <span class="badge badge-${item.impact || 'relevante'}">${escapeHtml(item.impact || 'actualidad')}</span>
    <span class="badge badge-cat">${escapeHtml(CATEGORY_LABELS[item.category] || 'Ambiental')}</span>
  `;
  document.getElementById('articleTitle').textContent = item.title;
  document.getElementById('articleMeta').textContent = `${item.source} · ${formatRelativeDate(
    item.publishedAt
  )}`;

  const paragraphs =
    Array.isArray(item.paragraphs) && item.paragraphs.length ? item.paragraphs : [item.summary];
  document.getElementById('articleParagraphs').innerHTML = paragraphs
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join('');

  document.getElementById('articleEngAngle').textContent =
    item.engineeringAngle ||
    'Caso relevante para el análisis de impacto ambiental, mitigación y gestión sostenible.';
  document.getElementById('articleExternalLink').href = item.url;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeArticleModal() {
  document.getElementById('articleModal').hidden = true;
  document.body.style.overflow = '';
}

function openVideoModal(videoId) {
  const video = state.videos.find((v) => v.id === videoId);
  if (!video) return;

  const modal = document.getElementById('videoModal');
  document.getElementById('videoIframe').src = `https://www.youtube.com/embed/${encodeURIComponent(
    video.youtubeId
  )}?autoplay=1&rel=0`;
  document.getElementById('videoModalSource').textContent = `${video.category} · ${video.source}`;
  document.getElementById('videoModalTitle').textContent = video.title;
  document.getElementById('videoModalDesc').textContent = video.description;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeVideoModal() {
  const modal = document.getElementById('videoModal');
  document.getElementById('videoIframe').src = '';
  modal.hidden = true;
  document.body.style.overflow = '';
}

function getCleanPageUrl() {
  return window.location.href.split('#')[0];
}

function buildQrEndpoint(targetUrl, size = 360) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=12&color=04131c&bgcolor=ffffff&data=${encodeURIComponent(
    targetUrl
  )}`;
}

function updateQrImage() {
  const inlineImg = document.getElementById('qrInlineImage');
  if (inlineImg) inlineImg.src = buildQrEndpoint(getCleanPageUrl(), 360);
}

async function downloadQrPng() {
  const src = buildQrEndpoint(getCleanPageUrl(), 600);
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = 'EcoRadar-QR.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objUrl);
  } catch {
    window.open(src, '_blank', 'noopener,noreferrer');
  }
}

/* =========================================================
   CARGA DE DATOS EN TIEMPO REAL
   ========================================================= */
async function loadConsolidatedData() {
  const res = await fetch(`./data/eco-data.json?t=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  state.news = data.news || [];
  state.videos = data.videos || [];
  state.nasaEvents = data.nasaEvents || [];
  state.officialLinks = data.officialLinks || [];

  renderTelemetry(data.telemetry);
  renderHeroStory();
  renderTicker();
  renderEditorialMosaic();
  renderVideos();
  renderNasaEvents();
  renderOfficialLinks();
}

async function fetchLiveTrujilloTelemetry() {
  try {
    const weatherUrl =
      'https://api.open-meteo.com/v1/forecast?latitude=-8.1116&longitude=-79.0288&current=temperature_2m,wind_speed_10m&timezone=America%2FLima';
    const airUrl =
      'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-8.1116&longitude=-79.0288&current=us_aqi&timezone=America%2FLima';

    const [wRes, aRes] = await Promise.all([fetch(weatherUrl), fetch(airUrl)]);
    if (!wRes.ok || !aRes.ok) return;
    const [weather, air] = await Promise.all([wRes.json(), aRes.json()]);
    renderTelemetry({ currentWeather: weather.current, currentAir: air.current });
  } catch (err) {
    console.warn('Open-Meteo fallback:', err);
  }
}

async function fetchLiveNasaEonet() {
  try {
    const res = await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=12');
    if (!res.ok) return;
    const json = await res.json();
    if (!Array.isArray(json.events) || !json.events.length) return;

    state.nasaEvents = json.events.map((ev) => {
      const latestGeo = ev.geometry?.[ev.geometry.length - 1] || {};
      const cat = ev.categories?.[0] || { id: 'other', title: 'Evento Natural' };
      return {
        id: ev.id,
        title: ev.title,
        categoryId: cat.id,
        categoryTitle: cat.title,
        date: latestGeo.date || new Date().toISOString(),
        coordinates: Array.isArray(latestGeo.coordinates) ? latestGeo.coordinates : null,
        url: ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/',
      };
    });
    renderNasaEvents();
  } catch (err) {
    console.warn('NASA EONET fallback:', err);
  }
}

function bindEvents() {
  document.getElementById('categoryFilterBar')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-category]');
    if (!btn) return;
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeCategory = btn.getAttribute('data-category') || 'all';
    state.visibleCount = 11;
    renderEditorialMosaic();
  });

  document.getElementById('newsSearchInput')?.addEventListener('input', (e) => {
    state.searchQuery = e.target.value || '';
    state.visibleCount = 11;
    renderEditorialMosaic();
  });

  document.getElementById('loadMoreBtn')?.addEventListener('click', () => {
    state.visibleCount += 9;
    renderEditorialMosaic();
  });

  document.addEventListener('click', (e) => {
    const articleEl = e.target.closest('[data-open-article]');
    if (articleEl && !e.target.closest('a')) {
      openArticleModal(articleEl.getAttribute('data-open-article'));
      return;
    }
    const videoEl = e.target.closest('[data-open-video]');
    if (videoEl) {
      openVideoModal(videoEl.getAttribute('data-open-video'));
    }
  });

  document.getElementById('closeArticleModal')?.addEventListener('click', closeArticleModal);
  document.getElementById('closeArticleBtn')?.addEventListener('click', closeArticleModal);
  document.getElementById('articleModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'articleModal') closeArticleModal();
  });

  document.getElementById('closeVideoModal')?.addEventListener('click', closeVideoModal);
  document.getElementById('videoModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'videoModal') closeVideoModal();
  });

  document.getElementById('downloadQrBtn')?.addEventListener('click', downloadQrPng);
  document.getElementById('copyUrlBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(getCleanPageUrl());
      btn.textContent = 'Enlace copiado';
      setTimeout(() => {
        btn.textContent = 'Copiar enlace';
      }, 1800);
    } catch {
      btn.textContent = 'Listo';
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeArticleModal();
      closeVideoModal();
    }
  });
}

async function fetchLiveRssUpdates() {
  const liveFeeds = [
    {
      name: 'Mongabay Latam · Perú',
      category: 'biodiversidad',
      region: 'peru',
      url: 'https://es.mongabay.com/tag/peru/feed/',
    },
    {
      name: 'Mongabay Latam',
      category: 'latam',
      region: 'latam',
      url: 'https://es.mongabay.com/feed/',
    },
  ];

  try {
    const results = await Promise.allSettled(
      liveFeeds.map(async (feed) => {
        const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}`;
        const res = await fetch(apiUrl);
        if (!res.ok) return [];
        const json = await res.json();
        if (json.status !== 'ok' || !Array.isArray(json.items)) return [];

        return json.items.slice(0, 6).map((item, i) => {
          const cleanText = String(item.description || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
          const summary =
            cleanText.length > 230 ? cleanText.slice(0, 227).trimEnd() + '…' : cleanText || item.title;
          const img = item.thumbnail || item.enclosure?.link || '';
          const validImg = /^https?:\/\//i.test(img) ? img : null;
          return {
            id: `live-${feed.region}-${i}-${Date.now().toString(36)}`,
            title: item.title,
            summary,
            paragraphs: [
              summary,
              `Nota actualizada en tiempo real desde ${feed.name}. Puedes abrir el enlace original para consultar cifras completas y material multimedia.`,
            ],
            engineeringAngle:
              'Actualidad ambiental verificada de interés para la evaluación de impacto, gestión de riesgos y sostenibilidad.',
            url: item.link,
            source: feed.name,
            imageUrl:
              validImg ||
              'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80',
            hasRealPhoto: Boolean(validImg),
            region: feed.region,
            category: feed.category,
            impact: /emergencia|crisis|niño|niña|incendio|sequía|extremo|alerta/i.test(item.title)
              ? 'critico'
              : 'alto',
            publishedAt: item.pubDate
              ? new Date(item.pubDate.replace(' ', 'T') + 'Z').toISOString()
              : new Date().toISOString(),
          };
        });
      })
    );

    const freshItems = [];
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value.length) freshItems.push(...r.value);
    }
    if (!freshItems.length) return;

    const existingKeys = new Set(state.news.map((n) => n.title.toLowerCase().slice(0, 58)));
    const newUnique = freshItems.filter((item) => !existingKeys.has(item.title.toLowerCase().slice(0, 58)));
    if (!newUnique.length) return;

    const regionRank = { trujillo: 4, peru: 3, latam: 2, mundo: 1 };
    state.news = [...newUnique, ...state.news].sort(
      (a, b) => (regionRank[b.region] || 1) - (regionRank[a.region] || 1)
    );
    renderHeroStory();
    renderTicker();
    renderEditorialMosaic();
  } catch (err) {
    console.warn('Live RSS fallback to eco-data.json:', err);
  }
}

async function init() {
  renderEditionHeader();
  startPlanetaryEngine();
  bindEvents();
  observeRevealElements();
  updateQrImage();

  try {
    await loadConsolidatedData();
  } catch (err) {
    console.error('Error cargando eco-data.json:', err);
  }

  fetchLiveTrujilloTelemetry();
  fetchLiveNasaEonet();
  fetchLiveRssUpdates();
}

init();
