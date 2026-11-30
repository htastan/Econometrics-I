/* Widgets for Deck 11 — Heteroskedasticity */
(function () {
  const { E, UI } = window; const C = UI.C; const W = window.WDATA; const ln = Math.log;

  /* ------------------------------------------------------------------
     What heteroskedasticity does to inference (Monte Carlo)
     ------------------------------------------------------------------ */
  UI.widget('het-inference', host => {
    const S = UI.scaffold(host);
    let gamma = 1.5, busy = null;
    const top = UI.el('div'), bot = UI.el('div'); S.plotHost.append(top, bot);
    const P = new UI.Plot(top, { w: 640, h: 210, xlim: [0, 12], ylim: [-30, 36], xlab: 'x', ylab: 'y', margin: { b: 40 } });
    const B = new UI.Plot(bot, { w: 640, h: 165, xlim: [0, 3], ylim: [0, 0.35], xlab: '', ylab: '', xticks: [], yticks: [], margin: { t: 10, b: 40, l: 30 } });
    UI.slider(S.controls, { label: 'heteroskedasticity \\(\\gamma\\)', min: 0, max: 2.5, step: 0.1, value: gamma, fmt: v => v.toFixed(1), onInput: v => { gamma = v; clearTimeout(busy); busy = setTimeout(run, 30); } });
    const note = UI.el('p', { class: 'small muted', html: 'DGP: \\(y = 1 + 0.5x + u\\), \\(\\;\\text{sd}(u\\mid x) = 2\\,x^{\\gamma/2}\\), n = 300, 1,000 samples. Most \\(x\\) are small, a few are large.' });
    S.controls.appendChild(note); UI.renderMath(note);
    const out = UI.readout(S.out);
    function run() {
      const r = E.RNG(19), n = 300, R = 1000;
      const b1 = [], seU = [], seR = [], rejU = [], rejR = [];
      let last = null;
      for (let k = 0; k < R; k++) {
        // right-skewed x (0.2 + exponential with mean 2): the few large x carry the largest variance
        const x = r.vec(n, () => 0.2 - 2 * Math.log(1 - r.unif(0, 1)));
        const y = x.map(v => 1 + 0.5 * v + 2 * Math.pow(v, gamma / 2) * r.norm());
        const f = E.ols(y, { x });
        b1.push(f.coef[1]); seU.push(f.se[1]); seR.push(f.se_hc1[1]);
        rejU.push(Math.abs((f.coef[1] - 0.5) / f.se[1]) > E.qt(0.975, n - 2) ? 1 : 0);
        rejR.push(Math.abs((f.coef[1] - 0.5) / f.se_hc1[1]) > E.qt(0.975, n - 2) ? 1 : 0);
        if (k === 0) last = { x, y, f };
      }
      P.clear();
      const keep = last.x.map((v, i) => v <= 12 && last.y[i] > -30 && last.y[i] < 36);
      P.points(last.x.filter((_, i) => keep[i]), last.y.filter((_, i) => keep[i]), { r: 3, fill: 'rgba(31,95,168,.35)', stroke: 'none' });
      P.fn(v => 1 + 0.5 * v, { color: C.green, width: 3 });
      P.fn(v => 1 + 0.5 * v + 2 * 2 * Math.pow(v, gamma / 2), { color: C.purple, width: 1.6, dash: '5 4' });
      P.fn(v => 1 + 0.5 * v - 2 * 2 * Math.pow(v, gamma / 2), { color: C.purple, width: 1.6, dash: '5 4' });
      // bars: true sd vs average standard errors
      const sd = E.sd(b1), mu = E.mean(seU), mr = E.mean(seR), mx = Math.max(sd, mu, mr) * 1.35;
      B.setLimits([0, 3], [0, mx]); B.clear();
      const bar = (i, v, col, lab) => {
        B.rect(i + 0.15, 0, i + 0.85, v, { fill: col });
        B.text(i + 0.5, v + mx * 0.06, E.fmt(v, 3), { anchor: 'middle', weight: 700 });
        B.text(i + 0.5, -mx * 0.1, lab, { anchor: 'middle', size: 15 });
      };
      bar(0, sd, 'rgba(47,143,91,.8)', 'true sd of β̂₁');
      bar(1, mu, 'rgba(192,57,43,.8)', 'usual se (average)');
      bar(2, mr, 'rgba(31,95,168,.8)', 'robust se (average)');
      const rU = 100 * E.mean(rejU), rR = 100 * E.mean(rejR);
      out.innerHTML = `Mean of \\(\\hat\\beta_1\\): <b>${E.fmt(E.mean(b1), 3)}</b> (true 0.5) → <span class="good">OLS stays unbiased</span><br><br>` +
        `<b>Rejection rate of the true \\(H_0:\\beta_1 = 0.5\\)</b> at the 5% level:<br>` +
        `· usual se: <span class="${Math.abs(rU - 5) < 1.5 ? 'good' : 'bad'}">${E.fmt(rU, 1)}%</span><br>` +
        `· robust se: <span class="${Math.abs(rR - 5) < 1.5 ? 'good' : 'bad'}">${E.fmt(rR, 1)}%</span><br><br>` +
        (gamma < 0.15 ? `<span class="muted small">With \\(\\gamma = 0\\) the errors are homoskedastic: both standard errors are right and both tests have size 5%.</span>`
          : `<span class="muted small">The usual se ${mu < sd ? 'under' : 'over'}estimates the true sampling variation, so the usual t test rejects too ${rU > 5 ? 'often' : 'rarely'}. The robust se tracks the true sd and restores the 5% size. OLS itself is still unbiased.</span>`);
      UI.renderMath(out);
    }
    run();
  });

  /* ------------------------------------------------------------------
     Weighted least squares: giving noisy observations less weight
     ------------------------------------------------------------------ */
  UI.widget('wls', host => {
    const S = UI.scaffold(host);
    let seed = 2, showW = true;
    const P = new UI.Plot(S.plotHost, { w: 640, h: 330, xlim: [0, 10], ylim: [-8, 16], xlab: 'income', ylab: 'saving' });
    UI.toggle(S.controls, { label: 'dot size = weight \\(1/h(x) = 1/x\\)', value: true, onChange: v => { showW = v; draw(); } });
    const row = UI.el('div', { class: 'row' }); S.controls.appendChild(row);
    UI.button(row, '↻ New sample', () => { seed++; draw(); }, 'small ghost');
    UI.button(row, 'Run 300 samples', () => compare(), 'small');
    const out = UI.readout(S.out);
    function sample(sd) {
      const r = E.RNG(sd), n = 80, x = r.vec(n, () => r.unif(0.3, 10));
      const y = x.map(v => 1 + 0.5 * v + Math.sqrt(v) * 1.6 * r.norm());   // Var(u|x) = sigma^2 * x
      return { x, y };
    }
    function draw() {
      const { x, y } = sample(seed);
      const ols = E.ols(y, { x }), wls = E.ols(y, { x }, { weights: x.map(v => 1 / v) });
      P.clear();
      const g = UI.svg('g'); P.gData.appendChild(g);
      x.forEach((v, i) => g.appendChild(UI.svg('circle', { cx: P.X(v), cy: P.Y(y[i]), r: showW ? E.clamp(9 / Math.sqrt(v), 2, 9) : 4, fill: 'rgba(31,95,168,.35)', stroke: C.blue, 'stroke-width': 0.7 })));
      P.fn(v => 1 + 0.5 * v, { color: C.green, width: 2.5, dash: '6 5' });
      P.fn(v => ols.coef[0] + ols.coef[1] * v, { color: C.orange, width: 3 });
      P.fn(v => wls.coef[0] + wls.coef[1] * v, { color: C.purple, width: 3 });
      out.innerHTML = `True: \\(y = 1 + 0.5x + u\\) with \\(\\text{Var}(u\\mid x) = \\sigma^2 x\\)<br>` +
        `<span style="color:${C.orange}"><b>OLS</b></span>: \\(\\hat\\beta_1 = ${E.fmt(ols.coef[1], 3)}\\) &nbsp; <span style="color:${C.purple}"><b>WLS</b></span>: \\(\\hat\\beta_1 = ${E.fmt(wls.coef[1], 3)}\\)<br>` +
        `<span class="muted small">WLS divides everything by \\(\\sqrt{x}\\), i.e. gives small (precise) observations more weight. Both are unbiased; WLS is more precise. Press "Run 300 samples".</span>`;
      UI.renderMath(out);
    }
    function compare() {
      const bo = [], bw = [];
      for (let k = 0; k < 300; k++) {
        const { x, y } = sample(1000 + k);
        bo.push(E.ols(y, { x }).coef[1]);
        bw.push(E.ols(y, { x }, { weights: x.map(v => 1 / v) }).coef[1]);
      }
      out.innerHTML = `<b>300 samples</b> from the same DGP:<br>` +
        `<span style="color:${C.orange}"><b>OLS</b></span>: mean ${E.fmt(E.mean(bo), 3)}, sd <b>${E.fmt(E.sd(bo), 4)}</b><br>` +
        `<span style="color:${C.purple}"><b>WLS</b></span>: mean ${E.fmt(E.mean(bw), 3)}, sd <b>${E.fmt(E.sd(bw), 4)}</b><br><br>` +
        `<span class="good">Both are unbiased</span>, but WLS is about ${E.fmt(100 * (1 - E.sd(bw) / E.sd(bo)), 0)}% more precise: that is what "OLS is no longer BLUE" means.<br>` +
        `<span class="muted small">This requires knowing \\(h(x)\\). When it is unknown we estimate it (FGLS), and then the efficiency gain is only approximate.</span>`;
      UI.renderMath(out);
    }
    draw();
  });
})();
