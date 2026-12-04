/* Simulateur THM 2D : évaluation du métamodèle RBF (thin-plate spline + polynôme de degré 1)
   construit sur les simulations Abaqus de la campagne EPFL. Données : surrogate-data.js */
(function () {
  'use strict';
  const S = window.SURROGATE;
  const N = S.n, X = S.X, LO = S.lo, HI = S.hi;
  const OUT = {}; S.outputs.forEach(o => { OUT[o.name] = o; });
  const RAMP = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
  const RAMP_RGB = RAMP.map(h => [1, 3, 5].map(k => parseInt(h.substr(k, 2), 16)));
  const T_SCALE = [40, 160];
  const COVER = 0.08;   // distance normalisée max. à la simulation réelle la plus proche pour l'optimisation
  const SPARSE = 0.18;  // au-delà, avertissement « zone peu couverte »

  const EN = document.documentElement.lang === 'en';
  const TXT = EN ? {
    locale: 'en-GB', margin: 'margin ', years: ' years', and: ' and ',
    tAbove: t => 'temperature above ' + t + ' °C', eAbove: e => 'PEEQ above ' + e + ' %',
    ok: '<strong>Admissible geometry.</strong> Both safety criteria are met according to the surrogate model.',
    ko: '<strong>Non-admissible geometry:</strong> ',
    near: 'The point is close to a limit, within twice the typical surrogate error: only a full Abaqus simulation could settle it.',
    sparse: 'Few real simulations in this part of the design space: the prediction is less reliable here.',
    axisL: 'Cell spacing L (m)', axisP: 'Power factor P',
    sub: (d, y) => 'Diameter D = ' + d + ' m · simulated duration ' + y + ' years',
    click: 'Click to select', busy: 'Computing…', btn: 'Find the densest geometry',
    none: 'No geometry in the studied range meets these criteria according to the surrogate model.',
    found: (L, D, P, d) => '<strong>Densest geometry found:</strong> L = ' + L + ' m, D = ' + D + ' m, P = ' + P + ', i.e. P/L = ' + d + ' m⁻¹. Exhaustive search over about 129,000 combinations, restricted to areas well covered by real simulations, keeping one typical error of margin below each limit. In the original pipeline, this point would then be re-run in Abaqus before being adopted.'
  } : {
    locale: 'fr-FR', margin: 'marge ', years: ' ans', and: ' et ',
    tAbove: t => 'température au-dessus de ' + t + ' °C', eAbove: e => 'PEEQ au-dessus de ' + e + ' %',
    ok: '<strong>Géométrie admissible.</strong> Les deux critères de sûreté sont respectés selon le métamodèle.',
    ko: '<strong>Géométrie non admissible :</strong> ',
    near: 'Le point est proche d\'un seuil, à moins de deux fois l\'erreur typique du métamodèle : seule une simulation Abaqus permettrait de trancher.',
    sparse: 'Peu de simulations réelles dans ce voisinage : la prédiction y est moins fiable.',
    axisL: 'Entraxe L (m)', axisP: 'Facteur de puissance P',
    sub: (d, y) => 'Diamètre D = ' + d + ' m · durée simulée ' + y + ' ans',
    click: 'Cliquer pour sélectionner', busy: 'Calcul en cours…', btn: 'Chercher la géométrie la plus dense',
    none: 'Aucune géométrie du domaine ne respecte ces critères selon le métamodèle.',
    found: (L, D, P, d) => '<strong>Géométrie la plus dense trouvée :</strong> L = ' + L + ' m, D = ' + D + ' m, P = ' + P + ', soit P/L = ' + d + ' m⁻¹. Recherche exhaustive sur environ 129 000 combinaisons, limitée aux zones bien couvertes par des simulations réelles, avec une marge d\'une erreur typique sous chaque seuil. Dans le pipeline d\'origine, ce point serait ensuite recalculé avec Abaqus avant d\'être retenu.'
  };
  const $ = id => document.getElementById(id);
  const fmt = (v, d) => v.toLocaleString(TXT.locale, { minimumFractionDigits: d, maximumFractionDigits: d });

  /* ---------- Métamodèle ---------- */
  const dist = new Float64Array(N);
  function phiRow(xn) {
    let dmin = Infinity;
    for (let i = 0; i < N; i++) {
      const p = X[i];
      const a = xn[0] - p[0], b = xn[1] - p[1], c = xn[2] - p[2], e = xn[3] - p[3];
      const r = Math.sqrt(a * a + b * b + c * c + e * e);
      if (r < dmin) dmin = r;
      dist[i] = r > 0 ? r * r * Math.log(r) : 0;
    }
    return dmin;
  }
  function combine(o, xn) {
    const w = o.w, c = o.c;
    let s = c[0] + c[1] * xn[0] + c[2] * xn[1] + c[3] * xn[2] + c[4] * xn[3];
    for (let i = 0; i < N; i++) s += w[i] * dist[i];
    return s;
  }
  function norm(L, D, P, Y) {
    return [(L - LO[0]) / (HI[0] - LO[0]), (D - LO[1]) / (HI[1] - LO[1]), (P - LO[2]) / (HI[2] - LO[2]), (Y - LO[3]) / (HI[3] - LO[3])];
  }
  function predict(L, D, P, Y, which) {
    const xn = norm(L, D, P, Y);
    const dmin = phiRow(xn);
    const r = { dmin };
    (which || ['T', 'PEEQ', 'Mises', 'Pore']).forEach(k => { r[k] = combine(OUT[k], xn); });
    return r;
  }

  /* ---------- État et contrôles ---------- */
  const ctl = {
    L: { el: $('in-L'), out: $('v-L'), d: 2 },
    D: { el: $('in-D'), out: $('v-D'), d: 2 },
    P: { el: $('in-P'), out: $('v-P'), d: 2 },
    Y: { el: $('in-Y'), out: $('v-Y'), d: 0 },
    Tc: { el: $('in-Tc'), out: $('v-Tc'), d: 0 },
    Ec: { el: $('in-Ec'), out: $('v-Ec'), d: 1 }
  };
  const val = k => parseFloat(ctl[k].el.value);
  function syncLabels() { Object.keys(ctl).forEach(k => { ctl[k].out.textContent = fmt(val(k), ctl[k].d); }); }

  /* ---------- Résultats ponctuels ---------- */
  function renderPoint() {
    const L = val('L'), D = val('D'), P = val('P'), Y = val('Y'), Tc = val('Tc'), Ec = val('Ec');
    const r = predict(L, D, P, Y);
    $('r-T').textContent = fmt(r.T, 1);
    $('r-E').textContent = fmt(Math.max(r.PEEQ, 0), 2);
    $('r-M').textContent = fmt(r.Mises, 0);
    $('r-U').textContent = fmt(r.Pore, 1);
    $('r-dens').textContent = fmt(P / L, 4);
    $('e-T').textContent = '± ' + fmt(OUT.T.rmse, 1);
    $('e-E').textContent = '± ' + fmt(OUT.PEEQ.rmse, 2);
    $('e-M').textContent = '± ' + fmt(OUT.Mises.rmse, 0);
    $('e-U').textContent = '± ' + fmt(OUT.Pore.rmse, 1);
    $('m-T').textContent = TXT.margin + fmt(Tc - r.T, 1) + ' °C';
    $('m-E').textContent = TXT.margin + fmt(Ec - r.PEEQ, 2) + ' pt';

    const okT = r.T <= Tc, okE = r.PEEQ <= Ec;
    const v = $('verdict');
    v.className = 'verdict ' + (okT && okE ? 'ok' : 'ko');
    const reasons = [];
    if (!okT) reasons.push(TXT.tAbove(fmt(Tc, 0)));
    if (!okE) reasons.push(TXT.eAbove(fmt(Ec, 1)));
    v.innerHTML = okT && okE
      ? '<span class="icon" aria-hidden="true">✓</span><span>' + TXT.ok + '</span>'
      : '<span class="icon" aria-hidden="true">✕</span><span>' + TXT.ko + reasons.join(TXT.and) + '.</span>';

    const near = (Math.abs(Tc - r.T) < 2 * OUT.T.rmse) || (Math.abs(Ec - r.PEEQ) < 2 * OUT.PEEQ.rmse);
    const sparse = r.dmin > SPARSE;
    const notes = [];
    if (near) notes.push(TXT.near);
    if (sparse) notes.push(TXT.sparse);
    $('notes').innerHTML = notes.map(n => '<p>' + n + '</p>').join('');
    $('notes').hidden = notes.length === 0;

    renderNearest(L, D, P, Y);
  }

  function renderNearest(L, D, P, Y) {
    const xn = norm(L, D, P, Y);
    const idx = [];
    for (let i = 0; i < N; i++) {
      const p = X[i];
      const d = Math.hypot(xn[0] - p[0], xn[1] - p[1], xn[2] - p[2], xn[3] - p[3]);
      idx.push([d, i]);
    }
    idx.sort((a, b) => a[0] - b[0]);
    const rows = idx.slice(0, 4).map(([, i]) => {
      const a = S.raw[i];
      return '<tr><td>' + fmt(a[0], 2) + ' m · ' + fmt(a[1], 2) + ' m · ' + fmt(a[2], 2) + ' · ' + fmt(a[3], 0) + TXT.years + '</td><td>' +
        fmt(a[4], 1) + '</td><td>' + fmt(a[5], 2) + '</td><td>' + fmt(a[6], 0) + '</td><td>' + fmt(a[7], 1) + '</td></tr>';
    });
    $('nearest').innerHTML = rows.join('');
  }

  /* ---------- Carte (L, P) ---------- */
  const cv = $('map'), ctx = cv.getContext('2d');
  const M = { l: 56, r: 14, t: 14, b: 44 };
  const NX = 90, NY = 60;
  let grid = null, hatch = null;

  function rampColor(t) {
    const u = Math.min(1, Math.max(0, (t - T_SCALE[0]) / (T_SCALE[1] - T_SCALE[0]))) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(u)), f = u - i;
    const a = RAMP_RGB[i], b = RAMP_RGB[i + 1];
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }
  function makeHatch() {
    const c = document.createElement('canvas'); c.width = c.height = 8;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 0, 8, 8);
    g.strokeStyle = 'rgba(60,60,60,0.55)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(6, 10); g.lineTo(10, 6); g.stroke();
    return ctx.createPattern(c, 'repeat');
  }
  function size() {
    const w = cv.clientWidth, h = Math.round(w * 0.62);
    const dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    hatch = makeHatch();
    return { w, h };
  }
  function computeGrid() {
    const D = val('D'), Y = val('Y');
    const T = new Float64Array((NX + 1) * (NY + 1)), E = new Float64Array((NX + 1) * (NY + 1));
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const L = LO[0] + (HI[0] - LO[0]) * i / NX, P = LO[2] + (HI[2] - LO[2]) * j / NY;
      const r = predict(L, D, P, Y, ['T', 'PEEQ']);
      T[j * (NX + 1) + i] = r.T; E[j * (NX + 1) + i] = r.PEEQ;
    }
    grid = { T, E };
  }
  function contour(field, level, px, py, style) {
    ctx.save(); ctx.strokeStyle = style.color; ctx.lineWidth = 2; ctx.setLineDash(style.dash || []);
    ctx.beginPath();
    const W = NX + 1;
    const lerp = (a, b) => (level - a) / (b - a);
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const v = [field[j * W + i], field[j * W + i + 1], field[(j + 1) * W + i + 1], field[(j + 1) * W + i]];
      const pts = [];
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (let k = 0; k < 4; k++) {
        const a = v[k], b = v[(k + 1) % 4];
        if ((a - level) * (b - level) < 0) {
          const t = lerp(a, b), c0 = corners[k], c1 = corners[(k + 1) % 4];
          pts.push([c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t]);
        }
      }
      for (let k = 0; k + 1 < pts.length; k += 2) {
        ctx.moveTo(px(pts[k][0]), py(pts[k][1])); ctx.lineTo(px(pts[k + 1][0]), py(pts[k + 1][1]));
      }
    }
    ctx.stroke(); ctx.restore();
  }
  function drawMap() {
    const { w, h } = size();
    const pw = w - M.l - M.r, ph = h - M.t - M.b;
    const px = gi => M.l + pw * gi / NX, py = gj => M.t + ph * (1 - gj / NY);
    const Tc = val('Tc'), Ec = val('Ec');
    ctx.clearRect(0, 0, w, h);
    const W = NX + 1, cw = pw / NX + 0.6, ch = ph / NY + 0.6;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const t = (grid.T[j * W + i] + grid.T[j * W + i + 1] + grid.T[(j + 1) * W + i] + grid.T[(j + 1) * W + i + 1]) / 4;
      const e = (grid.E[j * W + i] + grid.E[j * W + i + 1] + grid.E[(j + 1) * W + i] + grid.E[(j + 1) * W + i + 1]) / 4;
      const x = px(i), y = py(j + 1);
      ctx.fillStyle = rampColor(t); ctx.fillRect(x, y, cw, ch);
      if (t > Tc || e > Ec) { ctx.fillStyle = hatch; ctx.fillRect(x, y, cw, ch); }
    }
    contour(grid.T, Tc, px, py, { color: '#111' });
    contour(grid.E, Ec, px, py, { color: '#111', dash: [6, 4] });

    // axes
    ctx.fillStyle = '#494e52'; ctx.strokeStyle = '#c9cdd1'; ctx.lineWidth = 1;
    ctx.font = '12px -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let L = 10; L <= 40; L += 5) { const x = M.l + pw * (L - 10) / 30; ctx.beginPath(); ctx.moveTo(x, M.t + ph); ctx.lineTo(x, M.t + ph + 4); ctx.stroke(); ctx.fillText(L, x, M.t + ph + 7); }
    ctx.fillText(TXT.axisL, M.l + pw / 2, M.t + ph + 24);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (let P = 0.8; P <= 1.601; P += 0.2) { const y = M.t + ph * (1 - (P - 0.8) / 0.8); ctx.beginPath(); ctx.moveTo(M.l - 4, y); ctx.lineTo(M.l, y); ctx.stroke(); ctx.fillText(fmt(P, 1), M.l - 7, y); }
    ctx.save(); ctx.translate(14, M.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText(TXT.axisP, 0, 0); ctx.restore();
    ctx.strokeStyle = '#999'; ctx.strokeRect(M.l + 0.5, M.t + 0.5, pw, ph);

    // point courant
    const cx = M.l + pw * (val('L') - 10) / 30, cy = M.t + ph * (1 - (val('P') - 0.8) / 0.8);
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 2 * Math.PI); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#111'; ctx.stroke();
    drawMap.geom = { pw, ph };
    $('map-sub').textContent = TXT.sub(fmt(val('D'), 2), fmt(val('Y'), 0));
  }

  /* ---------- Survol / clic sur la carte ---------- */
  const tip = $('map-tip');
  function mapCoords(ev) {
    const rect = cv.getBoundingClientRect(), g = drawMap.geom;
    const x = ev.clientX - rect.left - M.l, y = ev.clientY - rect.top - M.t;
    if (x < 0 || y < 0 || x > g.pw || y > g.ph) return null;
    return { L: 10 + 30 * x / g.pw, P: 1.6 - 0.8 * y / g.ph, x: x + M.l, y: y + M.t };
  }
  cv.addEventListener('mousemove', ev => {
    const c = mapCoords(ev);
    if (!c) { tip.hidden = true; return; }
    const r = predict(c.L, val('D'), c.P, val('Y'), ['T', 'PEEQ']);
    tip.innerHTML = 'L = ' + fmt(c.L, 1) + ' m · P = ' + fmt(c.P, 2) + '<br>T<sub>max</sub> ≈ ' + fmt(r.T, 1) + ' °C · PEEQ ≈ ' + fmt(Math.max(r.PEEQ, 0), 2) + ' %<br><span>' + TXT.click + '</span>';
    tip.hidden = false;
    const left = Math.min(c.x + 14, cv.clientWidth - tip.offsetWidth - 4);
    tip.style.left = left + 'px'; tip.style.top = Math.max(0, c.y - tip.offsetHeight - 10) + 'px';
  });
  cv.addEventListener('mouseleave', () => { tip.hidden = true; });
  cv.addEventListener('click', ev => {
    const c = mapCoords(ev); if (!c) return;
    ctl.L.el.value = c.L.toFixed(2); ctl.P.el.value = c.P.toFixed(2);
    update(false);
  });

  /* ---------- Recherche de l'optimum ---------- */
  function optimise() {
    const btn = $('btn-opt'); btn.disabled = true; btn.textContent = TXT.busy;
    setTimeout(() => {
      const Y = val('Y'), Tc = val('Tc'), Ec = val('Ec');
      let best = null;
      for (let L = 10; L <= 40.0001; L += 0.25)
        for (let D = 0.5; D <= 1.0001; D += 0.02)
          for (let P = 0.8; P <= 1.6001; P += 0.02) {
            const dens = P / L;
            if (best && dens <= best.dens) continue;
            const r = predict(L, D, P, Y, ['T', 'PEEQ']);
            // garde-fous : rester près des simulations réelles et garder une marge d'une erreur typique
            if (r.dmin <= COVER && r.T <= Tc - OUT.T.rmse && r.PEEQ <= Ec - OUT.PEEQ.rmse) best = { L, D, P, dens, T: r.T, E: r.PEEQ };
          }
      btn.disabled = false; btn.textContent = TXT.btn;
      const o = $('opt-out');
      if (!best) { o.innerHTML = '<p>' + TXT.none + '</p>'; o.hidden = false; return; }
      ctl.L.el.value = best.L.toFixed(2); ctl.D.el.value = best.D.toFixed(2); ctl.P.el.value = best.P.toFixed(2);
      update(true);
      o.innerHTML = '<p>' + TXT.found(fmt(best.L, 2), fmt(best.D, 2), fmt(best.P, 2), fmt(best.dens, 4)) + '</p>';
      o.hidden = false;
    }, 30);
  }

  /* ---------- Orchestration ---------- */
  let gridKey = '';
  function update(force) {
    syncLabels();
    renderPoint();
    const key = val('D') + '|' + val('Y');
    if (force || key !== gridKey || !grid) { computeGrid(); gridKey = key; }
    drawMap();
  }
  Object.keys(ctl).forEach(k => ctl[k].el.addEventListener('input', () => { $('opt-out').hidden = true; update(false); }));
  $('btn-opt').addEventListener('click', optimise);
  $('btn-reset').addEventListener('click', () => {
    const d = { L: 14.55, D: 0.6, P: 1.11, Y: 30, Tc: 90, Ec: 5 };
    Object.keys(d).forEach(k => { ctl[k].el.value = d[k]; });
    $('opt-out').hidden = true; update(true);
  });
  let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(drawMap, 120); });

  // Légende de la carte
  $('legend-ramp').style.background = 'linear-gradient(to right,' + RAMP.join(',') + ')';
  $('legend-min').textContent = T_SCALE[0] + ' °C'; $('legend-max').textContent = '≥ ' + T_SCALE[1] + ' °C';
  $('q-T').textContent = fmt(OUT.T.q2, 3); $('q-E').textContent = fmt(OUT.PEEQ.q2, 3);
  $('q-M').textContent = fmt(OUT.Mises.q2, 3); $('q-U').textContent = fmt(OUT.Pore.q2, 3);
  $('n-sim').textContent = N;
  update(true);
})();
