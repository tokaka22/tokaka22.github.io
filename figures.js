(() => {
  'use strict';

  const palette = {
    ink: '#1e1c19', red: '#8c2b20', muted: '#756e64', paper: '#f7f4ed',
    serif: '"Newsreader", Georgia, serif',
    mono: '"IBM Plex Mono", monospace'
  };

  // Each illustration is a pure drawing at a given time, in CSS pixels.
  const studies = {
    kepler: { draw: kepler, title: 'Kepler', duration: 11.8 },
    scope: { draw: scope, title: 'SCOPE', duration: 10 },
    harness: { draw: harness, title: 'HarnessSR', duration: 10.5 },
    dass: { draw: dass, title: 'DASS', duration: 10 }
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const players = new Map();
  const holdMs = 3000, dissolveSeconds = 0.6;
  const overlay = document.createElement('canvas');
  const next = overlay.getContext('2d');

  // Start a new illustration when it is readable. A requested replay can start sooner.
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      players.get(entry.target).show(entry.intersectionRatio);
    }
  }, { threshold: [0.01, 0.35, 0.6] });
  const resize = new ResizeObserver(entries => {
    for (const { target } of entries) players.get(target).resize();
  });

  for (const figure of document.querySelectorAll('figure[data-study]')) {
    const study = figure.dataset.study;
    const { draw, title, duration } = studies[study];
    const canvas = figure.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const play = figure.querySelector('.play');
    const repeat = figure.querySelector('.again');
    const slider = figure.querySelector('input[type="range"]');
    let width, height, frame, previous;
    let alarm, deadline, remaining = null;
    let blend = 0, orbit = 0;
    let fraction = 0;
    let manual = false;
    let playing = !reduced.matches;
    let time = playing ? 0 : duration;

    function drawFrame() {
      if (!width) return;
      ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      ctx.clearRect(0, 0, width, height);
      draw(ctx, width, height, time, palette, orbit + time);
      // Dissolve the changed marks without fading the entire illustration to blank paper.
      if (blend > 0) {
        if (overlay.width !== canvas.width || overlay.height !== canvas.height) {
          overlay.width = canvas.width;
          overlay.height = canvas.height;
        }
        next.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
        next.fillStyle = palette.paper;
        next.fillRect(0, 0, width, height);
        draw(next, width, height, 0, palette, orbit + duration);
        ctx.save();
        ctx.globalAlpha = blend * blend * (3 - 2 * blend);
        ctx.drawImage(overlay, 0, 0, width, height);
        ctx.restore();
      }
      if (slider) {
        slider.value = time.toFixed(2);
        slider.style.setProperty('--pct', (100 * time / duration) + '%');
      }
    }

    function fitCanvas() {
      width = canvas.clientWidth;
      if (!width) return;
      height = study === 'kepler' ? (width < 550 ? 284 : Math.max(184, Math.min(232, innerHeight - 540))) : 208;
      const density = Math.max(1.5, Math.min(3, window.devicePixelRatio));
      const x = Math.round(width * density);
      const y = Math.round(height * density);
      if (canvas.width !== x || canvas.height !== y) {
        canvas.style.height = height + 'px';
        canvas.width = x;
        canvas.height = y;
      }
      drawFrame();
    }

    function controls() {
      const finished = time === duration && remaining === null;
      const action = playing ? 'Pause' : finished ? 'Replay' : time ? 'Resume' : 'Play';
      repeat.hidden = finished;
      play.toggleAttribute('data-stop', !playing);
      play.setAttribute('aria-label', action + ' ' + title + ' illustration');
    }

    function tick(now) {
      if (previous === undefined) previous = now;
      const elapsed = now - previous;
      if (elapsed >= 32) {
        previous = now;
        const dt = Math.min(elapsed, 100) / 1000;
        if (remaining === 0) {
          blend += dt / dissolveSeconds;
          if (blend >= 1) {
            orbit += duration;
            remaining = null;
            blend = time = 0;
          }
        } else {
          time = Math.min(duration, time + dt);
          if (time === duration) {
            if (reduced.matches) playing = false;
            else remaining = holdMs;
            controls();
            drawFrame();
            sync();
            return;
          }
        }
        drawFrame();
      }
      frame = requestAnimationFrame(tick);
    }

    // Suspend the countdown as well as the animation when the canvas is out of view.
    function sync() {
      cancelAnimationFrame(frame);
      previous = undefined;
      if (alarm !== undefined) {
        clearTimeout(alarm);
        alarm = undefined;
        if (remaining !== null) remaining = Math.max(0, deadline - performance.now());
      }
      const threshold = manual ? 0.01 : study === 'kepler' ? 0.35 : 0.6;
      if (fraction < threshold || !playing || document.hidden) return;
      if (remaining > 0) {
        deadline = performance.now() + remaining;
        alarm = setTimeout(() => {
          alarm = undefined;
          remaining = 0;
          sync();
        }, remaining);
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function seek(seconds, run) {
      time = seconds;
      blend = orbit = 0;
      remaining = null;
      toggle(run);
      drawFrame();
    }

    function toggle(run) {
      playing = run;
      manual = run;
      if (run && fraction < 0.01) canvas.scrollIntoView({ block: 'nearest' });
      controls();
      sync();
    }

    repeat.setAttribute('aria-label', 'Replay ' + title + ' illustration');
    repeat.addEventListener('click', () => seek(0, true));
    play.addEventListener('click', () => {
      if (time === duration && remaining === null) seek(0, true);
      else toggle(!playing);
    });
    if (slider) {
      slider.max = String(duration);
      slider.addEventListener('input', () => seek(slider.valueAsNumber, false));
    }

    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener('change', () => {
      if (reduced.matches && playing) seek(duration, false);
    });
    players.set(canvas, {
      show(ratio) {
        fraction = ratio;
        sync();
      },
      resize: fitCanvas
    });
    controls();
    fitCanvas();
    resize.observe(canvas);
    visibility.observe(canvas);
  }

  function redraw() {
    for (const player of players.values()) player.resize();
  }
  window.addEventListener('resize', redraw);
  document.fonts.ready.then(redraw);

  function kepler(g, w, h, t, c, clock = t) {
    const { ink, red, muted, paper, serif, mono } = c;
    const { sin, cos, PI, min, max, sqrt } = Math, tau = 2 * PI;
    // NASA JPL semi-major axes (AU) and sidereal periods (years), Mercury to Saturn.
    const planets = [[.387098, .2408467], [.723336, .61519726], [1, 1.0000174], [1.52371, 1.8808476], [5.202887, 11.862615], [9.536676, 29.447498]];
    const clamp = v => min(1, max(0, v)), ease = (v, a, b) => {
      const q = clamp((v - a) / (b - a));
      return q * q * (3 - 2 * q);
    };
    const mobile = w < 550, slim = w < 355;
    const scale = mobile ? min(w * .25, 111) : min(191, w * .199), cx = mobile ? scale + 4 : w * .222, cy = mobile ? 58 : h / 2 - 1;
    const rx = scale * .928, ry = min(mobile ? 42 : h * .37, scale * .58), tilt = -.19;
    const axis = mobile ? 26 : w * .50, end = w - (mobile ? 9 : 14), base = h - 30, top = mobile ? 136 : 27;
    const X = a => axis + (end - axis) * a / 10.35, Y = T => base - (base - top) * T / 31;
    const line = (x, y, x2, y2, col = ink, width = 1, alpha = 1, dash = []) => {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2, y2);
      stroke(col, width, alpha, dash);
    };
    function stroke(col, width, alpha = 1, dash = []) {
      g.strokeStyle = col;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.setLineDash(dash);
      g.stroke();
    }
    const dot = (x, y, r, col, a = 1) => {
      g.beginPath();
      g.arc(x, y, r, 0, tau);
      g.globalAlpha = a;
      g.fillStyle = col;
      g.fill();
    };
    const oval = (x, y, a, b, rot, col, width, opacity = 1, u = 0, v = tau) => {
      g.beginPath();
      g.ellipse(x, y, a, b, rot, u, v);
      stroke(col, width, opacity);
    };
    const label = (s, x, y, col = muted, align = 'left', size = 11, math = false, opacity = 1) => {
      g.font = (math ? 'italic ' : '') + size + 'px ' + (math ? serif : mono);
      g.globalAlpha = opacity;
      g.fillStyle = col;
      g.textBaseline = 'middle';
      g.textAlign = align;
      g.fillText(s, x, y);
    };
    const pos = (r, a) => [cx + r * (rx * cos(a) * cos(tilt) - ry * sin(a) * sin(tilt)), cy + r * (rx * cos(a) * sin(tilt) + ry * sin(a) * cos(tilt))];
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    let seed = 5517;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < (mobile ? 54 : 151); i++) {
      const x = (rand() * 2 - 1) * scale * .99, y = (rand() * 2 - 1) * (mobile ? 57 : h * .43);
      if (Math.hypot(x / rx, y / ry) < .55)
        continue;
      const a = rand(), xx = cx + x, yy = cy + y;
      if (a > .95) {
        line(xx - 2.3, yy, xx + 2.3, yy, ink, .8, .62);
        line(xx, yy - 3.6, xx, yy + 3.6, ink, .8, .62);
      }
      else
        dot(xx, yy, .37 + rand() * .53, ink, .12 + rand() * .35);
    }
    const orb = [.21, .31, .422, .557, .76, 1], locs = [];
    for (let n = 0; n < 120; n++) {
      const p = n * tau / 120;
      line(...pos(1.037, p), ...pos(n % 10 === 0 ? 1.085 : 1.054, p), ink, n % 10 === 0 ? .9 : .65, .45);
    }
    for (let i = 0; i < 6; i++) {
      const r = orb[i], ang = [.6, 4.76, 2.72, 1.5, 2.3, -.6][i] - tau * clock * .072 / planets[i][1];
      oval(cx, cy, rx * r, ry * r, tilt, ink, i === 5 ? .95 : .78, i === 5 ? .7 : .46);
      oval(cx, cy, rx * r, ry * r, tilt, i === 5 ? red : ink, 1.2, .86, ang, ang + .42);
      locs.push(pos(r, ang));
    }
    // Small, engraved solar disc.
    const sun = min(10, rx * .061);
    for (let i = 0; i < 52; i++) {
      const a = tau * i / 52, l = sun * (i % 4 === 0 ? 2 : i % 2 === 0 ? 1.62 : 1.38);
      line(cx + sun * 1.12 * cos(a), cy + sun * 1.12 * sin(a), cx + l * cos(a), cy + l * sin(a), red, i % 2 ? .55 : .95, .86);
    }
    dot(cx, cy, sun, red);
    oval(cx, cy, sun * .83, sun * .83, 0, paper, .7, .82);
    for (let j = -4; j < 5; j++) {
      const yy = j * sun * .16, d = sqrt(.53 * sun * sun - yy * yy);
      line(cx - d, cy + yy, cx + d, cy + yy, paper, .45, .48);
    }
    for (let i = 0; i < 6; i++) {
      const [x, y] = locs[i], r = [2.4, 3.4, 3.9, 3.1, 9, 7.4][i] * (mobile ? .76 : 1);
      g.save();
      g.translate(x, y);
      g.rotate(i === 5 ? -.43 : .17);
      if (i === 5) {
        oval(0, 0, r * 2.12, r * .58, 0, ink, 1.1);
        oval(0, 0, r * 1.82, r * .46, 0, red, 1.4);
      }
      dot(0, 0, r + .6, paper);
      const shade = g.createRadialGradient(-r * .5, -r * .45, 0, -r * .16, -r * .1, r * 1.2);
      shade.addColorStop(0, paper);
      shade.addColorStop(.57, i === 5 ? red : muted);
      shade.addColorStop(1, ink);
      dot(0, 0, r, shade);
      oval(0, 0, r, r, 0, i === 5 ? red : ink, .8);
      if (i === 4)
        for (let k = -3; k <= 3; k++) {
          const yy = r * k / 4.3, xx = sqrt(r * r - yy * yy);
          line(-xx, yy, xx, yy, k % 2 ? ink : paper, 1.15, .63);
        }
      if (i === 5) {
        oval(0, 0, r * 2.12, r * .58, 0, ink, 1.15, 1, 0, PI);
        oval(0, 0, r * 1.95, r * .53, 0, paper, 1.25, 1, 0, PI);
        oval(0, 0, r * 1.8, r * .46, 0, red, 1.15, 1, 0, PI);
      }
      g.restore();
    }
    // The measured periods stay distinct from the power-law prediction.
    for (let k of [0, 10, 20, 30]) {
      if (k > 0)
        line(axis, Y(k), end, Y(k), muted, .75, .24, [2, 4]);
      label(String(k), axis - 7, Y(k), muted, 'right', 11);
    }
    line(axis, top - 4, axis, base, ink, .9, .52);
    line(axis, base, end, base, ink, .9, .52);
    label('T (yr)', axis - 2, top - 15, muted, 'left');
    for (let k = 2; k <= 8; k += 2) {
      line(X(k), base, X(k), base + 4, ink, .8, .6);
      if (k < 8 || end - axis > 320)
        label(String(k), X(k), base + 15, muted, 'center');
    }
    label('a (AU)', end + 2, base + 15, muted, 'right');
    const phase = t < 3.55 ? 0 : t < 5.35 ? 1 : 2;
    const fin = ease(t, 5.35, 5.92), hold = ease(t, 8.55, 8.92), pred = ease(t, 7.4, 7.85);
    const px = mobile ? (cx + scale + w) * .5 : axis + min(33, (end - axis) * .08), py = mobile ? 40 : 51;
    const eqSize = mobile ? (slim ? 29 : 33) : w < 670 ? 29 : 36;
    const anchor = mobile ? 'center' : 'left';
    const first = 1 - ease(t, 3.28, 3.63), second = ease(t, 3.39, 3.77) * (1 - ease(t, 5.12, 5.46));
    label('T = a', px, py, muted, anchor, eqSize, true, first);
    label('T = a²', px, py, muted, anchor, eqSize, true, second);
    label('T² = a³', px, py, red, anchor, eqSize, true, fin);
    const infoY = py + 27;
    const predicted = Math.pow(planets[5][0], 1.5).toFixed(3);
    const compact = mobile || w < 765;
    if (t < 7.4)
      label(phase === 2 ? 'Kepler’s third law' : phase === 0 ? 'Candidate 01' : 'Candidate 02', px, infoY, muted, anchor, 11, false, 1 - ease(t, 7.1, 7.4));
    label((compact ? 'Model  ' : 'Predicted  ') + predicted + ' yr', px, infoY, muted, anchor, 11, false, pred);
    label((compact ? 'Data   ' : 'Observed   ') + planets[5][1].toFixed(3) + ' yr', px, infoY + 16, red, anchor, 11, false, hold);
    function curve(p, until, alpha, col, width, dash = []) {
      if (alpha <= 0)
        return;
      g.beginPath();
      for (let i = 0; i <= 130; i++) {
        const a = .09 + (until - .09) * i / 130;
        g.lineTo(X(a), Y(a ** p));
      }
      stroke(col, width, alpha, dash);
    }
    curve(1, 9.86, first * .72, muted, 1.35, [4, 4]);
    curve(2, 5.56, second * .85, muted, 1.4, [4, 4]);
    const reach = ease(t, 5.36, 7.64);
    curve(1.5, .15 + 9.68 * reach, fin, red, 2.0);
    const [sa, st] = planets[5], sx = X(sa), sy = Y(st);
    if (pred > 0) {
      line(sx, sy + 7, sx, base, red, .85, .43 * pred, [2, 4]);
      oval(sx, Y(sa ** 1.5), 6, 6, 0, red, 1.15, pred);
      label('Saturn', sx - 12, sy - 10, red, 'right', 11, false, pred);
    }
    for (let i = 0; i < 6; i++) {
      const [a, period] = planets[i], x = X(a), y = Y(period);
      const d = i === 5 ? 7.66 : .5 + i * .36, u = ease(t, d, d + (i === 5 ? 1.11 : .95));
      const [ox, oy] = locs[i];
      if (u > 0 && u < 1) {
        const dx = ox + (x - ox) * u, dy = oy + (y - oy) * u - sin(PI * u) * (mobile ? 15 : 41);
        dot(dx, dy, 5.5, red, .14);
        dot(dx, dy, 2.7, red);
      }
      const alp = i === 5 ? hold : .56 + .44 * u;
      const r = i === 5 ? 3.5 : i === 4 ? 3.9 : mobile ? 2.65 : 3.1;
      dot(x, y, r + 1, paper, alp);
      dot(x, y, r, i === 5 ? red : ink, alp);
      if (i === 2)
        label('Earth', x + 4, y - 16, muted, 'center', 11, false, alp);
      if (i === 4)
        label('Jupiter', x + 9, y + 12, muted, 'left', 11, false, alp);
    }
    if (t > 8.5 && t < 10.2) {
      const p = ease(t, 8.5, 10.2);
      oval(sx, sy, 7 + 14 * p, 7 + 14 * p, 0, red, 1, .7 * (1 - p));
    }
    g.restore();
  }

  function scope(ctx, w, h, t, c) {
    const { ink, red, muted, paper, serif, mono } = c;
    const small = w < 345, l = 24, r = w - 26, top = 40, base = h - 38, mid = top + (base - top) * .414;
    const X = x => l + x * (r - l) / 3, Y = y => mid - y * (base - top) / 2.85;
    const a = Math.sin, b = x => x - x * x * x / 6;
    const smooth = v => (v = Math.min(1, Math.max(0, v)), v * v * (3 - 2 * v));
    const signal = smooth((t - 6.1) / .65);
    const reject = smooth((t - 6.8) / .75);
    const x = 2.23 + .77 * smooth(t / 4.8), px = X(x), high = Y(a(x)), low = Y(b(x));
    const labelSize = (small ? 11 : 12) + 'px ' + mono;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.font = 'italic 100px ' + serif;
    const size = Math.min(small ? 17 : 19, (.495 * w - l - 34) * 100 / ctx.measureText('y = sin x').width, (.505 * w - 32) * 100 / ctx.measureText('y = x − x³/6').width);
    const math = 'italic ' + size + 'px ' + serif;
    function stroke(color, width, opacity, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.globalAlpha = opacity;
      ctx.stroke();
    }
    function segment(x1, y1, x2, y2, ...args) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      stroke(...args);
    }
    function mark(x, y, r, color, alpha = 1, edge = null, sw = 1) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fill();
      if (edge)
        stroke(edge, sw, alpha);
    }
    function text(s, x, y, font, color, align = 'left', alpha = 1) {
      ctx.font = font;
      ctx.textBaseline = 'middle';
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.fillText(s, x, y);
    }
    // A matched pair of functions near zero. The dashed model is the cubic Taylor polynomial.
    const legend = (x, s, color, dash, opacity) => {
      segment(x, 16, x + 21, 16, color, 1.75, opacity, dash);
      text(s, x + 28, 16, math, color, 'left', opacity);
    };
    legend(l, 'y = sin x', red, [], 1);
    legend(.495 * w, 'y = x − x³/6', ink, [4, 3], 1 - .53 * reject);
    for (const y of [-1, 0, 1]) {
      segment(l, Y(y), w - 11, Y(y), muted, .8, y === 0 ? .55 : .24, y === 0 ? [] : [2, 4]);
      text(y < 0 ? '−1' : String(y), l - 7, Y(y), labelSize, muted, 'right');
    }
    segment(l, top, l, base, muted, .8, .56);
    for (const v of [1, 2]) {
      segment(X(v), top, X(v), base, muted, .7, .2, [2, 4]);
      segment(X(v), mid - 3, X(v), mid + 3, muted, .9, .66);
    }
    text('x', w - 3, mid + 11, 'italic 15px ' + serif, muted, 'right');
    // Hatch the area of disagreement. Its width grows monotonically on [0,3].
    const curve = (f, reverse = false) => {
      for (let i = 0; i <= 120; i++) {
        const q = (reverse ? 120 - i : i) / 40;
        ctx.lineTo(X(q), Y(f(q)));
      }
    };
    ctx.save();
    ctx.beginPath();
    curve(a);
    curve(b, true);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha = .055 - .03 * reject;
    ctx.fillStyle = red;
    ctx.fillRect(l, top, r - l, base - top);
    for (let u = l; u < r + base - top; u += 5.5)
      segment(u, top, u - base + top, base, red, .72, .2 - .1 * reject);
    ctx.restore();
    ctx.beginPath();
    curve(b);
    stroke(ink, 1.65, .91 - .56 * reject, [5, 4]);
    ctx.beginPath();
    curve(a);
    stroke(red, small ? 1.85 : 2.05, 1);
    // Synthetic measurements whose uncertainty intervals contain both predictions.
    const samples = [.11, .31, .52, .76, 1.02, 1.26, 1.48];
    samples.forEach((q, j) => {
      const u = X(q), v = Y((a(q) + b(q)) / 2 + .024 * Math.sin(4 * j + 1)), d = (mid - Y(.11));
      segment(u, v - d, u, v + d, ink, .85, .83);
      for (const side of [-1, 1])
        segment(u - 2, v + d * side, u + 2, v + d * side, ink, .85, .83);
      mark(u, v, 3.35, ink, 1, paper, 1.05);
    });
    const pulse = smooth((t - 4.6) / .7) * (1 - smooth((t - 5.8) / .55));
    segment(px, top, px, base + 5, red, .88, .58, [2, 3]);
    segment(px, high, px, low, red, 1.3, .8 - .55 * reject);
    if (low - high > 34) {
      const deltaAlpha = smooth((low - high - 34) / 16) * (1 - reject);
      text('Δ', px + 7, (high + low) / 2, 'italic 16px ' + serif, red, 'left', deltaAlpha);
    }
    mark(px, high, 4.2, paper, 1, red, 1.45);
    mark(px, low, 4.2, paper, 1 - reject, ink, 1.3);
    if (pulse > 0) {
      mark(px, high, 8 + 3 * pulse, red, .12 * pulse);
      mark(px, low, 8 + 3 * pulse, ink, .1 * pulse);
    }
    if (signal > 0) {
      const z = smooth((t - 6.1) / .95);
      mark(px, high, 8 + 12 * z, red, .16 * signal * (1 - z));
      mark(px, high, 9, paper, signal, red, 1.25);
      mark(px, high, 4.5, red, signal);
    }
    if (reject > 0) {
      for (const s of [-1, 1])
        segment(px - 5, low + s * 5, px + 5, low - s * 5, muted, 1.75, reject);
    }
    text('x*', px, base + 18, 'italic 17px ' + serif, red, 'center');
    const captions = ['Compare predictions', 'Test at x*', 'Data favor sin x'];
    const locked = smooth((t - 4.3) / .5);
    [1 - locked, locked - reject, reject].forEach((alpha, i) => {
      if (alpha > .5)
        text(captions[i], l, base + 18, labelSize, i === 2 ? red : muted, 'left', 2 * alpha - 1);
    });
    ctx.restore();
  }

  function harness(ctx, w, h, t, c) {
    const { ink, muted, red, paper, serif } = c;
    const step = (a, b) => {
      let u = Math.max(0, Math.min(1, (t - a) / (b - a)));
      return u * u * (3 - 2 * u);
    };
    const pt = (x, y, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    };
    const line = (a, b, x, y, color = ink, d = .8, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = d;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    const text = (s, x, y, size, color = ink) => {
      ctx.fillStyle = color;
      ctx.font = 'italic ' + size + 'px ' + serif;
      ctx.fillText(s, x, y);
    };
    const ring = (x, y, r, color, d, from = 0, to = 2 * Math.PI) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = d;
      ctx.beginPath();
      ctx.arc(x, y, r, from, to);
      ctx.stroke();
    };
    const s = Math.min(1.1, w / 354), l = .155 * w, m = .5 * w, r = w - l, y = h * .424;
    const edit = step(4.4, 5.1), revise = step(5.42, 7.15);
    const sq = step(7.1, 7.6), fit = step(7.95, 8.75);
    const test = step(9.1, 9.8);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // The original prompt gains a handwritten clause.
    const fs = Math.min(20, w / 16);
    ctx.font = 'italic ' + fs + 'px ' + serif;
    const a = 'Fit a curve.', b = 'Check residuals.', aw = ctx.measureText(a).width, bw = ctx.measureText(b).width;
    const start = m - (aw + (bw + 9) * edit) * .5;
    text(a, start + aw / 2, 29, fs);
    ctx.save();
    ctx.beginPath();
    ctx.rect(start + aw + 5, 3, (bw + 7) * step(4.78, 5.7) * edit, 40);
    ctx.clip();
    ctx.globalAlpha = edit;
    text(b, start + aw + 9 + bw / 2, 29, fs, red);
    ctx.restore();
    line(start + aw + 8, 35, start + aw + 8 + bw * step(5.05, 5.8) * edit, 33, red, .88, edit * .85);
    const panel = (cx) => {
      ctx.save();
      ctx.translate(cx, y);
      ctx.scale(s, s);
    };
    panel(l);
    // Slipped sheets and a folded corner.
    ctx.save();
    ctx.rotate(-.13);
    ctx.strokeStyle = muted;
    ctx.lineWidth = .8;
    ctx.strokeRect(-25, -32, 49, 60);
    for (let i = 0; i < 8; i++)
      line(-22 + i * 3, -32, -25 + i * 3, -29, muted, .45);
    ctx.restore();
    ctx.fillStyle = paper;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-24, -29);
    ctx.lineTo(15, -29);
    ctx.lineTo(26, -18);
    ctx.lineTo(26, 31);
    ctx.lineTo(-24, 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    line(15, -29, 15, -18);
    line(15, -18, 26, -18);
    for (let i = 1; i <= 4; i++)
      line(15, -18 - 2 * i, 26 - 2 * i, -18 - 2 * i, muted, .5);
    line(-17, -20, -1, -20, red, 1.25);
    line(-17, -15, 8, -15, muted, .75);
    text('ax', -11, 6, 16);
    text('+ b', 11, 6, 16);
    ctx.globalAlpha = sq;
    text('2', -1, -2, 11, red);
    ctx.restore();
    panel(l);
    line(-17, 16, 19, 16, muted, .75);
    line(-17, 21, 6, 21, muted, .75);
    ctx.restore();
    panel(m);
    // A curved signal and the current hypothesis.
    line(-33, 28, 33, 28);
    line(-32, -30, -32, 29);
    for (let i = -25; i <= 30; i += 5)
      line(i, 28, i, i % 10 === 0 ? 24 : 26, muted, .65);
    for (let j = -25; j <= 25; j += 5)
      line(-32, j, j % 10 === 0 ? -28 : -30, j, muted, .65);
    const curve = (x, k) => -.5 + k * (17.5 - 42 * x * x);
    for (let j = -4; j <= 4; j++) {
      const u = j / 4;
      line(27 * u, curve(u, 1), 27 * u, curve(u, fit), muted, .85, .55);
      pt(27 * u, curve(u, 1), 2.05, ink);
    }
    ctx.beginPath();
    ctx.strokeStyle = red;
    ctx.lineWidth = 1.7;
    for (let i = -28; i <= 28; i++)
      ctx.lineTo(i, curve(i / 27, fit));
    ctx.stroke();
    ctx.restore();
    panel(r);
    // Brass magnifier over the residuals.
    const lens = -5, ly = -5;
    line(11, 11, 31, 31, ink, 7);
    line(11, 11, 31, 31, muted, 4.7);
    line(12, 10, 32, 30, paper, .9);
    for (let i = 15; i <= 18; i += 3)
      line(i - 3, i + 3, i + 3, i - 3, ink, 1.4);
    pt(lens, ly, 26, paper);
    ring(lens, ly, 26, ink, 1.12);
    ring(lens, ly, 23, ink, .8);
    ring(lens, ly, 24.4, muted, 1.5, .24, 2.65);
    ring(lens, ly, 20, muted, .6, 3.52, 4.37);
    ring(lens, ly, 19, muted, .45, 3.82, 4.14);
    line(-25, -5, 15, -5, muted, .76);
    for (let j = -3; j <= 3; j++) {
      const x = -5 + 5.5 * j, v = -5 + (1 - test) * (7 - j * j * 1.8);
      line(x, -5, x, v, muted, .7);
      pt(x, v, 1.65, red);
    }
    ctx.restore();
    for (const [x, label] of [[l, 'Propose'], [m, 'Fit'], [r, 'Test']])
      text(label, x, 154, Math.min(19, 15 + s * 3));
    for (const [x1, x2, q] of [[l + 36 * s, m - 40 * s, 0], [m + 40 * s, r - 40 * s, 1]]) {
      line(x1, y, x2, y, muted, .92);
      line(x2 - 5, y - 3, x2, y, muted);
      line(x2 - 5, y + 3, x2, y, muted);
      for (let j = 0; j < 2; j++) {
        const tt = (j ? 7.32 : 1.1) + q * (j ? 1.08 : 1.55), u = step(tt, tt + .8);
        if (u > 0 && u < 1)
          pt(x1 + (x2 - x1) * u, y, 2.5, red);
      }
    }
    const base = h - 22, corner = 10;
    ctx.beginPath();
    ctx.moveTo(r, 165);
    ctx.lineTo(r, base - corner);
    ctx.quadraticCurveTo(r, base, r - corner, base);
    ctx.lineTo(l + corner, base);
    ctx.quadraticCurveTo(l, base, l, base - corner);
    ctx.lineTo(l, 165);
    ctx.strokeStyle = muted;
    ctx.lineWidth = .8;
    ctx.globalAlpha = .43;
    ctx.setLineDash([2, 4]);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const len = r - l + (base - 165) * 2 - 11;
    ctx.setLineDash([revise * len, len + 2]);
    ctx.lineWidth = 1.26;
    ctx.strokeStyle = red;
    ctx.stroke();
    ctx.setLineDash([]);
    for (const dir of [-1, 1])
      line(l + dir * 3, 171, l, 165, red, 1.2, Math.max(0, revise * 8 - 7));
    ctx.fillStyle = paper;
    ctx.fillRect(m - 31, base - 9, 62, 18);
    text('Revise', m, base + 5, 16, revise > .55 ? red : muted);
    ctx.restore();
  }

  function dass(ctx, w, h, t, c) {
    ctx.save();
    ctx.scale(1, h / 224);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const pitch = w / 5, s = Math.min(23, pitch * 0.32), size = Math.min(31, w / 11.6);
    const terms = ['x³', 'sin x', 'ln x', '√x', '1/x', 'tan x', 'x⁴', 'x²', 'eˣ', 'sin 2x', '|x|', 'x⁵', 'cos 2x', 'cos x', '1/x²'];
    const picks = [1, 7, 13], names = ['y', '=', terms[1], '+', terms[7], '−', terms[13]];
    const ease = v => (v = Math.max(0, Math.min(1, v)), v * v * (3 - 2 * v));
    const phase = [t + 1.45, t - 3.4, t - 7.5];
    const font = (f, i) => (i ? 'italic ' : '') + f + 'px ' + c.serif;
    function word(str, x, y, f, color, a, paint = true) {
      const op = str.match(/^(sin|cos|ln|tan) (.+)$/);
      const pieces = op ? [[op[1], false], [op[2], true]] : [[str, !['=', '+', '−'].includes(str)]];
      let width = 0;
      for (const p of pieces) {
        ctx.font = font(f, p[1]);
        p[2] = ctx.measureText(p[0]).width;
        width += p[2];
      }
      const gap = op ? 0.16 * f : 0;
      width += gap;
      if (paint) {
        ctx.globalAlpha = a;
        ctx.fillStyle = color;
        let dx = x - width / 2;
        for (const p of pieces) {
          ctx.font = font(f, p[1]);
          ctx.fillText(p[0], dx + p[2] / 2, y);
          dx += p[2] + gap;
        }
      }
      return width;
    }
    const gap = 0.28 * size, widths = names.map(v => word(v, 0, 0, size, c.ink, 0, false));
    const natural = widths.reduce((a, b) => a + b) + gap * 6, scale = Math.min(1, (w - 16) / natural);
    let dx = (w - natural * scale) / 2;
    const centers = widths.map(v => {
      const x = dx + v * scale / 2;
      dx += (v + gap) * scale;
      return x;
    });
    function stroke(color, weight, alpha) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = weight;
      ctx.strokeStyle = color;
      ctx.stroke();
    }
    function loop(x, y, r, b, k, amount) {
      const tilt = [-0.14, 0.092, -0.105][k];
      ctx.beginPath();
      const n = Math.ceil(amount * 104);
      for (let i = 0; i <= n; i++) {
        const u = i / 104, theta = 2 * Math.PI * (1.115 * u - 0.315);
        const X = r * (1 + 0.022 * Math.sin(3 * theta + k)) * Math.cos(theta);
        const Y = b * (1 + 0.043 * Math.sin(2 * theta + k)) * Math.sin(theta) + tilt * X;
        ctx.lineTo(x + X + 1.9 * u, y + Y - 2.45 * u);
      }
      stroke(c.red, 1.48, 0.93);
    }
    function trace(x, y, b, tx, k, p, a) {
      const via = (k + 2) * pitch, ex = tx, ey = 161;
      const x0 = x + (k === 2 ? 0 : 5), y0 = y + b;
      const x1 = k === 2 ? x0 : via, y1 = y0 + 9;
      const x2 = k === 2 ? tx : via, y2 = 142;
      const evalAt = u => {
        const v = 1 - u;
        const cubic = (A, B, C, D) => A * v * v * v + 3 * B * v * v * u + 3 * C * v * u * u + D * u * u * u;
        return [cubic(x0, x1, x2, ex), cubic(y0, y1, y2, ey)];
      };
      ctx.beginPath();
      for (let j = 0; j <= 50; j++)
        ctx.lineTo(...evalAt(j * p / 50));
      stroke(c.red, 0.93, a * (0.37 + 0.23 * (1 - p)));
      const xy = evalAt(p);
      ctx.beginPath();
      ctx.arc(...xy, 1.85 + 1.6 * Math.sin(p * Math.PI), 0, Math.PI * 2);
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = c.red;
      ctx.fill();
    }
    for (let i = 0; i < terms.length; i++) {
      const x = (i % 5 + 0.5) * pitch, y = 25 + Math.floor(i / 5) * 44;
      const k = picks.indexOf(i), str = terms[i];
      const f = Math.min(s, s * (pitch - 10) / word(str, 0, 0, s, c.ink, 0, false));
      const show = k < 0 ? 0 : ease(phase[k] / 0.74);
      const width = word(str, x, y, f, show > 0.3 ? c.red : c.ink, 0.64 + 0.36 * show);
      if (show > 0) {
        const b = Math.min(18.4, 0.52 * f + 6.8), r = Math.min(pitch / 2 - 2, width / 2 + 8.2);
        loop(x - 1, y + 0.4, r, b, k, show);
        const p = ease((phase[k] - 0.64) / 0.82);
        if (p > 0)
          trace(x, y, b, centers[k * 2 + 2], k, p, show);
      }
    }
    for (let i = 0; i < names.length; i++) {
      const k = Math.floor((i - 1) / 2);
      const active = i < 2 ? 1 : ease((phase[k] - 0.98) / 0.47);
      const x = centers[i], y = 187;
      if (i >= 2 && i % 2 === 0 && active < 1) {
        const r = widths[i] * scale / 2;
        ctx.beginPath();
        ctx.moveTo(x - r, y + 9);
        ctx.lineTo(x + r, y + 9);
        stroke(c.muted, 0.9, (1 - active) * 0.42);
      }
      if (i >= 3 && i % 2 === 1 && active < 1)
        word(names[i], x, y, size * scale, c.muted, 0.42 * (1 - active));
      if (active > 0)
        word(names[i], x, y - (1 - active) * 5, size * scale, i >= 2 && i % 2 === 0 ? c.red : c.ink, active);
    }
    ctx.restore();
  }
})();
