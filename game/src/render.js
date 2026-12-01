// Emberfall Vale — the painter. One canvas, all procedural art: the island,
// its ember pines and lava vents, the wraiths and wolves, Asha herself, the
// night darkness with holes of firelight punched through it, and the HUD in
// the same burnt-orange art as the world. No image ever leaves this file.

import { DAY, FIRE, PALETTE, VIEW, WORLD } from './config.js';
import { darkness, isAshfall, isNight, timeOfDay } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const ITEM_LABEL = { wood: 'Emberwood', stone: 'Stone', berry: 'Berry', shard: 'Ember shard' };
const ITEM_COLOR = { wood: '#ffb347', stone: '#c9c2b4', berry: '#ff5d73', shard: '#ff6a1f' };

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hexA, hexB, t) {
  const a = hexRgb(hexA);
  const b = hexRgb(hexB);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lctx = light.getContext('2d');

  function cameraFor(player) {
    const x = Math.min(
      WORLD.width - VIEW.width,
      Math.max(0, player.x - VIEW.width / 2),
    );
    const y = Math.min(
      WORLD.height - VIEW.height,
      Math.max(0, player.y - VIEW.height / 2),
    );
    return { x, y };
  }

  function drawGround(cam, dark) {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, mix('#8a6a42', '#3a2c44', dark));
    g.addColorStop(1, mix('#6b4e2e', '#241c2e', dark));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Volcano crater, far north of the island.
    const cx = WORLD.width / 2 - cam.x;
    const cy = 170 - cam.y;
    if (cy > -320 && cy < VIEW.height + 320) {
      ctx.fillStyle = mix('#3d2c22', '#1c1420', dark);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 250, 120, 0, 0, Math.PI * 2);
      ctx.fill();
      const lava = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120);
      lava.addColorStop(0, '#ffd23e');
      lava.addColorStop(0.5, '#ff6a1f');
      lava.addColorStop(1, 'rgba(255,106,31,0)');
      ctx.globalAlpha = 0.9 - dark * 0.3;
      ctx.fillStyle = lava;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 118, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawSpeckles(state, cam, dark) {
    for (const s of state.speckles) {
      const x = s.x - cam.x;
      const y = s.y - cam.y;
      if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
      ctx.fillStyle = s.tone < 0.45
        ? mix('#5d7a3a', '#2c3a2e', dark)
        : s.tone < 0.8
          ? mix('#8d8578', '#4a4450', dark)
          : mix('#a8875e', '#5c4a3e', dark);
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawNode(n, cam, dark, time) {
    const x = n.x - cam.x;
    const y = n.y - cam.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const gone = n.amount <= 0;
    ctx.save();
    ctx.globalAlpha = gone ? 0.35 : 1;
    const sway = Math.sin(time * 1.4 + n.sway) * 2;
    if (n.kind === 'tree') {
      ctx.fillStyle = mix(PALETTE.treeTrunk, '#2a1a12', dark);
      ctx.fillRect(x - 4 * n.size, y - 26 * n.size, 8 * n.size, 28 * n.size);
      ctx.fillStyle = mix(PALETTE.treeTop, '#1c3324', dark);
      ctx.beginPath();
      ctx.moveTo(x + sway - 26 * n.size, y - 22 * n.size);
      ctx.lineTo(x + sway, y - 78 * n.size);
      ctx.lineTo(x + sway + 26 * n.size, y - 22 * n.size);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.treeEmber, '#b34a12', dark);
      for (let i = 0; i < 4; i += 1) {
        ctx.beginPath();
        ctx.arc(x + sway + (i - 1.5) * 11 * n.size, y - (30 + (i % 2) * 16) * n.size, 3.4 * n.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (n.kind === 'rock') {
      ctx.fillStyle = mix(PALETTE.rockDark, '#3a3630', dark);
      ctx.beginPath();
      ctx.ellipse(x, y + 4, 26 * n.size, 14 * n.size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.rock, '#55504a', dark);
      ctx.beginPath();
      ctx.moveTo(x - 22 * n.size, y + 2);
      ctx.lineTo(x - 8 * n.size, y - 26 * n.size);
      ctx.lineTo(x + 14 * n.size, y - 20 * n.size);
      ctx.lineTo(x + 22 * n.size, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (n.kind === 'bush') {
      ctx.fillStyle = mix('#3f6b2f', '#243d20', dark);
      ctx.beginPath();
      ctx.arc(x - 12 * n.size, y - 6, 13 * n.size, 0, Math.PI * 2);
      ctx.arc(x + 10 * n.size, y - 8, 14 * n.size, 0, Math.PI * 2);
      ctx.arc(x, y - 16, 13 * n.size, 0, Math.PI * 2);
      ctx.fill();
      if (!gone) {
        ctx.fillStyle = mix(PALETTE.berry, '#8f1f30', dark);
        for (let i = 0; i < 5; i += 1) {
          ctx.beginPath();
          ctx.arc(x - 16 * n.size + i * 8 * n.size, y - (8 + (i % 2) * 8), 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      // Ember vent: a glowing crack in the ash.
      ctx.strokeStyle = mix(PALETTE.lava, '#a83c10', dark);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 18 * n.size, y + 4);
      ctx.lineTo(x - 4 * n.size, y - 4);
      ctx.lineTo(x + 8 * n.size, y + 2);
      ctx.lineTo(x + 20 * n.size, y - 6);
      ctx.stroke();
      if (!gone) {
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.arc(x, y - 8, 5 + Math.sin(time * 5 + n.sway) * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    if (gone) {
      ctx.fillStyle = 'rgba(255,233,196,0.55)';
      ctx.font = '12px ' + 'Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('regrows at dawn', x, y + 22);
    }
  }

  function drawStructure(s, cam, dark, time) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -200 || x > VIEW.width + 200 || y < -200 || y > VIEW.height + 200) return;
    if (s.kind === 'campfire') {
      ctx.fillStyle = mix(PALETTE.rockDark, '#332e28', dark);
      ctx.beginPath();
      ctx.ellipse(x, y + 8, 34, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mix('#5a3a22', '#33241a', dark);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 22, y + 4);
      ctx.lineTo(x + 22, y - 2);
      ctx.moveTo(x - 20, y - 2);
      ctx.lineTo(x + 20, y + 6);
      ctx.stroke();
      const flick = 1 + Math.sin(time * 9 + s.born) * 0.14 + Math.sin(time * 23) * 0.08;
      const flame = ctx.createRadialGradient(x, y - 12, 2, x, y - 12, 34 * flick);
      flame.addColorStop(0, '#fff3a0');
      flame.addColorStop(0.45, '#ff8c2e');
      flame.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(x, y - 14, 20 * flick, 30 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Ember shelter: a lean-to of crossed emberwood and stone.
      ctx.fillStyle = mix('#6b4a2a', '#3e2c1e', dark);
      ctx.beginPath();
      ctx.moveTo(x - 46, y + 16);
      ctx.lineTo(x, y - 44);
      ctx.lineTo(x + 46, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mix('#8a6a42', '#4a3826', dark);
      ctx.beginPath();
      ctx.moveTo(x - 38, y + 16);
      ctx.lineTo(x, y - 32);
      ctx.lineTo(x + 38, y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = mix(PALETTE.rock, '#55504a', dark);
      ctx.beginPath();
      ctx.arc(x - 40, y + 12, 7, 0, Math.PI * 2);
      ctx.arc(x + 40, y + 12, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mix('#ffd27a', '#a8843a', dark);
      ctx.font = 'bold 13px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SHELTER — rest here', x, y + 34);
    }
  }

  function drawEnemy(e, cam, dark, time) {
    const x = e.x - cam.x;
    const y = e.y - cam.y;
    if (x < -80 || x > VIEW.width + 80 || y < -80 || y > VIEW.height + 80) return;
    const bob = Math.sin(e.bob) * 3;
    if (e.kind === 'wraith') {
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : mix(PALETTE.wraith, '#5a6a9a', dark * 0.4);
      ctx.beginPath();
      ctx.moveTo(x, y - 30 + bob);
      ctx.quadraticCurveTo(x + 20, y - 12 + bob, x + 12, y + 12 + bob);
      ctx.quadraticCurveTo(x + 5, y + 4 + bob, x, y + 12 + bob);
      ctx.quadraticCurveTo(x - 5, y + 4 + bob, x - 12, y + 12 + bob);
      ctx.quadraticCurveTo(x - 20, y - 12 + bob, x, y - 30 + bob);
      ctx.fill();
      ctx.fillStyle = '#0d1026';
      ctx.beginPath();
      ctx.arc(x - 6, y - 14 + bob, 3, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 14 + bob, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : mix(PALETTE.wolf, '#3e332a', dark * 0.4);
      ctx.beginPath();
      ctx.ellipse(x, y + bob * 0.4, 24, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 20, y - 8 + bob * 0.4, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x + 14, y - 16 + bob * 0.4);
      ctx.lineTo(x + 18, y - 26 + bob * 0.4);
      ctx.lineTo(x + 22, y - 16 + bob * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5340';
      ctx.beginPath();
      ctx.arc(x + 23, y - 10 + bob * 0.4, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(x - 18, y - 44 + bob, 36, 5);
      ctx.fillStyle = '#ff5340';
      ctx.fillRect(x - 18, y - 44 + bob, 36 * (e.hp / e.maxHp), 5);
    }
  }

  function drawPlayer(p, cam, time) {
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    const walk = p.moving ? Math.sin(p.steps) * 3 : 0;
    ctx.save();
    if (p.hurtTimer > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#3a2a1e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 2);
    ctx.lineTo(x - 5 + walk, y + 14);
    ctx.moveTo(x + 4, y + 2);
    ctx.lineTo(x + 5 - walk, y + 14);
    ctx.stroke();
    // Coat.
    ctx.fillStyle = PALETTE.playerCoat;
    ctx.beginPath();
    ctx.moveTo(x - 11, y + 4);
    ctx.lineTo(x - 9, y - 12);
    ctx.lineTo(x + 9, y - 12);
    ctx.lineTo(x + 11, y + 4);
    ctx.closePath();
    ctx.fill();
    // Head + cartographer's hat.
    ctx.fillStyle = PALETTE.playerSkin;
    ctx.beginPath();
    ctx.arc(x, y - 19, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a4a22';
    ctx.beginPath();
    ctx.arc(x, y - 24, 8, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(x - 12, y - 25, 24, 3);
    // Axe in hand when crafted, swinging on attack.
    if (p.hasAxe) {
      const swing = p.attackAnim > 0
        ? p.attackAngle + (0.22 - p.attackAnim) * -6
        : -0.7 * p.facing;
      const hx = x + Math.cos(swing) * 20;
      const hy = y - 4 + Math.sin(swing) * 20;
      ctx.strokeStyle = '#6b4a2a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 8 * p.facing, y - 2);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath();
      ctx.arc(hx, hy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Torch glow is painted by the lighting pass; the stick shows here.
    if (p.hasTorch) {
      ctx.strokeStyle = '#5a3a22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 10 * p.facing, y - 2);
      ctx.lineTo(x - 16 * p.facing, y - 16);
      ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(x - 16 * p.facing, y - 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Gather channel ring.
    if (p.gatherTarget && p.gatherProgress > 0) {
      ctx.strokeStyle = 'rgba(255,233,196,0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y - 30, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd27a';
      ctx.beginPath();
      ctx.arc(x, y - 30, 20, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffe9c4';
      ctx.font = '12px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('gathering…', x, y - 58);
    }
    // Attack arc flash.
    if (p.attackAnim > 0) {
      ctx.save();
      ctx.globalAlpha = p.attackAnim / 0.22 * 0.7;
      ctx.strokeStyle = '#ffe9c4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 4, 52, p.attackAngle - 0.9, p.attackAngle + 0.9);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(state, cam) {
    for (const pt of state.particles) {
      const x = pt.x - cam.x;
      const y = pt.y - cam.y;
      if (x < 0 || x > VIEW.width || y < 0 || y > VIEW.height) continue;
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(x, y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Pickup and damage numbers float above the dark: they are drawn after the
  // night lighting pass, with the creatures, so they never drown in it.
  function drawFloaters(state, cam) {
    ctx.font = 'bold 14px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      const x = f.x - cam.x;
      const y = f.y - cam.y;
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawNightLight(state, player, cam, dark, ashfall) {
    const cover = Math.min(0.92, dark * 0.85 + (ashfall ? 0.18 : 0));
    if (cover <= 0.02) return;
    lctx.clearRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(8, 8, 26, ${cover})`;
    lctx.fillRect(0, 0, VIEW.width, VIEW.height);
    lctx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r, strength) => {
      const g = lctx.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(x, y, r, 0, Math.PI * 2);
      lctx.fill();
    };
    punch(player.x - cam.x, player.y - cam.y, player.hasTorch ? 170 : 110, 0.85);
    for (const s of state.structures) {
      if (s.kind === 'campfire') punch(s.x - cam.x, s.y - cam.y, FIRE.lightRadius, 0.95);
      else punch(s.x - cam.x, s.y - cam.y, 130, 0.7);
    }
    ctx.drawImage(light, 0, 0);
  }

  function drawAshfall(state, cam, time) {
    if (!isAshfall(state)) return;
    ctx.fillStyle = 'rgba(200,190,175,0.5)';
    for (let i = 0; i < 130; i += 1) {
      const seed = i * 97.13;
      const x = ((seed * 1.7 + time * 26) % (VIEW.width + 40)) - 20;
      const y = ((seed * 2.3 + time * 55) % (VIEW.height + 40)) - 20;
      ctx.globalAlpha = 0.25 + (i % 5) * 0.08;
      ctx.beginPath();
      ctx.arc(x, y, 1.6 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ASHFALL — visibility down, warmth draining', VIEW.width / 2, 140);
  }

  function drawThreatArrows(state, player, cam) {
    // Danger before it arrives: arrows at the screen edge point at enemies
    // still off-screen, so the camera never hides a threat.
    for (const e of state.enemies) {
      const sx = e.x - cam.x;
      const sy = e.y - cam.y;
      if (sx > -20 && sx < VIEW.width + 20 && sy > -20 && sy < VIEW.height + 20) continue;
      const cx = Math.min(VIEW.width - 30, Math.max(30, sx));
      const cy = Math.min(VIEW.height - 30, Math.max(30, sy));
      const angle = Math.atan2(sy - (player.y - cam.y), sx - (player.x - cam.x));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = e.kind === 'wraith' ? '#b9c8ff' : '#ff5340';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffe9c4';
      ctx.font = '11px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.kind === 'wraith' ? 'wraith' : 'wolf', cx, cy + 22);
    }
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#3a2c22';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 12px Trebuchet MS, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHud(state, player, ui) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(14, 14, 300, 96);
    ctx.strokeStyle = 'rgba(255,210,122,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14.5, 14.5, 300, 96);
    bar(24, 24, 280, 18, player.health / 100, '#e5484d', `HEALTH ${Math.ceil(player.health)}`);
    bar(24, 48, 280, 18, player.hunger / 100, '#ff9f2e', `HUNGER ${Math.ceil(player.hunger)}  (Q: eat berry)`);
    bar(24, 72, 280, 18, player.warmth / 100, '#4db2ff', `WARMTH ${Math.ceil(player.warmth)}`);
    // Day + clock dial, top centre.
    const t = timeOfDay(state);
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, 44, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,122,0.5)';
    ctx.stroke();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(VIEW.width / 2, 44);
    ctx.lineTo(
      VIEW.width / 2 + Math.cos(-Math.PI / 2 + t * Math.PI * 2) * 24,
      44 + Math.sin(-Math.PI / 2 + t * Math.PI * 2) * 24,
    );
    ctx.stroke();
    ctx.fillStyle = isNight(state) ? '#b9c8ff' : '#ffd27a';
    ctx.beginPath();
    ctx.arc(VIEW.width / 2, 44, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${state.day} / ${DAY.totalDays}`, VIEW.width / 2, 96);
    ctx.font = '13px Trebuchet MS, sans-serif';
    ctx.fillText(isNight(state) ? 'NIGHT — stay by the fire' : isAshfall(state) ? 'ASHFALL' : 'DAYLIGHT — gather!', VIEW.width / 2, 114);
    // Inventory, top right.
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.fillRect(VIEW.width - 234, 14, 220, 124);
    ctx.strokeStyle = 'rgba(255,210,122,0.5)';
    ctx.strokeRect(VIEW.width - 233.5, 14.5, 220, 124);
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('PACK', VIEW.width - 222, 32);
    let iy = 50;
    for (const [item, count] of Object.entries(player.inventory)) {
      ctx.fillStyle = ITEM_COLOR[item];
      ctx.beginPath();
      ctx.arc(VIEW.width - 216, iy - 4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe9c4';
      ctx.font = '13px Trebuchet MS, sans-serif';
      ctx.fillText(`${ITEM_LABEL[item]}: ${count}`, VIEW.width - 204, iy);
      iy += 17;
    }
    ctx.fillStyle = '#c9a582';
    ctx.fillText(player.hasAxe ? 'Axe: yes  •  Torch: ' + (player.hasTorch ? 'yes' : 'no') : 'Axe: no — craft one!  Torch: ' + (player.hasTorch ? 'yes' : 'no'), VIEW.width - 222, 120);
    // Craft bar, bottom.
    const recipes = ui.recipes;
    const bw = 300;
    const totalW = recipes.length * bw + (recipes.length - 1) * 10;
    let bx = (VIEW.width - totalW) / 2;
    const by = VIEW.height - 64;
    recipes.forEach((r, i) => {
      const afford = ui.canAfford[i];
      ctx.fillStyle = afford ? 'rgba(40,28,16,0.85)' : 'rgba(20,14,10,0.6)';
      ctx.fillRect(bx, by, bw, 52);
      ctx.strokeStyle = afford ? '#ffd27a' : 'rgba(255,210,122,0.25)';
      ctx.strokeRect(bx + 0.5, by + 0.5, bw, 52);
      ctx.fillStyle = afford ? '#ffe9c4' : '#c9a582';
      ctx.font = 'bold 14px Trebuchet MS, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`[${r.key}] ${r.name}`, bx + 10, by + 20);
      ctx.font = '12px Trebuchet MS, sans-serif';
      const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
      ctx.fillText(cost, bx + 10, by + 40);
      bx += bw + 10;
    });
    // Objective line, bottom left above the craft bar.
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '13px Trebuchet MS, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(ui.objective, 16, VIEW.height - 76);
    // Toast, lifted clear of the objective line below it.
    if (ui.toast) {
      ctx.fillStyle = PALETTE.hudPanel;
      const tw = Math.min(560, ctx.measureText(ui.toast).width + 28);
      ctx.fillRect((VIEW.width - tw) / 2, VIEW.height - 152, tw, 30);
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 14px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ui.toast, VIEW.width / 2, VIEW.height - 132);
    }
    // Craft panel overlay.
    if (ui.craftOpen) {
      ctx.fillStyle = 'rgba(10,6,4,0.72)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.hudPanel;
      ctx.fillRect(VIEW.width / 2 - 320, 130, 640, 380);
      ctx.strokeStyle = '#ffd27a';
      ctx.strokeRect(VIEW.width / 2 - 319.5, 130.5, 640, 380);
      ctx.fillStyle = '#ffe9c4';
      ctx.font = 'bold 24px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ASHA’S WORKBENCH', VIEW.width / 2, 172);
      ctx.font = '14px Trebuchet MS, sans-serif';
      ctx.fillText('Every craft spends what the night may need. Choose well. (C to close)', VIEW.width / 2, 196);
      let ry = 226;
      recipes.forEach((r, i) => {
        ctx.textAlign = 'left';
        ctx.fillStyle = ui.canAfford[i] ? '#7ee081' : '#ff8a7a';
        ctx.font = 'bold 17px Trebuchet MS, sans-serif';
        ctx.fillText(`[${r.key}] ${r.name}`, VIEW.width / 2 - 290, ry);
        ctx.fillStyle = '#ffe9c4';
        ctx.font = '14px Trebuchet MS, sans-serif';
        const cost = Object.entries(r.cost).map(([k, n]) => `${n} ${k}`).join(' + ');
        ctx.fillText(`${cost} — ${r.blurb}`, VIEW.width / 2 - 290, ry + 20);
        ctx.fillText(ui.canAfford[i] ? 'READY' : 'NOT ENOUGH', VIEW.width / 2 + 200, ry);
        ry += 52;
      });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c9a582';
      ctx.font = '13px Trebuchet MS, sans-serif';
      ctx.fillText('Press 1–4 to craft. A campfire keeps wraiths out; a shelter mends you;', VIEW.width / 2, ry + 8);
      ctx.fillText('an axe gathers twice as fast and fights back.', VIEW.width / 2, ry + 28);
    }
  }

  function drawTitle(state, player, ui) {
    ctx.fillStyle = 'rgba(8,6,10,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('EMBERFALL VALE', VIEW.width / 2, 190);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('7 Days of Ash and Fire — Survive as Asha', VIEW.width / 2, 228);
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText('Asha the cartographer is shipwrecked on a volcanic island. By day, gather emberwood,', VIEW.width / 2, 280);
    ctx.fillText('stone and berries, and build. By night, ash wraiths and ember wolves hunt —', VIEW.width / 2, 304);
    ctx.fillText('and only the campfire’s light keeps them at bay. Last 7 days. Map your way home.', VIEW.width / 2, 328);
    ctx.font = 'bold 15px Trebuchet MS, sans-serif';
    ctx.fillStyle = '#ffd27a';
    ctx.fillText('WASD / Arrows — move      E — gather      Click / Space — swing axe', VIEW.width / 2, 380);
    ctx.fillText('Q — eat a berry      1–4 / C — craft      P — pause', VIEW.width / 2, 406);
    ctx.fillStyle = '#7ee081';
    ctx.font = 'bold 20px Trebuchet MS, sans-serif';
    ctx.fillText('Press SPACE or click to begin Day 1', VIEW.width / 2, 460);
    if (ui.best > 0) {
      ctx.fillStyle = '#c9a582';
      ctx.font = '15px Trebuchet MS, sans-serif';
      ctx.fillText(`Best run so far: survived to Day ${ui.best}`, VIEW.width / 2, 496);
    }
    ctx.fillStyle = '#c9a582';
    ctx.font = '13px Trebuchet MS, sans-serif';
    ctx.fillText('3 resources to gather · 4 things to craft · 2 creatures of the night · 1 fire to keep', VIEW.width / 2, 540);
  }

  function drawEnd(state, player, ui, won) {
    ctx.fillStyle = won ? 'rgba(20,40,16,0.72)' : 'rgba(20,6,6,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText(won ? 'THE VALE LETS HER GO' : 'THE VALE KEEPS HER', VIEW.width / 2, 220);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(
      won
        ? 'Seven dawns. Seven nights by the fire. Asha’s map is finished — and a rescue sail is on the horizon.'
        : state.causeOfDeath || 'Asha did not see the eighth dawn.',
      VIEW.width / 2, 268,
    );
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText(`Survived to Day ${state.day} of 7  ·  Gathered ${state.gathered}  ·  Built ${state.crafted}  ·  Drove off ${state.kills}`, VIEW.width / 2, 320);
    ctx.fillStyle = '#7ee081';
    ctx.font = 'bold 19px Trebuchet MS, sans-serif';
    ctx.fillText('Press SPACE or click to try again', VIEW.width / 2, 380);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,6,10,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
    ctx.font = '16px Trebuchet MS, sans-serif';
    ctx.fillText('P or Space to keep surviving', VIEW.width / 2, VIEW.height / 2 + 26);
  }

  function draw(state, player, ui) {
    const cam = cameraFor(player);
    const dark = darkness(state);
    const ashfall = isAshfall(state);
    drawGround(cam, dark);
    drawSpeckles(state, cam, dark);
    for (const n of state.nodes) drawNode(n, cam, dark, state.time);
    for (const s of state.structures) drawStructure(s, cam, dark, state.time);
    drawPlayer(player, cam, state.time);
    drawParticles(state, cam);
    drawNightLight(state, player, cam, dark, ashfall);
    // Creatures are painted after the dark: a wraith's pale body and a wolf's
    // red eyes must read at night, or the player never sees the threat coming.
    for (const e of state.enemies) drawEnemy(e, cam, dark, state.time);
    drawFloaters(state, cam);
    drawAshfall(state, cam, state.time);
    if (ui.screen === SCREEN_PLAY || ui.screen === SCREEN_PAUSED) {
      drawThreatArrows(state, player, cam);
      drawHud(state, player, ui);
    }
    if (ui.screen === SCREEN_TITLE) drawTitle(state, player, ui);
    else if (ui.screen === SCREEN_OVER) drawEnd(state, player, ui, false);
    else if (ui.screen === SCREEN_WIN) drawEnd(state, player, ui, true);
    else if (ui.screen === SCREEN_PAUSED) drawPaused();
    // Hurt vignette.
    if (player.hurtTimer > 0) {
      ctx.strokeStyle = `rgba(255,40,30,${player.hurtTimer * 0.9})`;
      ctx.lineWidth = 26;
      ctx.strokeRect(0, 0, VIEW.width, VIEW.height);
    }
  }

  return { draw };
}
