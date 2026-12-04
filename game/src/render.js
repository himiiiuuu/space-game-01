// Canvas rendering: one job, draw the whole Kestrel system — starfield,
// star, orbits, planets, station, derelict, anomalies, belt, ship, effects
// and the minimap — from the live game state, nothing else.
import { GAME, PALETTE, SHIP } from './config.js';
import { allBodies, bodyPosition } from './world.js';

export function createCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

// Keep a body's labels on screen: clamp the anchor into the viewport.
function labelAnchor(sx, sy, r, w, h) {
  const x = Math.max(80, Math.min(w - 80, sx));
  const top = Math.max(16, sy - r - 10);
  const bottom = Math.min(h - 8, sy + r + 18);
  return { x, top, bottom };
}

function drawStarfield(ctx, world, cam, w, h, time) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, w, h);
  const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  grad.addColorStop(0, '#0a1338');
  grad.addColorStop(1, PALETTE.space);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  for (const layer of world.starfield) {
    for (const s of layer.stars) {
      const sx = (s.x - cam.x * layer.parallax) * cam.zoom + w / 2;
      const sy = (s.y - cam.y * layer.parallax) * cam.zoom + h / 2;
      if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.tw);
      ctx.globalAlpha = tw * (0.35 + layer.parallax * 0.6);
      ctx.fillStyle = '#cfe8ff';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * cam.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawStar(ctx, world, cam, w, h) {
  const sx = (world.star.x - cam.x) * cam.zoom + w / 2;
  const sy = (world.star.y - cam.y) * cam.zoom + h / 2;
  const r = world.star.radius * cam.zoom;
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 3.2);
  glow.addColorStop(0, 'rgba(255, 196, 110, 0.5)');
  glow.addColorStop(0.4, 'rgba(255, 150, 60, 0.14)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - r * 3.2, sy - r * 3.2, r * 6.4, r * 6.4);
  const body = ctx.createRadialGradient(sx - r * 0.25, sy - r * 0.25, r * 0.1, sx, sy, r);
  body.addColorStop(0, '#fff3c4');
  body.addColorStop(0.55, '#ffb454');
  body.addColorStop(1, '#e8641f');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `600 ${Math.max(11, 13 * cam.zoom)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('KESTREL', sx, sy + r + 20);
}

function drawOrbits(ctx, world, cam, w, h) {
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(w / 2 - cam.x * cam.zoom, h / 2 - cam.y * cam.zoom, p.orbitRadius * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Asteroid belt band.
  ctx.strokeStyle = 'rgba(200, 170, 120, 0.10)';
  ctx.lineWidth = 26 * cam.zoom;
  ctx.beginPath();
  ctx.arc(w / 2 - cam.x * cam.zoom, h / 2 - cam.y * cam.zoom, 1500 * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawPlanet(ctx, p, cam, w, h, time) {
  const sx = (p.x - cam.x) * cam.zoom + w / 2;
  const sy = (p.y - cam.y) * cam.zoom + h / 2;
  const r = p.size * cam.zoom;
  if (sx < -r - 80 || sx > w + r + 80 || sy < -r - 80 || sy > h + r + 80) return;
  // Lit side faces the star.
  const toStar = Math.atan2(-p.y, -p.x);
  const g = ctx.createRadialGradient(
    sx + Math.cos(toStar) * r * 0.5, sy + Math.sin(toStar) * r * 0.5, r * 0.1,
    sx, sy, r,
  );
  g.addColorStop(0, p.top);
  g.addColorStop(0.6, p.base);
  g.addColorStop(1, '#0a0d1c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fill();
  // Craters / surface marks.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  for (const c of p.craters) {
    const cx = sx + Math.cos(c.a) * r * c.r;
    const cy = sy + Math.sin(c.a) * r * c.r;
    ctx.beginPath();
    ctx.arc(cx, cy, r * c.s, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.kind === 'gas giant') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    for (const off of [-0.4, 0, 0.45]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + r * off, r * 0.98, r * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (p.kind === 'ocean') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.ellipse(sx, sy, r * 0.9, r * 0.45, -0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.depleted) {
    ctx.strokeStyle = 'rgba(255, 107, 107, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Label: name always, resource once surveyed.
  const la = labelAnchor(sx, sy, r, w, h);
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText(p.name.toUpperCase(), la.x, la.top);
  ctx.font = `${Math.max(10, 11 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = p.scanned ? PALETTE.accent : PALETTE.hudDim;
  ctx.fillText(p.scanned ? `${p.resource} · ${Math.max(0, Math.round(p.remaining))} cr` : 'unsurveyed', la.x, la.bottom);
}

function drawStation(ctx, s, cam, w, h) {
  const sx = (s.x - cam.x) * cam.zoom + w / 2;
  const sy = (s.y - cam.y) * cam.zoom + h / 2;
  const r = s.size * cam.zoom;
  if (sx < -r - 90 || sx > w + r + 90 || sy < -r - 90 || sy > h + r + 90) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(0.5);
  ctx.fillStyle = '#9fb8cc';
  ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillRect(-r * 0.4, -r * 0.9, r * 0.8, r * 1.8);
  ctx.fillStyle = '#e8f4ff';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const sla = labelAnchor(sx, sy, r, w, h);
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('WAYFARER REST', sla.x, sla.top);
  ctx.font = `${Math.max(10, 11 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.green;
  ctx.fillText('FUEL DEPOT', sla.x, sla.bottom);
}

function drawDerelict(ctx, d, cam, w, h, time) {
  const sx = (d.x - cam.x) * cam.zoom + w / 2;
  const sy = (d.y - cam.y) * cam.zoom + h / 2;
  const r = d.size * cam.zoom;
  if (sx < -r - 90 || sx > w + r + 90 || sy < -r - 90 || sy > h + r + 90) return;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-0.7 + Math.sin(time * 0.2) * 0.05);
  ctx.fillStyle = '#7a6a55';
  ctx.fillRect(-r, -r * 0.3, r * 2, r * 0.6);
  ctx.fillStyle = '#a89880';
  ctx.fillRect(-r * 0.5, -r * 0.55, r, r * 0.25);
  ctx.restore();
  if (!d.looted) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255, 180, 84, ${0.35 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, r + 10 + pulse * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const dla = labelAnchor(sx, sy, r, w, h);
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('SS HALCYON', dla.x, dla.top);
  ctx.font = `${Math.max(10, 11 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = d.scanned ? PALETTE.accent : PALETTE.hudDim;
  ctx.fillText(d.scanned ? (d.looted ? 'salvaged' : 'fuel cache aboard — dock') : 'derelict — scan me', dla.x, dla.bottom);
}

function drawAnomaly(ctx, a, world, cam, w, h, time) {
  const pos = bodyPosition(a, world.time);
  const sx = (pos.x - cam.x) * cam.zoom + w / 2;
  const sy = (pos.y - cam.y) * cam.zoom + h / 2;
  if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) return;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + a.pulse);
  if (!a.scanned) {
    // Unscanned: only a faint shimmer — the pilot has to notice it.
    ctx.strokeStyle = `rgba(201, 167, 255, ${0.12 + pulse * 0.18})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, 16 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(201, 167, 255, ${0.4 + pulse * 0.4})`;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', sx, sy + 5);
    return;
  }
  const color = a.reward === 'hazard' ? PALETTE.red : PALETTE.violet;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.55 + pulse * 0.4;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 22 + pulse * 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `600 ${Math.max(11, 12 * cam.zoom)}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.fillText(a.name.toUpperCase(), sx, sy - 32);
}

function drawAsteroids(ctx, world, cam, w, h) {
  ctx.fillStyle = '#8d7d68';
  for (const rock of world.asteroids) {
    const sx = (rock.x - cam.x) * cam.zoom + w / 2;
    const sy = (rock.y - cam.y) * cam.zoom + h / 2;
    if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    ctx.moveTo(-rock.radius, -rock.radius * 0.4);
    ctx.lineTo(-rock.radius * 0.3, -rock.radius);
    ctx.lineTo(rock.radius * 0.8, -rock.radius * 0.5);
    ctx.lineTo(rock.radius, rock.radius * 0.4);
    ctx.lineTo(0, rock.radius);
    ctx.lineTo(-rock.radius * 0.8, rock.radius * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawShip(ctx, ship, cam, w, h, time) {
  const sx = (ship.x - cam.x) * cam.zoom + w / 2;
  const sy = (ship.y - cam.y) * cam.zoom + h / 2;
  // Engine trail.
  for (const p of ship.trail) {
    const px = (p.x - cam.x) * cam.zoom + w / 2;
    const py = (p.y - cam.y) * cam.zoom + h / 2;
    ctx.globalAlpha = Math.max(0, p.life / 0.55) * 0.55;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(px, py, 3.5 * cam.zoom, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const blink = time < ship.invulnerableUntil && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle);
  if (blink) ctx.globalAlpha = 0.35;
  // Engine flame.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5;
    const fg = ctx.createLinearGradient(-14, 0, -14 - flick, 0);
    fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
    fg.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Tug silhouette: dart nose, wide cargo hull, twin pods.
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-14, -9);
  ctx.lineTo(-14, 9);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.fillRect(-12, -12, 10, 4);
  ctx.fillRect(-12, 8, 10, 4);
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawScanRing(ctx, progress, ship, cam, w, h, time) {
  const scan = progress.scan;
  if (!scan) return;
  const sx = (scan.body.x - cam.x) * cam.zoom + w / 2;
  const sy = (scan.body.y - cam.y) * cam.zoom + h / 2;
  const frac = scan.t / scan.total;
  const r = (scan.body.size + 14) * cam.zoom + frac * 46;
  ctx.strokeStyle = `rgba(94, 234, 255, ${0.9 - frac * 0.5})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(sx, sy, (scan.body.size + 14) * cam.zoom, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${Math.round(frac * 100)}%`, sx, sy - (scan.body.size + 52) * cam.zoom);
}

function drawNavLine(ctx, ship, target, cam, w, h) {
  if (!target) return;
  const sx = (ship.x - cam.x) * cam.zoom + w / 2;
  const sy = (ship.y - cam.y) * cam.zoom + h / 2;
  const tx = (target.x - cam.x) * cam.zoom + w / 2;
  const ty = (target.y - cam.y) * cam.zoom + h / 2;
  ctx.strokeStyle = 'rgba(94, 234, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.setLineDash([]);
  const d = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${target.name} · ${d} km`, (sx + tx) / 2 + 10, (sy + ty) / 2 - 8);
}

function drawMinimap(ctx, world, ship, w, h) {
  const size = 150;
  const x0 = w - size - 16;
  const y0 = 16;
  const scale = size / (GAME.worldRadius * 2);
  ctx.fillStyle = 'rgba(6, 14, 34, 0.8)';
  ctx.strokeStyle = 'rgba(94, 234, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0, y0, size, size, 8);
  ctx.fill();
  ctx.stroke();
  const px = (wx) => x0 + size / 2 + wx * scale;
  const py = (wy) => y0 + size / 2 + wy * scale;
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(px(0), py(0), 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of world.planets) {
    const pos = bodyPosition(p, world.time);
    ctx.fillStyle = p.scanned ? p.top : '#5a7285';
    ctx.beginPath();
    ctx.arc(px(pos.x), py(pos.y), p.kind === 'gas giant' ? 5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.green;
  const st = bodyPosition(world.station, world.time);
  ctx.fillRect(px(st.x) - 2, py(st.y) - 2, 4, 4);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KESTREL CHART', x0 + 6, y0 + size - 7);
}

export function render(ctx, state) {
  const { world, ship, progress, cam, time, target } = state;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  cam.x += (ship.x - cam.x) * 0.08;
  cam.y += (ship.y - cam.y) * 0.08;
  drawStarfield(ctx, world, cam, w, h, time);
  drawOrbits(ctx, world, cam, w, h);
  drawStar(ctx, world, cam, w, h);
  drawAsteroids(ctx, world, cam, w, h);
  for (const p of world.planets) {
    const pos = bodyPosition(p, world.time);
    drawPlanet(ctx, { ...p, x: pos.x, y: pos.y }, cam, w, h, time);
  }
  const st = bodyPosition(world.station, world.time);
  drawStation(ctx, { ...world.station, x: st.x, y: st.y }, cam, w, h);
  const dl = bodyPosition(world.derelict, world.time);
  drawDerelict(ctx, { ...world.derelict, x: dl.x, y: dl.y }, cam, w, h, time);
  for (const a of world.anomalies) drawAnomaly(ctx, a, world, cam, w, h, time);
  drawNavLine(ctx, ship, target, cam, w, h);
  drawShip(ctx, ship, cam, w, h, time);
  drawScanRing(ctx, progress, ship, cam, w, h, time);
  drawMinimap(ctx, world, ship, w, h);
}
