const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const heatEl = document.getElementById('heat');

const input = {
  accelerate: false,
  brake: false,
  left: false,
  right: false,
  rotateLeft: false,
  rotateRight: false,
};

const world = {
  size: 2400,
  roadHalfWidth: 70,
  roadLines: [-720, -240, 240, 720],
  crossLines: [-700, -250, 200, 650],
  blocks: [],
  pickups: [],
  police: [],
  scenery: [],
};

const player = {
  x: -500,
  y: -350,
  angle: Math.PI / 2,
  speed: 0,
  maxSpeed: 340,
  score: 0,
  heat: 0,
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function setupWorld() {
  for (let gx = -2; gx <= 2; gx++) {
    for (let gy = -2; gy <= 2; gy++) {
      const centerX = gx * 480;
      const centerY = gy * 450;
      world.blocks.push({ x: centerX, y: centerY, w: 250, h: 230, color: `hsl(${120 + (gx + gy) * 12} 30% ${28 + ((gx - gy + 4) % 4) * 6}%)` });
      for (let i = 0; i < 4; i++) {
        world.scenery.push({
          x: centerX + rand(-165, 165),
          y: centerY + rand(-150, 150),
          type: Math.random() > 0.5 ? 'tree' : 'light',
        });
      }
    }
  }

  for (let i = 0; i < 9; i++) spawnPickup();
  for (let i = 0; i < 3; i++) spawnPolice();
}

function onRoad(x, y) {
  return world.roadLines.some(line => Math.abs(x - line) < world.roadHalfWidth) ||
    world.crossLines.some(line => Math.abs(y - line) < world.roadHalfWidth);
}

function randomRoadPoint() {
  if (Math.random() > 0.5) {
    return {
      x: world.roadLines[Math.floor(Math.random() * world.roadLines.length)] + rand(-20, 20),
      y: rand(-1100, 1100),
    };
  }
  return {
    x: rand(-1100, 1100),
    y: world.crossLines[Math.floor(Math.random() * world.crossLines.length)] + rand(-20, 20),
  };
}

function spawnPickup() {
  const p = randomRoadPoint();
  world.pickups.push({ x: p.x, y: p.y, bob: rand(0, Math.PI * 2) });
}

function spawnPolice() {
  const p = randomRoadPoint();
  world.police.push({ x: p.x, y: p.y, angle: rand(0, Math.PI * 2), speed: 90 + Math.random() * 40 });
}

function resize() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
}

function bindControls() {
  const map = {
    ArrowUp: 'accelerate',
    ArrowDown: 'brake',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    a: 'rotateLeft',
    d: 'rotateRight',
  };

  addEventListener('keydown', (event) => {
    const key = map[event.key];
    if (key) {
      input[key] = true;
      event.preventDefault();
    }
  });

  addEventListener('keyup', (event) => {
    const key = map[event.key];
    if (key) {
      input[key] = false;
      event.preventDefault();
    }
  });

  document.querySelectorAll('button[data-control]').forEach((button) => {
    const key = button.dataset.control;
    const setState = (value) => {
      input[key] = value;
      button.classList.toggle('active', value);
    };
    ['pointerdown', 'pointerenter'].forEach(type => button.addEventListener(type, (e) => {
      if (e.buttons === 1 || type === 'pointerdown') setState(true);
    }));
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(type => button.addEventListener(type, () => setState(false)));
  });
}

function update(dt) {
  const steerForce = 2.2;
  const rotationForce = 2.8;

  if (input.accelerate) player.speed += 220 * dt;
  if (input.brake) player.speed -= 260 * dt;
  player.speed *= input.accelerate ? 0.993 : 0.985;
  player.speed = Math.max(-110, Math.min(player.maxSpeed, player.speed));

  if (Math.abs(player.speed) > 10) {
    if (input.left) player.angle -= steerForce * dt * (0.4 + Math.abs(player.speed) / player.maxSpeed);
    if (input.right) player.angle += steerForce * dt * (0.4 + Math.abs(player.speed) / player.maxSpeed);
  }

  if (input.rotateLeft) player.angle -= rotationForce * dt;
  if (input.rotateRight) player.angle += rotationForce * dt;

  player.x += Math.cos(player.angle) * player.speed * dt;
  player.y += Math.sin(player.angle) * player.speed * dt;

  player.x = Math.max(-1120, Math.min(1120, player.x));
  player.y = Math.max(-1120, Math.min(1120, player.y));

  const offRoad = !onRoad(player.x, player.y);
  if (offRoad) {
    player.speed *= 0.965;
    player.heat = Math.min(100, player.heat + 8 * dt);
  } else {
    player.heat = Math.max(0, player.heat - 7 * dt);
  }

  for (const pickup of world.pickups) pickup.bob += dt * 2;

  world.pickups = world.pickups.filter((pickup) => {
    const dx = pickup.x - player.x;
    const dy = pickup.y - player.y;
    if (dx * dx + dy * dy < 70 * 70) {
      player.score += 100;
      player.heat = Math.min(100, player.heat + 10);
      spawnPickup();
      return false;
    }
    return true;
  });

  for (const police of world.police) {
    const dx = player.x - police.x;
    const dy = player.y - police.y;
    const targetAngle = Math.atan2(dy, dx);
    let diff = ((targetAngle - police.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    police.angle += diff * dt * 1.6;
    police.speed = 120 + player.heat * 1.5;
    police.x += Math.cos(police.angle) * police.speed * dt;
    police.y += Math.sin(police.angle) * police.speed * dt;

    if ((dx * dx + dy * dy) < 95 * 95) {
      player.speed *= 0.9;
      player.heat = Math.min(100, player.heat + 25 * dt);
    }
  }

  scoreEl.textContent = `Skor: ${player.score}`;
  heatEl.textContent = `Aranma: ${Math.round(player.heat)}`;
}

function project(wx, wy, height = 0) {
  const dx = wx - player.x;
  const dy = wy - player.y;
  const sin = Math.sin(-player.angle + Math.PI / 2);
  const cos = Math.cos(-player.angle + Math.PI / 2);
  const rx = dx * cos - dy * sin;
  const ry = dx * sin + dy * cos;
  const depth = ry + 320;
  const scale = 820 / Math.max(80, depth);
  return {
    visible: depth > 25,
    x: innerWidth / 2 + rx * scale,
    y: innerHeight * 0.74 - height * scale,
    scale,
    depth,
  };
}

function drawGround() {
  const sky = ctx.createLinearGradient(0, 0, 0, innerHeight);
  sky.addColorStop(0, '#163b68');
  sky.addColorStop(0.55, '#224f80');
  sky.addColorStop(0.56, '#202e39');
  sky.addColorStop(1, '#0a131c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, innerWidth, innerHeight);
}

function drawRoadGrid() {
  const segments = [];
  for (const x of world.roadLines) {
    segments.push({ x1: x - world.roadHalfWidth, y1: -1200, x2: x + world.roadHalfWidth, y2: 1200, type: 'road' });
    for (let y = -1200; y < 1200; y += 140) {
      segments.push({ x1: x, y1: y, x2: x, y2: y + 70, type: 'line' });
    }
  }
  for (const y of world.crossLines) {
    segments.push({ x1: -1200, y1: y - world.roadHalfWidth, x2: 1200, y2: y + world.roadHalfWidth, type: 'road' });
    for (let x = -1200; x < 1200; x += 140) {
      segments.push({ x1: x, y1: y, x2: x + 70, y2: y, type: 'line' });
    }
  }

  for (const segment of segments) {
    const a = project(segment.x1, segment.y1);
    const b = project(segment.x2, segment.y2);
    if (!a.visible && !b.visible) continue;
    ctx.strokeStyle = segment.type === 'road' ? '#2f3237' : '#ffe66d';
    ctx.lineWidth = Math.max(2, (a.scale + b.scale) * (segment.type === 'road' ? 55 : 6));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawBuilding(block) {
  const p = project(block.x, block.y, 0);
  if (!p.visible) return;
  const w = block.w * p.scale;
  const h = block.h * p.scale;
  const height = 180 * p.scale;
  ctx.fillStyle = block.color;
  ctx.fillRect(p.x - w / 2, p.y - h / 2 - height, w, h + height);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillRect(p.x - w / 2 + 22 + c * (w / 3.5), p.y - height + 12 + r * 28, 16, 16);
    }
  }
}

function drawScenery(item) {
  const p = project(item.x, item.y, 0);
  if (!p.visible) return;
  if (item.type === 'tree') {
    ctx.fillStyle = '#6b442a';
    ctx.fillRect(p.x - 4 * p.scale, p.y - 20 * p.scale, 8 * p.scale, 22 * p.scale);
    ctx.beginPath();
    ctx.fillStyle = '#22c55e';
    ctx.arc(p.x, p.y - 28 * p.scale, 18 * p.scale, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#b8c4d4';
    ctx.fillRect(p.x - 2 * p.scale, p.y - 35 * p.scale, 4 * p.scale, 35 * p.scale);
    ctx.fillStyle = '#ffe6a7';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 37 * p.scale, 8 * p.scale, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickup(item) {
  const p = project(item.x, item.y, 20 + Math.sin(item.bob) * 10);
  if (!p.visible) return;
  ctx.fillStyle = '#30d5ff';
  ctx.shadowColor = '#30d5ff';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13 * p.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawCar(x, y, angle, color, scaleBoost = 1) {
  const p = project(x, y, 0);
  if (!p.visible) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle - player.angle + Math.PI / 2);
  ctx.scale(p.scale * scaleBoost, p.scale * scaleBoost);
  ctx.fillStyle = color;
  ctx.fillRect(-24, -12, 48, 24);
  ctx.fillStyle = '#111827';
  ctx.fillRect(-10, -9, 20, 18);
  ctx.fillStyle = '#60a5fa';
  ctx.fillRect(10, -8, 10, 16);
  ctx.restore();
}

function render() {
  drawGround();
  drawRoadGrid();
  [...world.blocks].sort((a, b) => project(b.x, b.y).depth - project(a.x, a.y).depth).forEach(drawBuilding);
  [...world.scenery].sort((a, b) => project(b.x, b.y).depth - project(a.x, a.y).depth).forEach(drawScenery);
  [...world.pickups].sort((a, b) => project(b.x, b.y).depth - project(a.x, a.y).depth).forEach(drawPickup);
  [...world.police].sort((a, b) => project(b.x, b.y).depth - project(a.x, a.y).depth).forEach(police => drawCar(police.x, police.y, police.angle, '#ff4d6d', 0.95));
  drawCar(player.x, player.y, player.angle, '#30d5ff', 1.1);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '14px Inter, Arial';
  ctx.fillText('Klavye: ↑ ↓ ← → + A / D döndür', 18, innerHeight - 18);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

setupWorld();
resize();
bindControls();
addEventListener('resize', resize);
requestAnimationFrame(frame);
