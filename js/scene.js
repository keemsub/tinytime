/* 차만들기 — 1인칭 작업대 장면 렌더러 & 애니메이션 엔진 */
(function () {
  'use strict';

  const { LIQUIDS, TEAS } = window.CHA;
  const CUP_X = 80, CUP_Y = 160; // 장면 안에서 잔 박스(240x260)의 위치
  const CX = 120;               // 잔 박스 안 가운데 x

  /* ───────── 색 도우미 ───────── */
  function hexToRgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r) {
    return '#' + r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpColor(a, b, t) {
    const x = hexToRgb(a), y = hexToRgb(b);
    return rgbToHex([lerp(x[0], y[0], t), lerp(x[1], y[1], t), lerp(x[2], y[2], t)]);
  }
  function lighten(h, t) { return lerpColor(h, '#ffffff', t); }
  function darken(h, t) { return lerpColor(h, '#000000', t); }

  function blendLayers(layers) {
    let w = 0, r = 0, g = 0, b = 0, a = 0, amt = 0;
    layers.forEach((l) => {
      const weight = l.amount * (l.strength ?? 1);
      const c = hexToRgb(l.color);
      r += c[0] * weight; g += c[1] * weight; b += c[2] * weight;
      a += l.alpha * l.amount; w += weight; amt += l.amount;
    });
    if (!w) return null;
    return { color: rgbToHex([r / w, g / w, b / w]), alpha: a / amt, amount: amt, strength: 1 };
  }

  /* ───────── 잔 모양 ───────── */
  function cupGeom(cup) {
    switch (cup.type) {
      case 'glass':
        return {
          topY: 40, bottomY: 236,
          inner: 'M50,40 L190,40 L175,236 L65,236 Z',
          outer: 'M46,36 L194,36 L178,244 L62,244 Z',
          halfW: (y) => 70 - ((y - 40) / 196) * 15,
          bodyAlpha: 0.18, stroke: '#cfe7ee',
        };
      case 'teacup':
        return {
          topY: 104, bottomY: 212,
          inner: 'M30,104 C30,180 68,212 120,212 C172,212 210,180 210,104 Z',
          outer: 'M24,100 C24,186 64,218 120,218 C176,218 216,186 216,100 Z',
          halfW: (y) => 90 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 104) / 112, 2))),
          bodyAlpha: 0.28, stroke: '#e9d9ee',
        };
      case 'takeout':
        return {
          topY: 52, bottomY: 238,
          inner: 'M54,52 L186,52 L171,238 L69,238 Z',
          outer: 'M48,46 L192,46 L176,244 L64,244 Z',
          halfW: (y) => 66 - ((y - 52) / 186) * 15,
          bodyAlpha: 0.3, stroke: '#d9c3a0',
        };
      default: // mug
        return {
          topY: 58, bottomY: 232,
          inner: 'M54,58 L54,212 Q54,232 74,232 L166,232 Q186,232 186,212 L186,58 Z',
          outer: 'M46,52 L46,216 Q46,240 70,240 L170,240 Q194,240 194,216 L194,52 Z',
          halfW: () => 66,
          bodyAlpha: 0.26, stroke: '#e8dccb',
        };
    }
  }

  function cupBack(cup, g) {
    let s = '';
    if (cup.type === 'teacup') {
      s += `<ellipse cx="120" cy="226" rx="116" ry="16" fill="${darken(cup.color, 0.08)}"/>`;
      s += `<ellipse cx="120" cy="222" rx="104" ry="11" fill="${cup.color}"/>`;
    }
    s += `<path d="${g.outer}" fill="${cup.color}" fill-opacity="${g.bodyAlpha}"/>`;
    return s;
  }

  function cupFront(cup, g, uid) {
    let s = '';
    const stroke = cup.type === 'glass' ? '#ffffff' : cup.color;
    s += `<path d="${g.outer}" fill="none" stroke="${stroke}" stroke-opacity="${cup.type === 'glass' ? 0.7 : 1}" stroke-width="7" stroke-linejoin="round"/>`;
    if (cup.type === 'mug') {
      s += `<path d="M194,90 C246,90 246,192 194,192" fill="none" stroke="${cup.color}" stroke-width="15" stroke-linecap="round"/>`;
    }
    if (cup.type === 'teacup') {
      s += `<path d="M212,126 C246,124 244,170 200,172" fill="none" stroke="${cup.color}" stroke-width="10" stroke-linecap="round"/>`;
      s += `<path d="M34,124 Q120,140 206,124" fill="none" stroke="#c8a2d6" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/>`;
    }
    if (cup.type === 'glass') {
      s += `<path d="M60,236 L180,236 L178,246 L62,246 Z" fill="#ffffff" opacity="0.5"/>`;
    }
    if (cup.type === 'takeout') {
      s += `<path d="M58,120 L182,120 L177,178 L63,178 Z" fill="#a8743f" opacity="0.88"/>`;
      s += `<text x="120" y="156" font-size="18" text-anchor="middle" fill="#fff6e6" font-family="Jua, sans-serif">차만들기</text>`;
    }
    // 하이라이트
    s += `<path d="M66,${g.topY + 20} L70,${g.bottomY - 30}" stroke="#fff" stroke-opacity="0.35" stroke-width="6" stroke-linecap="round"/>`;
    return s;
  }

  /* ───────── 상태 ───────── */
  function createState(cup) {
    return {
      cup, layers: [], ice: [], foam: 0, foamColor: '#fffaf0',
      whip: 0, drizzles: [], sprinkle: null, teabag: null, lid: 0,
      prop: null, stream: null, tool: null, drops: [], steaming: false, label: null,
    };
  }

  function totalAmount(st) { return st.layers.reduce((a, l) => a + l.amount, 0); }

  /* ───────── 렌더 ───────── */
  let uidSeq = 0;
  function renderCupSvg(st, { withProps = true, uid } = {}) {
    uid = uid || 'c' + (++uidSeq);
    const cup = st.cup, g = cupGeom(cup);
    const H = g.bottomY - g.topY;
    const clip = `clip-${uid}`;
    let s = `<defs><clipPath id="${clip}"><path d="${g.inner}"/></clipPath></defs>`;

    s += cupBack(cup, g);

    // 액체 층
    let y = g.bottomY;
    let liq = '';
    st.layers.forEach((l) => {
      const h = l.amount * H;
      liq += `<rect x="0" y="${(y - h).toFixed(2)}" width="240" height="${(h + 0.6).toFixed(2)}" fill="${l.color}" fill-opacity="${l.alpha}"/>`;
      y -= h;
    });
    const liquidTop = y;

    // 얼음
    let ice = '';
    st.ice.forEach((c) => {
      ice += `<rect x="${c.x}" y="${c.y.toFixed(1)}" width="34" height="30" rx="7" transform="rotate(${c.r} ${c.x + 17} ${c.y + 15})" fill="#ffffff" fill-opacity="0.42" stroke="#ffffff" stroke-opacity="0.85" stroke-width="2"/>`;
    });

    // 거품
    let foam = '';
    const foamH = st.foam * H;
    const surfaceY = liquidTop - foamH;
    if (st.foam > 0.002) {
      foam += `<rect x="0" y="${surfaceY.toFixed(2)}" width="240" height="${(foamH + 0.5).toFixed(2)}" fill="${st.foamColor}"/>`;
      for (let i = 0; i < 9; i++) {
        const bx = 60 + i * 15;
        foam += `<circle cx="${bx}" cy="${(surfaceY + 4 + (i % 3) * 3).toFixed(1)}" r="${2 + (i % 2)}" fill="#ffffff" opacity="0.9"/>`;
      }
    }

    s += `<g clip-path="url(#${clip})">${liq}${ice}${foam}</g>`;

    // 표면 타원
    const hasSurface = totalAmount(st) > 0.015 || st.foam > 0.01;
    const sy = Math.max(surfaceY, g.topY + 4);
    if (hasSurface) {
      const top = st.foam > 0.01 ? st.foamColor : (st.layers[st.layers.length - 1]?.color || '#fff');
      const topA = st.foam > 0.01 ? 1 : (st.layers[st.layers.length - 1]?.alpha || 1);
      const rx = Math.max(10, g.halfW(sy) - 3);
      s += `<ellipse cx="${CX}" cy="${sy.toFixed(2)}" rx="${rx.toFixed(1)}" ry="7" fill="${lighten(top, 0.12)}" fill-opacity="${topA}"/>`;
      if (st.foam <= 0.01 && st.layers.length && st.layers[st.layers.length - 1].crema) {
        s += `<ellipse cx="${CX}" cy="${sy.toFixed(2)}" rx="${(rx * 0.8).toFixed(1)}" ry="5" fill="#b9773d" opacity="0.6"/>`;
      }
      // 시나몬/코코아
      if (st.sprinkle) {
        let dots = '';
        st.sprinkle.dots.forEach((d) => {
          dots += `<circle cx="${(CX + d[0] * rx).toFixed(1)}" cy="${(sy + d[1] * 6).toFixed(1)}" r="1.6" fill="${st.sprinkle.color}"/>`;
        });
        s += `<g opacity="${st.sprinkle.p.toFixed(2)}">${dots}</g>`;
      }
      // 드리즐
      st.drizzles.forEach((d) => {
        if (d.onWhip) return;
        const w = rx * 0.8;
        let path = `M${CX - w},${sy - 2}`;
        for (let i = 1; i <= 8; i++) path += ` L${(CX - w + (2 * w * i) / 8).toFixed(1)},${(sy + (i % 2 ? 4 : -4)).toFixed(1)}`;
        s += `<path d="${path}" pathLength="1" fill="none" stroke="${d.color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1" stroke-dashoffset="${(1 - d.p).toFixed(3)}"/>`;
      });
    }

    // 휘핑크림
    if (st.whip > 0.01) {
      const w = st.whip;
      const by = sy;
      s += `<g>
        <ellipse cx="${CX}" cy="${by - 4 * w}" rx="${60 * w}" ry="${15 * w}" fill="#fffdf6" stroke="#eadfcb" stroke-width="2"/>
        <ellipse cx="${CX}" cy="${by - 20 * w}" rx="${46 * w}" ry="${14 * w}" fill="#fffdf6" stroke="#eadfcb" stroke-width="2"/>
        <ellipse cx="${CX}" cy="${by - 34 * w}" rx="${30 * w}" ry="${12 * w}" fill="#fffdf6" stroke="#eadfcb" stroke-width="2"/>
        <path d="M${CX - 8 * w},${by - 42 * w} Q${CX},${by - 62 * w} ${CX + 8 * w},${by - 42 * w}Z" fill="#fffdf6" stroke="#eadfcb" stroke-width="2"/>
      </g>`;
      st.drizzles.forEach((d) => {
        if (!d.onWhip) return;
        const path = `M${CX - 50},${by - 6} Q${CX},${by + 6} ${CX + 50},${by - 6} M${CX - 40},${by - 20} Q${CX},${by - 10} ${CX + 40},${by - 22} M${CX - 26},${by - 34} Q${CX},${by - 26} ${CX + 26},${by - 36}`;
        s += `<path d="${path}" pathLength="1" fill="none" stroke="${d.color}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1" stroke-dashoffset="${(1 - d.p).toFixed(3)}"/>`;
      });
    }

    // 티백
    if (st.teabag) {
      const tb = st.teabag;
      s += `<path d="M150,${tb.y} L176,${g.topY - 18}" stroke="#f2ead8" stroke-width="2"/>`;
      s += `<rect x="168" y="${g.topY - 34}" width="26" height="20" rx="3" fill="${tb.tag}"/>`;
      s += `<path d="M132,${tb.y} h36 v40 q-18,8 -36,0z" fill="#f4ecd8" stroke="#d8c8a4" stroke-width="2" opacity="0.95"/>`;
    }

    // 잔 앞면
    s += cupFront(cup, g, uid);

    // 뚜껑 (테이크아웃)
    if (cup.type === 'takeout' && st.lid > 0) {
      const off = (1 - st.lid) * -140;
      s += `<g transform="translate(0 ${off.toFixed(1)})" opacity="${Math.min(1, st.lid * 2).toFixed(2)}">
        <path d="M42,48 L198,48 L194,34 L46,34 Z" fill="#f7f2ea" stroke="#d8cbb4" stroke-width="2"/>
        <path d="M56,34 Q120,8 184,34 Z" fill="#f7f2ea" stroke="#d8cbb4" stroke-width="2"/>
        <rect x="132" y="16" width="20" height="8" rx="3" fill="#d8cbb4"/>
      </g>`;
    }

    // 김 (따뜻한 음료)
    if (st.steaming) {
      s += `<g class="steam" stroke="#ffffff" stroke-width="6" fill="none" stroke-linecap="round">
        <path d="M95,${g.topY - 12} q-14,-22 0,-44 t0,-44"/>
        <path d="M125,${g.topY - 16} q-14,-22 0,-44 t0,-44"/>
        <path d="M155,${g.topY - 12} q-14,-22 0,-44 t0,-44"/>
      </g>`;
    }

    return { svg: s, liquidTop: surfaceY, geom: g };
  }

  function renderProps(st, surfaceSceneY) {
    let s = '';
    const p = st.prop;
    // 물줄기
    if (st.stream && st.stream.on) {
      const sm = st.stream;
      sm.xs.forEach((x) => {
        s += `<rect class="stream" x="${x - sm.w / 2}" y="${sm.fromY}" width="${sm.w}" height="${Math.max(0, surfaceSceneY - sm.fromY)}" rx="${sm.w / 2}" fill="${sm.color}" fill-opacity="${Math.min(1, sm.alpha + 0.25)}"/>`;
      });
    }
    // 방울
    st.drops.forEach((d) => {
      s += `<ellipse cx="${d.x}" cy="${d.y}" rx="5" ry="7" fill="${d.color}"/>`;
    });
    if (p) {
      if (p.kind === 'machine') {
        s += `<g transform="translate(0 ${p.y})">
          <rect x="110" y="-200" width="180" height="250" rx="16" fill="#3c3f44"/>
          <rect x="120" y="-190" width="160" height="40" rx="8" fill="#55595f"/>
          <circle cx="160" cy="-170" r="10" fill="#e0a85a"/><circle cx="200" cy="-170" r="10" fill="#7fbf7f"/><circle cx="240" cy="-170" r="10" fill="#d9665a"/>
          <rect x="160" y="50" width="80" height="22" rx="6" fill="#2a2c30"/>
          <rect x="150" y="70" width="100" height="20" rx="8" fill="#9aa0a8"/>
          <rect x="240" y="74" width="80" height="12" rx="6" fill="#2a2c30"/>
          <rect x="186" y="90" width="8" height="12" fill="#6d7178"/><rect x="206" y="90" width="8" height="12" fill="#6d7178"/>
        </g>`;
      } else if (p.kind === 'bottle') {
        s += `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot})">
          <rect x="-24" y="-40" width="48" height="90" rx="12" fill="${p.color}" stroke="#ffffff" stroke-opacity="0.6" stroke-width="3"/>
          <rect x="-18" y="-6" width="36" height="28" rx="4" fill="#fff8ec"/>
          <text x="0" y="13" font-size="11" text-anchor="middle" fill="#5a3a22" font-family="Jua, sans-serif">${p.label}</text>
          ${p.pump ? `<g transform="translate(0 ${p.press || 0})"><rect x="-6" y="-70" width="12" height="32" fill="#efe7da"/><rect x="-6" y="-74" width="44" height="10" rx="4" fill="#efe7da"/><rect x="32" y="-70" width="6" height="12" fill="#efe7da"/></g>`
                   : `<path d="M-10,-40 L-4,-66 L4,-66 L10,-40Z" fill="#f1e8da"/>`}
        </g>`;
      } else if (p.kind === 'emoji') {
        s += `<text x="${p.x}" y="${p.y}" font-size="${p.size || 72}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${p.rot} ${p.x} ${p.y})">${p.emoji}</text>`;
      }
    }
    if (st.tool) {
      const t = st.tool;
      s += `<text x="${t.x}" y="${t.y}" font-size="${t.size || 64}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${t.rot || 0} ${t.x} ${t.y})">${t.emoji}</text>`;
    }
    if (st.label) {
      s += `<g transform="translate(${st.label.x} ${st.label.y})" class="pop">
        <rect x="-60" y="-20" width="120" height="36" rx="18" fill="#fff8ec" stroke="#c9945e" stroke-width="2"/>
        <text x="0" y="5" font-size="17" text-anchor="middle" fill="#5a3a22" font-family="Jua, sans-serif">${st.label.text}</text>
      </g>`;
    }
    return s;
  }

  function renderScene(st) {
    const r = renderCupSvg(st, { uid: 'scene' });
    const surfaceSceneY = CUP_Y + r.liquidTop;
    const shadow = `<ellipse cx="${CUP_X + 120}" cy="${CUP_Y + 246}" rx="110" ry="14" fill="#000" opacity="0.28"/>`;
    return `${shadow}<g transform="translate(${CUP_X} ${CUP_Y})">${r.svg}</g>${renderProps(st, surfaceSceneY)}`;
  }

  /* ───────── 애니메이션 도우미 ───────── */
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let speed = 1;
  function tween(ms, fn, easing = ease) {
    ms = ms / speed;
    return new Promise((res) => {
      const t0 = performance.now();
      function frame(now) {
        const t = Math.min(1, (now - t0) / ms);
        fn(easing(t), t);
        if (t < 1) requestAnimationFrame(frame); else res();
      }
      requestAnimationFrame(frame);
    });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms / speed));

  /* ───────── 엔진 ───────── */
  function createEngine(svgEl, cup) {
    const st = createState(cup);
    const g = cupGeom(cup);
    const H = g.bottomY - g.topY;
    const draw = () => { svgEl.innerHTML = renderScene(st); };
    draw();

    function surfaceSceneY() {
      return CUP_Y + g.bottomY - totalAmount(st) * H - st.foam * H;
    }

    function newLayer(key, extra = {}) {
      const L = LIQUIDS[key];
      const layer = { key, color: L.color, alpha: L.alpha, strength: L.strength, amount: 0, ...extra };
      st.layers.push(layer);
      return layer;
    }

    async function mix(ms = 800) {
      if (st.layers.length < 2) return;
      const target = blendLayers(st.layers);
      const from = st.layers.map((l) => ({ c: l.color, a: l.alpha }));
      await tween(ms, (k) => {
        st.layers.forEach((l, i) => {
          l.color = lerpColor(from[i].c, target.color, k);
          l.alpha = lerp(from[i].a, target.alpha, k);
        });
        draw();
      });
      st.layers = [{ key: 'mix', ...target }];
      draw();
    }

    async function tiltPour(prop, layer, level, ms, streamOpts) {
      st.prop = prop;
      const restRot = prop.rot;
      await tween(400, (k) => { prop.rot = lerp(restRot, prop.pourRot, k); draw(); });
      st.stream = { on: true, xs: streamOpts.xs, fromY: streamOpts.fromY, w: streamOpts.w || 8, color: layer.color, alpha: layer.alpha };
      await tween(ms, (k) => { layer.amount = level * k; draw(); }, (t) => t);
      st.stream = null;
      await tween(350, (k) => { prop.rot = lerp(prop.pourRot, restRot, k); draw(); });
      st.prop = null;
      draw();
    }

    const actions = {
      async espresso(step) {
        st.prop = { kind: 'machine', y: -260 };
        await tween(450, (k) => { st.prop.y = lerp(-260, 0, k); draw(); });
        const layer = newLayer('espresso', { crema: true });
        st.stream = { on: true, xs: [190, 210], fromY: 102, w: 4, color: '#5a301a', alpha: 1 };
        await tween(1900, (k) => { layer.amount = step.level * k; draw(); }, (t) => t);
        st.stream = null;
        await tween(450, (k) => { st.prop.y = lerp(0, -260, k); draw(); });
        st.prop = null;
        if (step.mix) await mix();
        draw();
      },

      async pour(step) {
        const L = LIQUIDS[step.liquid];
        const emoji = step.source === 'kettle' ? '🫖' : step.source === 'pitcher' ? '🥛' : '🥛';
        const prop = { kind: 'emoji', emoji, x: 300, y: 92, rot: 0, pourRot: -48, size: 76 };
        if (step.steam) {
          st.prop = prop; st.label = { text: '치이익~ 스팀 중', x: 300, y: 24 };
          await tween(1300, (k, t) => { prop.rot = Math.sin(t * 30) * 4; draw(); }, (t) => t);
          st.label = null; prop.rot = 0;
        }
        const layer = newLayer(step.liquid);
        await tiltPour(prop, layer, step.level, 1700, { xs: [232], fromY: 100, w: 9 });
        if (step.mix) await mix(900);
        if (step.foamAfter) {
          st.foamColor = '#fffaf0';
          await tween(700, (k) => { st.foam = step.foamAfter * k; draw(); });
        }
        if (L && step.liquid === 'hotwater') st.steaming = true;
      },

      async syrup(step) {
        const L = LIQUIDS[step.liquid];
        const prop = { kind: 'bottle', x: 248, y: 70, rot: 0, color: L.color, label: L.name.replace(' 시럽', ''), pump: true, press: 0 };
        st.prop = prop;
        await tween(300, () => draw());
        const layer = newLayer(step.liquid);
        const pumps = step.pumps || 2;
        for (let i = 0; i < pumps; i++) {
          await tween(260, (k) => { prop.press = 14 * k; draw(); });
          const drop = { x: 284, y: 10, color: L.color };
          st.drops.push(drop);
          const startAmt = layer.amount;
          const target = surfaceSceneY();
          await tween(500, (k) => {
            prop.press = 14 * (1 - k);
            drop.y = lerp(10, target, k);
            if (k > 0.8) layer.amount = startAmt + (step.level / pumps) * ((k - 0.8) / 0.2);
            draw();
          }, (t) => t * t);
          st.drops = st.drops.filter((d) => d !== drop);
        }
        st.prop = null;
        if (step.mix) await mix();
        draw();
      },

      async sauce(step) {
        const L = LIQUIDS[step.liquid];
        const prop = { kind: 'bottle', x: 270, y: 60, rot: 0, pourRot: -150, color: L.color, label: L.name.replace(' 소스', '') };
        const layer = newLayer(step.liquid);
        await tiltPour(prop, layer, step.level, 1400, { xs: [212], fromY: 110, w: 7 });
        if (step.mix) await mix();
      },

      async spoon(step) {
        const L = LIQUIDS[step.liquid];
        st.tool = { emoji: '🥄', x: 290, y: 60, rot: 0, size: 64 };
        const layer = newLayer(step.liquid);
        for (let i = 0; i < 3; i++) {
          const startAmt = layer.amount;
          const target = surfaceSceneY() - 20;
          await tween(380, (k) => { st.tool.x = lerp(290, 200, k); st.tool.y = lerp(60, target, k); st.tool.rot = lerp(0, -60, k); draw(); });
          await tween(260, (k) => { layer.amount = startAmt + (step.level / 3) * k; draw(); });
          await tween(320, (k) => { st.tool.x = lerp(200, 290, k); st.tool.y = lerp(target, 60, k); st.tool.rot = lerp(-60, 0, k); draw(); });
        }
        st.tool = null;
        draw();
        void L;
      },

      async powder(step) {
        st.tool = { emoji: '🥄', x: 290, y: 60, rot: 0, size: 64 };
        const layer = newLayer(step.liquid);
        const target = surfaceSceneY() - 40;
        await tween(450, (k) => { st.tool.x = lerp(290, 210, k); st.tool.y = lerp(60, target, k); draw(); });
        const dots = [];
        await tween(900, (k, t) => {
          st.tool.rot = -70 * Math.min(1, t * 3);
          if (Math.random() < 0.6) dots.push({ x: 200 + Math.random() * 20, y: target + 20, color: LIQUIDS[step.liquid].color });
          dots.forEach((d) => { d.y += 6; });
          st.drops = dots.filter((d) => d.y < surfaceSceneY());
          layer.amount = step.level * k;
          draw();
        }, (t) => t);
        st.drops = [];
        await tween(400, (k) => { st.tool.x = lerp(210, 290, k); st.tool.y = lerp(target, 60, k); st.tool.rot = lerp(-70, 0, k); draw(); });
        st.tool = null;
        draw();
      },

      async ice() {
        const n = st.cup.type === 'teacup' ? 4 : 7;
        const W = g.halfW(g.bottomY - 30) * 2 - 40;
        const cubes = [];
        for (let i = 0; i < n; i++) {
          const row = Math.floor(i / 3), col = i % 3;
          cubes.push({
            x: CX - W / 2 + col * (W / 3) + (row % 2 ? 12 : 0) + (Math.random() * 8 - 4),
            y: -60, ty: g.bottomY - 34 - row * 30 - Math.random() * 6, r: Math.random() * 40 - 20,
          });
        }
        for (const c of cubes) {
          st.ice.push(c);
          await tween(260, (k) => { c.y = lerp(-60, c.ty, k); draw(); }, (t) => t * t);
          await tween(90, (k) => { c.y = c.ty - 6 * Math.sin(k * Math.PI); draw(); });
        }
      },

      async foam(step) {
        st.tool = { emoji: '🥄', x: 290, y: 70, rot: 0, size: 60 };
        const start = st.foam;
        for (let i = 0; i < 3; i++) {
          const s0 = st.foam;
          await tween(320, (k) => { st.tool.x = lerp(290, 200, k); st.tool.y = lerp(70, surfaceSceneY() - 26, k); st.tool.rot = lerp(0, -40, k); draw(); });
          await tween(320, (k) => { st.foam = s0 + ((step.level - start) / 3) * k; st.tool.y = surfaceSceneY() - 26; draw(); });
          await tween(260, (k) => { st.tool.x = lerp(200, 290, k); st.tool.y = lerp(surfaceSceneY() - 26, 70, k); st.tool.rot = lerp(-40, 0, k); draw(); });
        }
        st.tool = null;
        draw();
      },

      async whip() {
        const prop = { kind: 'emoji', emoji: '🍦', x: 210, y: 40, rot: 180, size: 70 };
        st.prop = prop;
        await tween(1600, (k, t) => {
          prop.x = 200 + Math.cos(t * Math.PI * 6) * 40 * (1 - t);
          st.whip = k;
          draw();
        }, (t) => t);
        st.prop = null;
        draw();
      },

      async drizzle(step) {
        const d = { color: step.color, p: 0, onWhip: st.whip > 0.1 };
        st.drizzles.push(d);
        const prop = { kind: 'bottle', x: 140, y: 40, rot: 180, color: step.color, label: '소스' };
        st.prop = prop;
        await tween(1500, (k) => { d.p = k; prop.x = lerp(140, 270, k); draw(); }, (t) => t);
        st.prop = null;
        draw();
      },

      async sprinkle(step) {
        const dots = [];
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.85;
          dots.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        st.sprinkle = { color: step.color, dots, p: 0 };
        st.tool = { emoji: step.emoji || '🧂', x: 200, y: 70, rot: 160, size: 56 };
        await tween(1300, (k, t) => { st.tool.x = 200 + Math.sin(t * 20) * 14; st.sprinkle.p = k; draw(); }, (t) => t);
        st.tool = null;
        draw();
      },

      async whisk() {
        st.tool = { emoji: '🧹', x: 200, y: 60, rot: 180, size: 58 };
        const y0 = surfaceSceneY() - 20;
        await tween(300, (k) => { st.tool.y = lerp(60, y0, k); draw(); });
        const target = blendLayers(st.layers);
        const from = st.layers.map((l) => ({ c: l.color, a: l.alpha }));
        await tween(1600, (k, t) => {
          st.tool.x = 200 + Math.sin(t * Math.PI * 14) * 34;
          st.tool.rot = 180 + Math.sin(t * Math.PI * 14) * 15;
          st.layers.forEach((l, i) => { l.color = lerpColor(from[i].c, target.color, k); l.alpha = lerp(from[i].a, target.alpha, k); });
          st.foamColor = '#a9c77d';
          st.foam = 0.02 * k;
          draw();
        }, (t) => t);
        st.layers = [{ key: 'mix', ...target }];
        await tween(300, (k) => { st.tool.y = lerp(y0, 60, k); draw(); });
        st.tool = null;
        st.foam = 0;
        draw();
      },

      async stir() {
        st.tool = { emoji: '🥄', x: 200, y: 60, rot: 200, size: 60 };
        const y0 = surfaceSceneY() - 10;
        await tween(300, (k) => { st.tool.y = lerp(60, y0, k); draw(); });
        const target = blendLayers(st.layers);
        const from = st.layers.map((l) => ({ c: l.color, a: l.alpha }));
        await tween(1500, (k, t) => {
          st.tool.x = 200 + Math.cos(t * Math.PI * 8) * 36;
          st.tool.y = y0 + Math.sin(t * Math.PI * 8) * 6;
          if (target) st.layers.forEach((l, i) => { l.color = lerpColor(from[i].c, target.color, k); l.alpha = lerp(from[i].a, target.alpha, k); });
          draw();
        }, (t) => t);
        if (target) st.layers = [{ key: 'mix', ...target }];
        await tween(300, (k) => { st.tool.y = lerp(y0, 60, k); draw(); });
        st.tool = null;
        draw();
      },

      async teabag(step) {
        const tea = TEAS[step.tea];
        const inY = g.bottomY - Math.min(60, totalAmount(st) * H * 0.6) - 10;
        st.teabag = { y: -40, tag: tea.tag };
        await tween(500, (k) => { st.teabag.y = lerp(g.topY - 90, inY, k); draw(); });
        const from = st.layers.map((l) => ({ c: l.color, a: l.alpha }));
        const tColor = step.strong ? darken(tea.color, 0.25) : tea.color;
        const tAlpha = step.strong ? 0.97 : tea.alpha;
        st.label = { text: '⏳ 우리는 중…', x: 300, y: 30 };
        await tween(2400, (k, t) => {
          st.teabag.y = inY + Math.sin(t * Math.PI * 6) * 6;
          st.layers.forEach((l, i) => { l.color = lerpColor(from[i].c, tColor, k); l.alpha = lerp(from[i].a, tAlpha, k); });
          draw();
        }, (t) => t);
        st.label = null;
        const amt = totalAmount(st);
        st.layers = [{ key: 'tea', color: tColor, alpha: tAlpha, amount: amt, strength: step.strong ? 3 : 1.4 }];
        await tween(500, (k) => { st.teabag.y = lerp(inY, g.topY - 120, k); draw(); });
        st.teabag = null;
        st.steaming = true;
        draw();
      },

      async lid() {
        await tween(700, (k) => { st.lid = k; draw(); });
      },
    };

    async function run(step) {
      const fn = actions[step.action];
      if (fn) await fn(step);
    }

    return { state: st, run, draw };
  }

  window.CHA_SCENE = {
    createEngine, renderCupSvg, createState, setSpeed: (s) => { speed = s; }, wait,
  };
})();
