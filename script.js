const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const colorPicker = document.getElementById('colorPicker');
const particleColorPicker = document.getElementById('particleColorPicker');
const brushSelect = document.getElementById('brushSelect');
const particleCount = document.getElementById('particleCount');
const particleCountValue = document.getElementById('particleCountValue');
const motionSelect = document.getElementById('motionSelect');
const resetButton = document.getElementById('resetButton');
const respawnButton = document.getElementById('respawnButton');

let width = 0;
let height = 0;
let time = 0;
let particles = [];
let hearts = [];
let sparks = [];
let forming = false;
let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let config = {
  heartColor: '#00ff4a',
  particleColor: '#00fff0',
  count: 10000,
  brush: 'glow',
  motion: 'drift'
};
// global speed scaling (1.0 = 100%). Use 0.8 for 80% speed.
const SPEED_SCALE = 0.8;
// Sparks / fireworks settings
const SPARK_COUNT = 36;
const SPARK_SPEED = 18.0;
const SPARK_GRAVITY = 0.18;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  pointer.x = width / 2;
  pointer.y = height / 2;
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  canvas.style.width = width + 'px';
  canvas.style.height = height + 'px';
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function heartPath(t) {
  const x = 16 * Math.pow(Math.sin(t), 3);
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return { x, y };
}

function buildHeart(centerX, centerY, scale) {
  const points = [];
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const p = heartPath(t);
    points.push({ x: centerX + p.x * scale, y: centerY - p.y * scale });
  }
  return points;
}

function createParticles(count) {
  const targetCount = Math.min(count, 10000);
  config.count = targetCount;
  particleCount.value = targetCount;
  updateCountDisplay();

  particles = [];
  hearts = [];

  for (let i = 0; i < targetCount; i++) {
    particles.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 36.0 * SPEED_SCALE,
      vy: (Math.random() - 0.5) * 36.0 * SPEED_SCALE,
      targetX: null,
      targetY: null,
      radius: 0.4 + Math.random() * 1.2,
      alpha: 0.08 + Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
      noise: Math.random() * 1000
    });
  }
}

function overlayFade() {
  ctx.fillStyle = 'rgba(5, 8, 10, 0.16)';
  ctx.fillRect(0, 0, width, height);
}

function drawHearts() {
  if (!hearts.length) return;
  hearts.forEach((heart) => {
    const age = Date.now() - (heart.createdAt || 0);
    const fade = Math.max(0, 1 - age / (heart.life || 5000));

    ctx.save();
    ctx.strokeStyle = config.heartColor;
    ctx.lineWidth = 1.4;
    ctx.shadowBlur = config.brush === 'glow' ? 20 : 8;
    ctx.shadowColor = config.heartColor;
    ctx.globalAlpha = 0.48 * fade;

    ctx.beginPath();
    heart.points.forEach((p, idx) => {
      const wobble = Math.sin(idx * 0.15 + time * 2.4) * 0.8;
      const x = p.x + wobble;
      const y = p.y + Math.cos(idx * 0.18 + time * 1.9) * 0.8;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  });
}

function assignTargets() {
  const allPoints = hearts.flatMap((heart) => heart.points);
  if (!allPoints.length) {
    particles.forEach((particle) => {
      particle.targetX = null;
      particle.targetY = null;
    });
    return;
  }

  particles.forEach((particle, index) => {
    const target = allPoints[index % allPoints.length];
    particle.targetX = target.x;
    particle.targetY = target.y;
  });
}

function drawParticles() {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  particles.forEach((particle) => {
    const noiseX = Math.sin(particle.noise + time * 0.8) * 1.2;
    const noiseY = Math.cos(particle.noise + time * 0.9) * 1.1;

    const attractX = pointer.x;
    const attractY = pointer.y;
    const attractForce = 0.012 * SPEED_SCALE;
    const ax = (attractX - particle.x) * attractForce;
    const ay = (attractY - particle.y) * attractForce;

    if (forming && particle.targetX !== null) {
      const dx = particle.targetX - particle.x;
      const dy = particle.targetY - particle.y;
      particle.vx += dx * 0.12 * SPEED_SCALE + noiseX * 0.02 * SPEED_SCALE + ax * 1.4 * SPEED_SCALE;
      particle.vy += dy * 0.12 * SPEED_SCALE + noiseY * 0.02 * SPEED_SCALE + ay * 1.4 * SPEED_SCALE;
      particle.vx *= 0.5;
      particle.vy *= 0.5;
    } else {
      particle.vx += (Math.random() - 0.5) * 1.6 * SPEED_SCALE + noiseX * 0.25 * SPEED_SCALE + ax * 1.0 * SPEED_SCALE;
      particle.vy += (Math.random() - 0.5) * 1.6 * SPEED_SCALE + noiseY * 0.25 * SPEED_SCALE + ay * 1.0 * SPEED_SCALE;
      particle.vx *= 0.45;
      particle.vy *= 0.45;
    }

    particle.x += particle.vx;
    particle.y += particle.vy;

    if (!forming) {
      if (particle.x < 0) particle.x = width;
      if (particle.x > width) particle.x = 0;
      if (particle.y < 0) particle.y = height;
      if (particle.y > height) particle.y = 0;
    }

    const radius = forming ? particle.radius * 0.8 : particle.radius * 0.55;
    const alpha = forming ? Math.min(1, particle.alpha + 0.03) : Math.max(0.08, particle.alpha - 0.003);

    ctx.beginPath();
    ctx.fillStyle = `${hexToRgba(config.particleColor, alpha)}`;
    ctx.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
    ctx.fill();

    if (forming && Math.random() > 0.9) {
      ctx.strokeStyle = `${hexToRgba(config.particleColor, alpha * 0.2)}`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(particle.x, particle.y);
      ctx.lineTo(particle.x + (Math.random() - 0.5) * 10, particle.y + (Math.random() - 0.5) * 10);
      ctx.stroke();
    }
  });

  ctx.restore();
}

function createSparks(x, y, color) {
  const baseColor = color || config.particleColor;
  const now = Date.now();
  for (let i = 0; i < SPARK_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (Math.random() * 0.8 + 0.6) * SPARK_SPEED * SPEED_SCALE;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius: 1 + Math.random() * 2.6,
      alpha: 0.9,
      createdAt: now,
      life: 900 + Math.random() * 700,
      color: baseColor
    });
  }
}

function drawSparks() {
  if (!sparks.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  sparks.forEach((s) => {
    const age = Date.now() - s.createdAt;
    const t = age / s.life;
    // integrate
    s.vy += SPARK_GRAVITY * SPEED_SCALE;
    s.vx *= 0.995;
    s.vy *= 0.995;
    s.x += s.vx;
    s.y += s.vy;

    const alpha = Math.max(0, s.alpha * (1 - t));
    ctx.fillStyle = hexToRgba(s.color, alpha);
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(0.2, s.radius * (1 - t)), 0, Math.PI * 2);
    ctx.fill();

    // small streak
    if (Math.random() > 0.7) {
      ctx.strokeStyle = hexToRgba(s.color, alpha * 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 0.5, s.y - s.vy * 0.5);
      ctx.stroke();
    }
  });
  // remove expired
  const now = Date.now();
  sparks = sparks.filter((s) => now - s.createdAt < s.life && s.alpha > 0.02);
  ctx.restore();
}

function render() {
  overlayFade();
  drawParticles();
  // remove expired hearts (5s life) and reassign targets if changed
  const now = Date.now();
  const prevLen = hearts.length;
  hearts = hearts.filter((h) => now - (h.createdAt || 0) < (h.life || 5000));
  if (hearts.length !== prevLen) assignTargets();
  drawHearts();
  drawSparks();

  time += 0.12 * SPEED_SCALE;
  requestAnimationFrame(render);
}

function numberWithCommas(value) {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function updateCountDisplay() {
  particleCountValue.textContent = numberWithCommas(config.count);
}

function hexToRgba(hex, alpha) {
  const parsed = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!parsed) return `rgba(0,255,120,${alpha})`;
  const r = parseInt(parsed[1], 16);
  const g = parseInt(parsed[2], 16);
  const b = parseInt(parsed[3], 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function syncConfig() {
  config.heartColor = colorPicker.value;
  config.particleColor = particleColorPicker.value;
  config.brush = brushSelect.value;
  config.count = Number(particleCount.value);
  config.motion = motionSelect.value;
  createParticles(config.count);
}

function createHeartAt(x, y) {
  const scale = Math.min(width, height) * 0.025;
  hearts.push({ x, y, points: buildHeart(x, y, scale), createdAt: Date.now(), life: 5000 });
  assignTargets();
}

function startHeart(x, y) {
  forming = true;
  createHeartAt(x, y);
}

function stopHeart() {
  forming = false;
  particles.forEach((particle) => {
    particle.targetX = null;
    particle.targetY = null;
  });
}

canvas.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' || event.pointerType === 'touch') {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (forming) {
      buildHeart(pointer.x, pointer.y, Math.min(width, height) * 0.025);
      assignTargets();
    }
  }
});

canvas.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' || event.pointerType === 'touch') {
    startHeart(event.clientX, event.clientY);
    createSparks(event.clientX, event.clientY);
  }
});

canvas.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'mouse' || event.pointerType === 'touch') {
    stopHeart();
  }
});

canvas.addEventListener('pointerleave', stopHeart);
canvas.addEventListener('pointercancel', stopHeart);

resetButton.addEventListener('click', () => {
  hearts = [];
  stopHeart();
});

respawnButton.addEventListener('click', () => {
  createParticles(config.count);
});

colorPicker.addEventListener('input', syncConfig);
brushSelect.addEventListener('change', syncConfig);
particleCount.addEventListener('input', syncConfig);
motionSelect.addEventListener('change', syncConfig);
window.addEventListener('resize', resize);

// Toggle controls panel collapse
const toggleBtn = document.getElementById('toggleControls');
const uiPanel = document.querySelector('.ui-panel');
if (toggleBtn && uiPanel) {
  function setAria(pressed) {
    toggleBtn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
  }
  toggleBtn.addEventListener('click', () => {
    uiPanel.classList.toggle('collapsed');
    const pressed = uiPanel.classList.contains('collapsed');
    setAria(pressed);
  });
  toggleBtn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleBtn.click();
    }
  });
}

resize();
createParticles(config.count);
render();
