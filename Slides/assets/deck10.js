/* Widgets for Deck 10 — Binary dependent variables: LPM, logit, probit */
(function () {
  const { E, UI } = window; const C = UI.C; const H = window.HMDA;

  /* ------------------------------------------------------------------
     Mortgage denials on the P/I ratio: LPM vs logit vs probit
     ------------------------------------------------------------------ */
  UI.widget('binary-fit', host => {
    const S = UI.scaffold(host);
    const show = { lpm: true, logit: false, probit: false };
    let x0 = 0.3;
    const bar = UI.el('div', { class: 'row' }); S.controls.appendChild(bar);
    UI.toggle(bar, { label: `<b style="color:${C.orange}">LPM</b>`, value: true, onChange: v => { show.lpm = v; draw(); } });
    UI.toggle(bar, { label: `<b style="color:${C.blue}">logit</b>`, value: false, onChange: v => { show.logit = v; draw(); } });
    UI.toggle(bar, { label: `<b style="color:${C.purple}">probit</b>`, value: false, onChange: v => { show.probit = v; draw(); } });
    UI.slider(S.controls, { label: 'P/I ratio', min: 0.0, max: 1.0, step: 0.01, value: x0, fmt: v => v.toFixed(2), onInput: v => { x0 = v; draw(); } });
    const out = UI.readout(S.out);
    const X = { pirat: H.pirat };
    const f = { lpm: E.ols(H.deny, X), logit: E.glm(H.deny, X, { link: 'logit' }), probit: E.glm(H.deny, X, { link: 'probit' }) };
    const pr = (m, v) => f[m].predict({ pirat: v });
    const P = new UI.Plot(S.plotHost, { w: 640, h: 340, xlim: [0, 1.05], ylim: [-0.25, 1.25], xlab: 'P/I ratio (loan payments / income)', ylab: 'deny (0/1) and P(deny = 1)' });
    const r = E.RNG(4), jit = H.pirat.map(() => r.unif(-0.06, 0.06));
    function draw() {
      P.clear();
      P.hline(0, { color: '#c9d2db', width: 1.3 }); P.hline(1, { color: '#c9d2db', width: 1.3 });
      const g = UI.svg('g'); P.gData.appendChild(g);
      H.pirat.forEach((v, i) => { if (v > 1.05) return; g.appendChild(UI.svg('circle', { cx: P.X(v), cy: P.Y(H.deny[i] + jit[i]), r: 2.4, fill: 'rgba(31,95,168,.3)', stroke: 'none' })); });
      if (show.lpm) P.fn(v => pr('lpm', v), { color: C.orange, width: 3.2 });
      if (show.logit) P.fn(v => pr('logit', v), { color: C.blue, width: 3.2 });
      if (show.probit) P.fn(v => pr('probit', v), { color: C.purple, width: 3.2, dash: '7 5' });
      P.vline(x0, { color: C.green, width: 2, dash: '5 4' });
      const row = (lab, col, val) => `<tr><td class="nm" style="color:${col}"><b>${lab}</b></td><td>${E.fmt(100 * val, 1)}%</td></tr>`;
      const lp = pr('lpm', x0);
      out.innerHTML = `<b>Predicted P(deny = 1)</b> at P/I = ${x0.toFixed(2)}:` +
        `<table class="regtab"><tbody>` +
        (show.lpm ? row('LPM', C.orange, lp) : '') +
        (show.logit ? row('logit', C.blue, pr('logit', x0)) : '') +
        (show.probit ? row('probit', C.purple, pr('probit', x0)) : '') +
        `</tbody></table>` +
        (show.lpm && lp < 0 ? `<span class="bad">The LPM probability is negative!</span><br>` : '') +
        `<span class="muted small">Logit and probit are S-shaped: they never leave [0, 1], and the two curves are almost the same.</span>`;
      UI.renderMath(out);
    }
    draw();
  });

  /* ------------------------------------------------------------------
     The logit curve: the marginal effect depends on x
     ------------------------------------------------------------------ */
  UI.widget('logit-curve', host => {
    const S = UI.scaffold(host);
    const b0 = -4; let b1 = 5.4, x0 = 0.4;
    UI.slider(S.controls, { label: '\\(\\beta_1\\)', min: 1, max: 12, step: 0.1, value: b1, fmt: v => v.toFixed(1), onInput: v => { b1 = v; draw(); } });
    UI.slider(S.controls, { label: 'evaluate at x', min: 0, max: 1.4, step: 0.01, value: x0, fmt: v => v.toFixed(2), onInput: v => { x0 = v; draw(); } });
    const out = UI.readout(S.out);
    const P = new UI.Plot(S.plotHost, { w: 640, h: 330, xlim: [0, 1.4], ylim: [-0.05, 1.05], xlab: 'x', ylab: 'P(y = 1 | x)' });
    function draw() {
      const g = v => E.plogis(b0 + b1 * v), me = v => E.dlogis(b0 + b1 * v) * b1;
      P.clear();
      P.hline(0, { color: '#c9d2db', width: 1.2 }); P.hline(1, { color: '#c9d2db', width: 1.2 }); P.hline(0.5, { color: '#e7ebf0', width: 1.2, dash: '4 4' });
      P.fn(g, { color: C.blue, width: 3.4, n: 250 });
      const y0 = g(x0), s = me(x0), w = 0.18;
      P.line(x0 - w, y0 - s * w, x0 + w, y0 + s * w, { color: C.green, width: 3 });
      P.points([x0], [y0], { r: 6, fill: C.green, stroke: '#fff', sw: 2 });
      out.innerHTML = `\\(P(y=1\\mid x) = \\Lambda(-4 + ${E.fmt(b1, 1)}\\,x)\\)<br><br>` +
        `At \\(x = ${x0.toFixed(2)}\\): probability <b>${E.fmt(100 * y0, 1)}%</b><br>` +
        `marginal effect \\(= g(\\beta_0+\\beta_1x)\\,\\beta_1 = \\) <span class="big">${E.fmt(s, 3)}</span><br><br>` +
        `<span class="muted small">Green line: the slope of the curve at that point. The same \\(\\beta_1 = ${E.fmt(b1, 1)}\\) gives a <b>large</b> effect where \\(p\\) is near 0.5 and almost <b>none</b> in the tails.</span>`;
      UI.renderMath(out);
    }
    draw();
  });

  /* ------------------------------------------------------------------
     What maximum likelihood maximizes (logit, deny on pirat).
     One slider: beta1. For each beta1, beta0 is set to its best value,
     so the lower panel is a single hill whose top is the MLE.
     ------------------------------------------------------------------ */
  UI.widget('ml-explorer', host => {
    const S = UI.scaffold(host);
    const y = H.deny, x = H.pirat, n = y.length;
    const L = (b0, b1) => {
      let s = 0;
      for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-(b0 + b1 * x[i]))); s += y[i] ? Math.log(Math.max(p, 1e-12)) : Math.log(Math.max(1 - p, 1e-12)); }
      return s;
    };
    const bestB0 = b1 => {             // Newton steps on beta0 for a given beta1
      let b0 = -2;
      for (let it = 0; it < 30; it++) {
        let gr = 0, h = 0;
        for (let i = 0; i < n; i++) { const p = 1 / (1 + Math.exp(-(b0 + b1 * x[i]))); gr += y[i] - p; h += p * (1 - p); }
        const step = gr / h; b0 += step; if (Math.abs(step) < 1e-8) break;
      }
      return b0;
    };
    const mle = E.glm(y, { pirat: x }, { link: 'logit' });
    const B0 = mle.coef[0], B1 = mle.coef[1], Lmax = L(B0, B1);
    const grid = []; for (let b = 0; b <= 12.001; b += 0.25) { const a = bestB0(b); grid.push([b, L(a, b)]); }
    let b1 = 1;
    UI.slider(S.controls, { label: '\\(\\beta_1\\) (steepness)', min: 0, max: 12, step: 0.25, value: b1, fmt: v => v.toFixed(2), onInput: v => { b1 = v; draw(); } });
    const out = UI.readout(S.out);
    const top = UI.el('div'), bot = UI.el('div'); S.plotHost.append(top, bot);
    const P = new UI.Plot(top, { w: 640, h: 190, xlim: [0, 1.05], ylim: [-0.25, 1.25], xlab: 'P/I ratio', ylab: 'deny (0/1)', margin: { t: 8, b: 44 } });
    const lo = Math.min(...grid.map(g => g[1]));
    const Q = new UI.Plot(bot, { w: 640, h: 150, xlim: [0, 12], ylim: [lo - 5, Lmax + 10], xlab: '\\(\\beta_1\\)', ylab: 'log L', margin: { t: 8, b: 48, l: 70 } });
    const r = E.RNG(4), jit = x.map(() => r.unif(-0.055, 0.055));
    function draw() {
      const b0 = bestB0(b1), p = v => 1 / (1 + Math.exp(-(b0 + b1 * v))), cur = L(b0, b1);
      P.clear();
      P.hline(0, { color: '#c9d2db', width: 1.2 }); P.hline(1, { color: '#c9d2db', width: 1.2 });
      const g = UI.svg('g'); P.gData.appendChild(g);
      x.forEach((v, i) => { if (v > 1.05) return; g.appendChild(UI.svg('circle', { cx: P.X(v), cy: P.Y(y[i] + jit[i]), r: 2.2, fill: 'rgba(31,95,168,.25)', stroke: 'none' })); });
      P.fn(p, { color: C.orange, width: 3.2 });
      Q.clear();
      Q.path(grid.map(g => g[0]), grid.map(g => g[1]), { color: C.ink, width: 2.5 });
      Q.hline(Lmax, { color: C.muted, width: 1.2, dash: '4 4' });
      Q.points([b1], [cur], { r: 7, fill: C.orange, stroke: '#fff', sw: 2 });
      const atTop = Math.abs(b1 - B1) < 0.15;
      out.innerHTML =
        `\\(\\log L = \\) <span class="big">${E.fmt(cur, 1)}</span><br>` +
        `<span class="muted small">at \\(\\beta_1 = ${E.fmt(b1, 2)}\\) (and the best \\(\\beta_0 = ${E.fmt(b0, 2)}\\))</span><br><br>` +
        (atTop
          ? `<span class="good">Top of the hill:</span> \\(\\hat\\beta_0 = ${E.fmt(B0, 2)},\\ \\hat\\beta_1 = ${E.fmt(B1, 2)}\\), \\(\\log L = ${E.fmt(Lmax, 1)}\\). No other curve makes the 2,380 observed decisions more likely.`
          : `<span class="muted small">Each denied application adds \\(\\log\\hat p\\), each approved one adds \\(\\log(1-\\hat p)\\). Move \\(\\beta_1\\) to climb the hill in the lower panel.</span>`);
      UI.renderMath(out);
    }
    draw();
  });
})();
