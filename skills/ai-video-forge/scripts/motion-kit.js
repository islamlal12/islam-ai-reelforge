/* ═══ motion-kit.js — حزمة موشن قرافيكس بمستوى الشوريلز (v3.6 · 27 سبتمبر 2026) ═══
   طلب المستخدم بعد مشهد الإثبات: «نبي الحركة الديناميكية هذي… لما أتكلم بنص الشاشة، أو كرت صغير تحت، أو لما أختفي».
   كل مكوّن = دالة بالزمن MK.xxx(t, o) ترسم على X (كانفس المحرّك) داخل صندوق o.box={x,y,w,h} — فيركب على أي وضع:
     R_DOWN  → داخل panelIn (صندوق 130..950 × 278..458، يتكبّر 1.2 وحده)
     R_LOWER → صندوق كبير فوق الكرت الصغير: {x:60,y:170,w:960,h:1150}
     R_OFF   → الشاشة كلها: {x:60,y:170,w:960,h:1400}
   الوقت: o.s = بداية الدخول (ثبّتها على توقيت الكلمة: wordsOf(i)[j].s)، o.e = نهاية (اختياري — يطلع بهدوء 0.4ث تخلص عندها: حطها آخر كلمة + 0.45).
   التحميل بـcompose.html تحت سكربت المحرّك:  <script src="motion-kit.js"></script>
   الدليل الكامل والوصفات: references/motion-kit.md */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  // أدوات المحرّك لو موجودة، وإلا بدائل (عشان الحزمة تشتغل بصفحة تجربة لحالها)
  const cl = G.cl || ((v, a, b) => Math.max(a, Math.min(b, v)));
  const lerp = G.lerp || ((a, b, k) => a + (b - a) * k);
  const pr = G.pr || ((t, a, b) => cl((t - a) / (b - a), 0, 1));
  const eo = k => 1 - Math.pow(1 - k, 3);
  const eExpo = k => k >= 1 ? 1 : 1 - Math.pow(2, -10 * k);
  const eBack = k => { const s = 1.7; k = k - 1; return k * k * ((s + 1) * k + s) + 1; };
  const spring = k => k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(12 * k);
  const C = () => G.X;                                  // كانفس المحرّك
  const col = n => ({ BG: G.BG || '#FFFFFF', INK: G.INK || '#0F172A', ACC: G.ACC || '#0C68E9', CLAY: G.CLAY || '#F97316', MUT: G.MUT || '#64748B' })[n];
  const font = (w, s) => w + ' ' + s + 'px ' + (G.FONT || 'Cairo');
  const rrp = (x, y, w, h, r) => { const X = C(); X.beginPath(); X.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); };
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const kfmt = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1000 ? (v / 1000).toFixed(1) + 'K' : String(Math.round(v));
  /* 6.1 (ماجد 20 أكتوبر: «الموشن يخلص مع صوتي ويختفي على طول»): الطلعة 0.4ث بهدوء (كانت 0.25 خطية) وتخلص عند o.e —
     فحط o.e = آخر كلمة بجملته + 0.45 (مشاهدك تحرس t>e، فالطلعة لازم تخلص قبلها) */
  const OUTD = 0.4, eio = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  const out = (t, o) => o.e ? 1 - eio(pr(t, o.e - OUTD, o.e)) : 1;    // تلاشي الخروج
  const live = (t, o) => t >= o.s - 0.01 && (!o.e || t <= o.e);
  const shadow = (b, y, a) => { const X = C(); X.shadowColor = 'rgba(0,0,0,' + a + ')'; X.shadowBlur = b; X.shadowOffsetY = y; };
  const noShadow = () => { const X = C(); X.shadowColor = 'transparent'; X.shadowBlur = 0; X.shadowOffsetY = 0; };

  const MK = {};
  MK.ease = { eo, eExpo, eBack, spring };

  /* 🖼️ حل ورسم الأيقونات المخزنة محلياً (PNG) مع الحفاظ على نسبة الأبعاد — بديل نظيف للإيموجي */
  const _normIconKey = s => String(s || '').trim().toLowerCase().replace(/^icon:/, '').replace(/\.png$/i, '');
  const _compactIconKey = s => _normIconKey(s).replace(/[\s_.-]+/g, '');
  MK.resolveIcon = function (ref) {
    if (!ref) return null;
    if (typeof ref !== 'string') {
      return (typeof ref === 'object' && ref.naturalWidth > 0) ? ref : null;
    }
    if (typeof G.getIcon === 'function') {
      const hit = G.getIcon(ref);
      if (hit && hit.naturalWidth > 0) return hit;
    }
    const k = _normIconKey(ref), kc = _compactIconKey(ref);
    if (!k) return null;
    for (const store of [G.ICONS, G.ICONS_RAW, G.MOTION && G.MOTION.state && G.MOTION.state.images]) {
      if (!store || typeof store !== 'object') continue;
      const direct = store[k] || store[kc];
      if (direct && direct.naturalWidth > 0) return direct;
      for (const sk of Object.keys(store)) {
        const skn = _normIconKey(sk);
        if (skn === k || _compactIconKey(sk) === kc) {
          const im = store[sk];
          if (im && im.naturalWidth > 0) return im;
        }
      }
    }
    return null;
  };

  MK.drawIcon = function (ref, cx, cy, size, opts) {
    const im = MK.resolveIcon(ref);
    if (!im) return false;
    const X = C();
    if (!X) return false;
    opts = opts || {};
    const sz = size || 64, pad = opts.pad ?? 0;
    const x = cx - sz / 2, y = cy - sz / 2;
    const r = opts.radius !== undefined ? opts.radius : 0;
    X.save();
    if (opts.alpha != null) X.globalAlpha *= opts.alpha;
    if (opts.shadow) {
      if (opts.shadow === true) shadow(24, 8, 0.16);
      else shadow(opts.shadow.b ?? 24, opts.shadow.y ?? 8, opts.shadow.a ?? 0.16);
    }
    if (opts.bg) { X.fillStyle = opts.bg; rrp(x, y, sz, sz, r); X.fill(); noShadow(); }
    if (opts.border) { X.strokeStyle = opts.border; X.lineWidth = opts.borderWidth || 2; rrp(x, y, sz, sz, r); X.stroke(); }
    if (r > 0 || opts.clip) { rrp(x, y, sz, sz, r); X.clip(); }
    const isz = Math.max(1, sz - pad * 2);
    const sc = Math.min(isz / im.naturalWidth, isz / im.naturalHeight);
    const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
    X.imageSmoothingEnabled = true; X.imageSmoothingQuality = 'high';
    X.drawImage(im, cx - dw / 2, cy - dh / 2, dw, dh);
    X.restore();
    return true;
  };

  /* 🔢 عدّاد بعجلات — كل خانة بعرض ثابت وتدوّر؛ يخبط بآخره (تكبير + ارتداد). o: {s, dur, val, cx, cy, size, color, prefix, suffix, slam} */
  MK.odometer = function (t, o) {
    if (!live(t, o)) return; const X = C(), dur = o.dur || 1.9, size = o.size || 160;
    const k = pr(t, o.s, o.s + dur), v = (o.val || 0) * eExpo(k), speed = k > 0 && k < 1 ? 1 - k : 0;
    const sl = o.slam === false ? 0 : pr(t, o.s + dur, o.s + dur + 0.35), sc = sl > 0 && sl < 1 ? 1 + 0.12 * Math.sin(sl * Math.PI) * (1 - sl) : 1;
    X.save(); X.globalAlpha *= out(t, o); X.translate(o.cx, o.cy); X.scale(sc, sc);
    X.font = font(900, size); X.textBaseline = 'alphabetic'; X.direction = 'ltr'; X.textAlign = 'center';
    const dw = Math.max(...'0123456789'.split('').map(d => X.measureText(d).width)), cw = X.measureText(',').width * 0.9;
    const s = (o.prefix || '') + fmt(v) + (o.suffix || ''), chars = s.split('');
    let tw = 0; chars.forEach(ch => tw += /\d/.test(ch) ? dw : X.measureText(ch).width * (ch === ',' ? 0.9 : 1));
    let px = -tw / 2; const digits = fmt(v).replace(/,/g, '').length; let di = 0;
    X.fillStyle = o.color || col('INK');
    for (const ch of chars) {
      if (!/\d/.test(ch)) { const w = X.measureText(ch).width * (ch === ',' ? 0.9 : 1); X.fillText(ch, px + w / 2, 0); px += w; continue; }
      const place = digits - 1 - di; di++;
      const frac = (v / Math.pow(10, place)) % 1, d = parseInt(ch), roll = speed > 0.02 && place < 4 ? eo(frac) : 0;
      X.save(); X.beginPath(); X.rect(px, -size * 0.95, dw, size * 1.15); X.clip();
      const off = roll * size * 0.9; X.globalAlpha *= 1 - roll * 0.6; X.fillText(String(d), px + dw / 2, -off);
      if (roll > 0.01) { X.globalAlpha = roll; X.fillText(String((d + 1) % 10), px + dw / 2, size * 0.9 - off); }
      X.restore(); px += dw;
    }
    X.restore();
    if (o.slam !== false && o.burst !== false) MK.burst(t, { s: o.s + dur, cx: o.cx, cy: o.cy - size * 0.35, spread: size * 1.4 });
  };
  /* الرجّة لحظة الخبطة — استخدمها بطبقة: const [dx,dy]=MK.shake(t, sTime); X.translate(dx,dy) */
  MK.shake = function (t, s, amp) { const k = pr(t, s, s + 0.3); if (k <= 0 || k >= 1) return [0, 0]; const a = (amp || 12) * (1 - k); return [Math.sin(t * 90) * a, Math.cos(t * 77) * a]; };

  /* 💥 انفجار نقاط من نقطة — o: {s, cx, cy, spread, n, colors} */
  MK.burst = function (t, o) {
    const k = pr(t, o.s, o.s + 0.8); if (k <= 0 || k >= 1) return; const X = C(), n = o.n || 24, sp = o.spread || 220;
    X.save(); for (let q = 0; q < n; q++) { const an = q * 2.399, d = eo(k) * (sp * 0.6 + (q * 37) % (sp * 0.7));
      X.globalAlpha = 1 - k; X.fillStyle = (o.colors || [col('ACC'), col('ACC'), col('INK')])[q % 3];
      X.beginPath(); X.arc(o.cx + Math.cos(an) * d * 1.5, o.cy + Math.sin(an) * d * 0.8, 7 * (1 - k) + 2, 0, 7); X.fill(); }
    X.restore();
  };

  /* 🃏 بطاقة رقم تنبثق بزنبرك وتعدّ — o: {s, box, bg, ink, label, val, format:'k'|'comma', prefix, viz:'ring'|'bars'|'avatars'|'bubbles'|'spark'|null, vizVal, bubbles:[], i (ترتيب للدوران)} */
  MK.statCard = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, k = pr(t, o.s, o.s + 0.7); if (k <= 0) return;
    const s = lerp(0.55, 1, spring(k)), rot = (1 - eo(k)) * ((o.i || 0) % 2 ? 4 : -4);
    const bg = o.bg || '#FFFFFF', ink = o.ink || col('INK'), acc = o.acc || col('ACC');
    X.save(); X.globalAlpha *= cl(k * 3, 0, 1) * out(t, o);
    X.translate(b.x + b.w / 2, b.y + b.h / 2); X.rotate(rot * Math.PI / 180); X.scale(s, s); X.translate(-b.w / 2, -b.h / 2);
    shadow(40, 14, 0.12); X.fillStyle = bg; rrp(0, 0, b.w, b.h, Math.min(34, b.h * 0.12)); X.fill(); noShadow();
    const kc = pr(t, o.s + 0.25, o.s + 1.6), v = (o.val || 0) * eExpo(kc);
    const pad = Math.max(24, b.w * 0.08), lf = Math.max(22, b.h * 0.095), nf = Math.max(40, Math.min(b.h * 0.3, b.w * 0.2));
    X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'alphabetic';
    X.fillStyle = o.labelColor || (bg === '#FFFFFF' ? col('MUT') : ink); X.globalAlpha *= 0.85; X.font = font(800, lf); X.fillText(o.label || '', b.w - pad, pad + lf);
    X.globalAlpha /= 0.85; X.direction = 'ltr'; X.font = font(900, nf); X.fillStyle = ink;
    X.fillText((o.prefix || '') + (o.format === 'comma' ? fmt(v) : kfmt(v)) + (o.suffix || ''), b.w - pad, pad + lf + nf * 1.05);
    const vz = pr(t, o.s + 0.3, o.s + 1.8), vy = pad + lf + nf * 1.3, vh = b.h - vy - pad * 0.7;
    if (o.viz === 'ring') { const r = Math.min(vh, b.w * 0.3) * 0.42, cx = pad + r + 10, cy = b.h - pad - r;
      X.lineWidth = r * 0.33; X.strokeStyle = 'rgba(127,127,127,.18)'; X.beginPath(); X.arc(cx, cy, r, 0, 7); X.stroke();
      X.strokeStyle = acc; X.lineCap = 'round'; X.beginPath(); X.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (o.vizVal || 0.9) * eo(vz)); X.stroke(); }
    else if (o.viz === 'bars') { const hs = o.bars || [.35, .55, .42, .75, .6, .9, 1], bw = Math.min(26, (b.w * 0.5) / hs.length - 10);
      hs.forEach((q, j) => { const kb = eBack(pr(vz, j * 0.06, j * 0.06 + 0.5)), bh = Math.max(0, vh * 0.9 * q * cl(kb, 0, 1.2));
        X.fillStyle = j === hs.length - 1 ? acc : ink; rrp(pad + j * (bw + 10), b.h - pad * 0.7 - bh, bw, bh, 6); X.fill(); }); }
    else if (o.viz === 'avatars') { const r = Math.min(30, vh * 0.35);
      for (let a = 0; a < 5; a++) { const ka = eBack(pr(vz, a * 0.1, a * 0.1 + 0.35)); if (ka <= 0) continue; const cx = pad + r + a * r * 1.5, cy = b.h - pad - r * 0.6;
        X.save(); X.globalAlpha *= cl(ka, 0, 1); X.fillStyle = '#fff'; X.beginPath(); X.arc(cx, cy, r * ka, 0, 7); X.fill(); X.strokeStyle = bg; X.lineWidth = 5; X.stroke();
        X.fillStyle = acc; X.beginPath(); X.arc(cx, cy - r * 0.25, r * 0.34 * ka, 0, 7); X.fill(); X.beginPath(); X.arc(cx, cy + r * 0.62, r * 0.55 * ka, Math.PI, 0); X.fill(); X.restore(); } }
    else if (o.viz === 'bubbles') { let bx = pad; X.font = font(800, Math.max(20, lf * 0.9));
      (o.bubbles || ['شلون؟']).forEach((sTxt, j) => { const kb = eBack(pr(vz, 0.1 + j * 0.18, 0.45 + j * 0.18)), tw = X.measureText(sTxt).width, bw = tw + 34, bh = lf * 1.7;
        if (kb > 0) { X.save(); X.globalAlpha *= cl(kb, 0, 1); X.translate(bx + bw / 2, b.h - pad - bh / 2); X.scale(cl(kb, 0, 1.1), cl(kb, 0, 1.1));
          X.fillStyle = j === 0 ? acc : 'rgba(127,127,127,.14)'; rrp(-bw / 2, -bh / 2, bw, bh, bh / 2); X.fill();
          X.fillStyle = j === 0 ? '#fff' : ink; X.direction = 'rtl'; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(sTxt, 0, 2); X.restore(); }
        bx += bw + 12; }); }
    else if (o.viz === 'spark') MK.lineChart(t, { s: o.s + 0.3, dur: 1.2, box: { x: pad, y: vy, w: b.w - pad * 2, h: vh }, color: acc, grid: false, fill: true, width: 5 });
    X.restore();
  };

  /* 📈 منحنى يرتسم (+ تعبئة متدرجة + نقطة تنبض) — o: {s, dur, box, points:[0..1]|'hockey'|'steady', color, max:'1M', grid, fill, width} */
  MK.lineChart = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, k = eo(pr(t, o.s, o.s + (o.dur || 1.2))); if (k <= 0) return;
    let pts = o.points; if (!Array.isArray(pts)) { pts = []; for (let i = 0; i <= 50; i++) { const q = i / 50; pts.push(pts.length && o.points === 'steady' ? 0.2 + q * 0.6 + 0.05 * Math.sin(q * 11) : Math.pow(q, 3.2) * 0.96 + 0.03 * Math.sin(q * 9) * (1 - q)); } }
    const P = pts.map((v, i) => [b.x + b.w * i / (pts.length - 1), b.y + b.h - b.h * cl(v, 0, 1)]);
    const c = o.color || col('ACC'); X.save(); X.globalAlpha *= out(t, o);
    if (o.grid !== false) { X.strokeStyle = 'rgba(127,127,127,.18)'; X.lineWidth = 2; X.setLineDash([6, 10]);
      [0, 0.5, 1].forEach(q => { const y = b.y + b.h * q; X.beginPath(); X.moveTo(b.x, y); X.lineTo(b.x + b.w, y); X.stroke(); }); X.setLineDash([]);
      if (o.max) { X.fillStyle = col('MUT'); X.font = '600 22px Menlo'; X.direction = 'ltr'; X.textAlign = 'left'; X.fillText(o.max, b.x, b.y - 10); } }
    const n = Math.max(2, Math.floor(P.length * k));
    if (o.fill !== false) { const g = X.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, c + '47'); g.addColorStop(1, c + '00');
      X.beginPath(); X.moveTo(P[0][0], b.y + b.h); for (let i = 0; i < n; i++) X.lineTo(P[i][0], P[i][1]); X.lineTo(P[n - 1][0], b.y + b.h); X.closePath(); X.fillStyle = g; X.fill(); }
    X.beginPath(); P.slice(0, n).forEach((p, i) => i ? X.lineTo(p[0], p[1]) : X.moveTo(p[0], p[1]));
    X.strokeStyle = c; X.lineWidth = o.width || 7; X.lineJoin = 'round'; X.lineCap = 'round'; X.stroke();
    const [ex, ey] = P[n - 1]; X.fillStyle = c; X.beginPath(); X.arc(ex, ey, (o.width || 7) * 1.7, 0, 7); X.fill();
    const pu = (t * 1.4) % 1; X.strokeStyle = c; X.globalAlpha *= 1 - pu; X.lineWidth = 4; X.beginPath(); X.arc(ex, ey, 12 + pu * 40, 0, 7); X.stroke();
    X.restore();
  };

  /* 📊 مقارنة أعمدة: الطويل ينهار للقصير أو يسبق — o: {s, box, items:[{l:'قبل',v:48,u:'ساعة'},{l:'بعد',v:1,u:'ساعة',hot:true}], unit} */
  MK.compareBars = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, items = o.items || [], mx = Math.max(...items.map(i => i.v)), n = items.length;
    const gw = b.w / n, bw = Math.min(170, gw * 0.55); X.save(); X.globalAlpha *= out(t, o);
    items.forEach((it, j) => { const k = eBack(pr(t, o.s + j * 0.35, o.s + j * 0.35 + 0.8)); if (k <= 0) return;
      const h = Math.max(14, (b.h - 150) * (it.v / mx)) * cl(k, 0, 1.08),   // الصغير جداً يبان (1 من 48 كان يختفي)
       x = b.x + gw * (n - 1 - j) + (gw - bw) / 2, y = b.y + b.h - 70 - h;   // من اليمين
      shadow(30, 10, 0.12); X.fillStyle = it.hot ? col('ACC') : col('INK'); rrp(x, y, bw, h, 22); X.fill(); noShadow();
      const vk = pr(t, o.s + j * 0.35 + 0.2, o.s + j * 0.35 + 1.2);
      X.direction = 'ltr'; X.textAlign = 'center'; X.textBaseline = 'alphabetic'; X.fillStyle = it.hot ? col('ACC') : col('INK'); X.font = font(900, 64);
      X.fillText(fmt(it.v * eExpo(vk)), x + bw / 2, y - 48);
      X.font = font(700, 30); X.direction = 'rtl'; X.fillStyle = col('MUT'); if (it.u) X.fillText(it.u, x + bw / 2, y - 12);
      X.font = font(800, 38); X.fillStyle = col('INK'); X.fillText(it.l, x + bw / 2, b.y + b.h - 18); });
    X.restore();
  };

  /* ✍️ كاينتك تايبو عربي — الكلمات تطلع من تحت قناع وحدة ورا وحدة، والمظلّلة بلون العلامة؛ mode:'rise'|'slam'
     o: {s, box, words:['ريل','واحد.'], hot:[1], size, mode, times:[ثواني دخول كل كلمة — من wordsOf] , underline} */
  MK.kinetic = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, size = o.size || 110, ws = o.words || [];
    X.save(); X.globalAlpha *= out(t, o); X.font = font(900, size); X.direction = 'rtl'; X.textBaseline = 'alphabetic';
    const sp = X.measureText(' ').width, widths = ws.map(w => X.measureText(w).width), tot = widths.reduce((a, w) => a + w, 0) + sp * (ws.length - 1);
    let px = b.x + b.w / 2 + tot / 2; const cy = b.y + b.h / 2 + size * 0.35;
    ws.forEach((w, j) => { const st = o.times ? o.times[j] : o.s + j * 0.14, k = pr(t, st, st + 0.42); if (k > 0) {
        X.save(); X.beginPath(); X.rect(px - widths[j] - 10, cy - size * 1.15, widths[j] + 20, size * 1.5); X.clip();
        const off = o.mode === 'slam' ? 0 : (1 - eBack(k)) * size * 1.2, sc = o.mode === 'slam' ? lerp(1.8, 1, eBack(k)) : 1;
        X.translate(px - widths[j] / 2, cy + off); X.scale(sc, sc); X.globalAlpha *= o.mode === 'slam' ? cl(k * 2, 0, 1) : 1;
        X.fillStyle = (o.hot || []).includes(j) ? col('ACC') : (o.color || col('INK')); X.textAlign = 'center'; X.fillText(w, 0, 0); X.restore(); }
      px -= widths[j] + sp; });
    if (o.underline) { const last = o.times ? o.times[ws.length - 1] : o.s + (ws.length - 1) * 0.14, u = eo(pr(t, last + 0.25, last + 0.7));
      X.fillStyle = col('ACC'); rrp(b.x + b.w / 2 - tot / 2 * u, cy + size * 0.3, tot * u, Math.max(8, size * 0.09), 5); X.fill(); }
    X.restore();
  };

  /* 🎛️ إطار تقني للشاشة الكاملة (R_OFF): زوايا · تايم كود · عنوان · مسطرة — o: {s, title, sub, tc0} */
  MK.techFrame = function (t, o) {
    if (!live(t, o)) return; const X = C(), k = eo(pr(t, o.s, o.s + 0.55)), W = 1080, H = 1920;
    X.save(); X.globalAlpha *= out(t, o); X.strokeStyle = col('INK'); X.globalAlpha *= 0.55; X.lineWidth = 2.5; const L = 44 * k;
    [[40, 160, 1, 1], [W - 40, 160, -1, 1], [40, 1600, 1, -1], [W - 40, 1600, -1, -1]].forEach(([a, c2, sx, sy]) => { X.beginPath(); X.moveTo(a, c2 + sy * L); X.lineTo(a, c2); X.lineTo(a + sx * L, c2); X.stroke(); });
    X.globalAlpha /= 0.55; X.globalAlpha *= 0.65 * k; X.fillStyle = col('INK');
    X.font = font(700, 26); X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'alphabetic'; X.fillText(o.title || '', W - 100, 208);
    const tt = t - o.s + (o.tc0 || 0), fr = Math.floor(tt * 30); X.direction = 'ltr'; X.textAlign = 'left'; X.font = '600 24px Menlo';
    X.fillText('TC 00:00:' + String(Math.floor(tt)).padStart(2, '0') + ':' + String(fr % 30).padStart(2, '0'), 100, 206);
    X.lineWidth = 2; X.strokeStyle = col('INK'); X.beginPath(); X.moveTo(100, 1560); X.lineTo(100 + (W - 200) * k, 1560); X.stroke();
    for (let i = 0; i <= 40; i++) { const px = 100 + (W - 200) * i / 40; if (px > 100 + (W - 200) * k) break; X.beginPath(); X.moveTo(px, 1560); X.lineTo(px, 1560 - (i % 5 ? 10 : 22)); X.stroke(); }
    if (o.sub) { X.font = font(700, 24); X.direction = 'rtl'; X.textAlign = 'right'; X.fillText(o.sub, W - 100, 1590); }
    X.restore();
  };

  /* 🎬 تايملاين مونتاج: مسارات + ماسات كيفريم + رأس تشغيل يمشي + زر «رندر» ينضغط — o: {s, box, steps:['صوّرت','عطيته المقطع','طلع جاهز'], clickAt} */
  MK.timeline = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, k = eo(pr(t, o.s, o.s + 0.5)); if (k <= 0) return;
    const steps = o.steps || [], rows = 3, rh = Math.min(70, (b.h - 140) / rows);
    X.save(); X.globalAlpha *= k * out(t, o); shadow(40, 14, 0.12); X.fillStyle = '#6D5DF6'; rrp(b.x, b.y, b.w, b.h, 34); X.fill(); noShadow();
    X.fillStyle = 'rgba(255,255,255,.85)'; X.font = font(800, 30); X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'alphabetic';
    X.fillText(o.title || 'المونتاج', b.x + b.w - 40, b.y + 58);
    const tx0 = b.x + 150, tx1 = b.x + b.w - 40;
    ['موضع', 'حجم', 'دوران'].forEach((lab, r) => { const y = b.y + 100 + r * rh + rh / 2;
      X.fillStyle = 'rgba(255,255,255,.5)'; X.font = font(700, 22); X.textAlign = 'right'; X.fillText(lab, b.x + 120, y + 8);
      X.strokeStyle = 'rgba(255,255,255,.18)'; X.lineWidth = 2; X.beginPath(); X.moveTo(tx0, y); X.lineTo(tx1, y); X.stroke();
      for (let d = 0; d < 6; d++) { const kd = eBack(pr(t, o.s + 0.3 + r * 0.12 + d * 0.07, o.s + 0.6 + r * 0.12 + d * 0.07)); if (kd <= 0) continue;
        const px = lerp(tx0, tx1, ((d * 0.17 + r * 0.09) % 1)), s2 = 12 * cl(kd, 0, 1.2);
        X.save(); X.translate(px, y); X.rotate(Math.PI / 4); X.fillStyle = '#E4FF6A'; X.fillRect(-s2 / 2, -s2 / 2, s2, s2); X.restore(); } });
    const ph = lerp(tx0, tx1, eo(pr(t, o.s + 0.6, o.s + (o.dur || 2.6))));      // رأس التشغيل
    X.strokeStyle = '#FF5A4E'; X.lineWidth = 3; X.beginPath(); X.moveTo(ph, b.y + 88); X.lineTo(ph, b.y + 100 + rows * rh); X.stroke();
    X.fillStyle = '#FF5A4E'; X.beginPath(); X.moveTo(ph - 9, b.y + 80); X.lineTo(ph + 9, b.y + 80); X.lineTo(ph, b.y + 94); X.fill();
    steps.forEach((sTxt, j) => { const kj = pr(t, o.s + 0.6 + j * 0.6, o.s + 0.9 + j * 0.6); if (kj <= 0) return;
      const sw = (b.w - 80) / steps.length, x = b.x + b.w - 40 - (j + 1) * sw + 8, y = b.y + b.h - 92;
      X.globalAlpha *= 1; X.fillStyle = 'rgba(255,255,255,' + (0.16 + 0.14 * kj) + ')'; rrp(x, y, sw - 16, 56, 16); X.fill();
      X.fillStyle = '#fff'; X.font = font(800, 26); X.textAlign = 'center'; X.fillText(sTxt, x + (sw - 16) / 2, y + 37); });
    const ca = o.clickAt || o.s + 2.4, press = pr(t, ca, ca + 0.18), rel = pr(t, ca + 0.18, ca + 0.4), sc = 1 - 0.12 * press + 0.12 * rel;
    X.save(); X.translate(b.x + 110, b.y + 48); X.scale(sc, sc); X.fillStyle = t >= ca ? '#E4FF6A' : '#fff'; rrp(-70, -24, 140, 48, 24); X.fill();
    X.fillStyle = '#1F1F1D'; X.font = font(900, 24); X.textAlign = 'center'; X.fillText('رندر', 0, 9); X.restore();
    X.restore();
  };

  /* 💬 خانة تعليق تنكتب بنفسها + زر إرسال ينبض — o: {s, box, text:'موشن', cps} */
  MK.commentBox = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, k = eBack(pr(t, o.s, o.s + 0.5)); if (k <= 0) return;
    const h = Math.min(130, b.h), y = b.y + (b.h - h) / 2, txt = o.text || 'موشن', n = Math.floor(cl((t - o.s - 0.4) * (o.cps || 6), 0, txt.length));
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o); X.translate(b.x + b.w / 2, y + h / 2); X.scale(lerp(0.8, 1, cl(k, 0, 1.1)), lerp(0.8, 1, cl(k, 0, 1.1))); X.translate(-b.w / 2, -h / 2);
    shadow(40, 14, 0.14); X.fillStyle = '#fff'; rrp(0, 0, b.w, h, h / 2); X.fill(); noShadow();
    X.fillStyle = col('INK'); X.font = font(800, h * 0.4); X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'middle'; X.fillText(txt.slice(0, n), b.w - h * 0.5, h / 2 + 3);
    if (n < txt.length || Math.floor(t * 3) % 2) { const tw = X.measureText(txt.slice(0, n)).width; X.fillStyle = col('ACC'); X.fillRect(b.w - h * 0.5 - tw - 8, h * 0.28, 5, h * 0.44); }
    const done = n >= txt.length, pul = done ? 1 + 0.08 * Math.sin((t - o.s) * 10) : 1;
    X.translate(h * 0.55, h / 2); X.scale(pul, pul); X.fillStyle = done ? col('ACC') : 'rgba(127,127,127,.3)'; X.beginPath(); X.arc(0, 0, h * 0.36, 0, 7); X.fill();
    X.strokeStyle = '#fff'; X.lineWidth = h * 0.07; X.lineCap = 'round'; X.lineJoin = 'round'; X.beginPath(); X.moveTo(0, h * 0.16); X.lineTo(0, -h * 0.16); X.moveTo(-h * 0.13, -h * 0.03); X.lineTo(0, -h * 0.16); X.lineTo(h * 0.13, -h * 0.03); X.stroke();
    X.restore();
  };

  /* 🔖 ختم ينطبع (يدخل كبير ويخبط مايل) — o: {s, cx, cy, text, sub, color, rot} */
  MK.stamp = function (t, o) {
    if (!live(t, o)) return; const X = C(), k = pr(t, o.s, o.s + 0.3); if (k <= 0) return;
    const sc = lerp(1.9, 1, eBack(k)), c = o.color || col('ACC');
    X.save(); X.globalAlpha *= cl(k * 2, 0, 1) * out(t, o); X.translate(o.cx, o.cy); X.rotate((o.rot == null ? -8 : o.rot) * Math.PI / 180); X.scale(sc, sc);
    X.font = font(900, o.size || 70); X.direction = 'rtl'; const tw = X.measureText(o.text || '').width, w = tw + 90, h = (o.size || 70) * 1.7;
    X.strokeStyle = c; X.lineWidth = 8; rrp(-w / 2, -h / 2, w, h, 22); X.stroke(); X.lineWidth = 3; rrp(-w / 2 + 12, -h / 2 + 12, w - 24, h - 24, 14); X.stroke();
    X.fillStyle = c; X.textAlign = 'center'; X.textBaseline = 'middle'; X.fillText(o.text || '', 0, 4); X.restore();
    const rk = pr(t, o.s + 0.28, o.s + 1.1); if (rk > 0 && rk < 1) { X.save(); X.globalAlpha = (1 - rk) * 0.45; X.strokeStyle = c; X.lineWidth = 6; X.beginPath(); X.arc(o.cx, o.cy, 60 + rk * 320, 0, 7); X.stroke(); X.restore(); }
  };

  /* 🧩 شبكة بطاقات جاهزة: 1 كبيرة + حتى 4 صغار، تنبثق بتتابع — o: {s, box, hero:{...statCard أو null}, cards:[...]} */
  MK.statGrid = function (t, o) {
    const b = o.box, gap = 28, cols = 2, cs = o.cards || [], rowsN = Math.ceil(cs.length / cols);
    const heroH = o.hero ? (b.h - gap) * 0.42 : 0, ch = (b.h - heroH - (o.hero ? gap : 0) - gap * (rowsN - 1)) / Math.max(1, rowsN), cw = (b.w - gap) / cols;
    if (o.hero) MK.statCard(t, Object.assign({ s: o.s, e: o.e, box: { x: b.x, y: b.y, w: b.w, h: heroH } }, o.hero));
    cs.forEach((c2, j) => { const r = Math.floor(j / cols), cI = j % cols;
      MK.statCard(t, Object.assign({ s: o.s + 0.35 + j * 0.13, e: o.e, i: j, box: { x: b.x + b.w - (cI + 1) * cw - cI * gap, y: b.y + heroH + (o.hero ? gap : 0) + r * (ch + gap), w: cw, h: ch } }, c2)); });
  };

  /* 👥 شبكة أيقونات بشر (إنفوقرافيك «X من كل N») — تتعبّى وحدة وحدة، والمظلّلين يتلوّنون ويكبرون بآخرها
     o: {s, box, total:100, hot:4, cols:10, fill:1.4 (مدة التعبئة), hotAt (لحظة تلوين المظلّلين — اربطها بكلمة الرقم), color, hotColor, pick:'random'|'first'} */
  MK.iconArray = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box, N = o.total || 100, cols = o.cols || 10, rows = Math.ceil(N / cols);
    const cw = b.w / cols, ch = b.h / rows, r = Math.min(cw, ch) * 0.36, fill = o.fill || 1.4, hotAt = o.hotAt || o.s + fill + 0.2;
    const hotSet = new Set(); const hN = o.hot || 0;
    if (o.pick === 'first') for (let i = 0; i < hN; i++) hotSet.add(i); else { let seed = 7; while (hotSet.size < hN) { seed = (seed * 9301 + 49297) % 233280; hotSet.add(Math.floor(seed / 233280 * N)); } }
    X.save(); X.globalAlpha *= out(t, o);
    for (let i = 0; i < N; i++) { const rI = Math.floor(i / cols), cI = cols - 1 - (i % cols);            // يتعبّى من اليمين
      const k = eBack(pr(t, o.s + (i / N) * fill, o.s + (i / N) * fill + 0.3)); if (k <= 0) continue;
      const isHot = hotSet.has(i), hk = isHot ? eBack(pr(t, hotAt + [...hotSet].indexOf(i) * 0.12, hotAt + [...hotSet].indexOf(i) * 0.12 + 0.35)) : 0;
      const cx = b.x + cI * cw + cw / 2, cy = b.y + rI * ch + ch / 2, sc = cl(k, 0, 1.1) * (1 + 0.35 * hk);
      X.save(); X.translate(cx, cy); X.scale(sc, sc);
      X.globalAlpha *= isHot && hk > 0 ? 1 : (t > hotAt && hN ? 0.35 : 1);
      X.fillStyle = hk > 0 ? (o.hotColor || '#E5484D') : (o.color || col('INK'));
      X.beginPath(); X.arc(0, -r * 0.55, r * 0.42, 0, 7); X.fill();                      // راس
      X.beginPath(); X.roundRect(-r * 0.62, -r * 0.05, r * 1.24, r * 1.05, [r * 0.62, r * 0.62, r * 0.18, r * 0.18]); X.fill();   // جسم
      X.restore();
      if (hk > 0 && hk < 1) { X.save(); X.globalAlpha = (1 - hk) * 0.6; X.strokeStyle = o.hotColor || '#E5484D'; X.lineWidth = 4; X.beginPath(); X.arc(cx, cy, r * (1 + hk * 1.6), 0, 7); X.stroke(); X.restore(); }
    }
    X.restore();
  };


  /* 🏷️ كرت الأداة ينزلق والاسم يخرج لليمين (Chandler Components) — o: {s, e, box, name, sub, icon, iconImg, bg, color} */
  MK.toolLabel = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 130, y: 280, w: 820, h: 160 };
    const k = eBack(pr(t, o.s, o.s + 0.5)); if (k <= 0) return;
    const bg = o.bg || '#0B0F19', ink = o.color || '#FFFFFF', acc = o.acc || col('ACC') || '#F97316';
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    const sc = lerp(0.85, 1, cl(k, 0, 1.15));
    X.translate(b.x + b.w / 2, b.y + b.h / 2); X.rotate((1 - eo(k)) * -3 * Math.PI / 180); X.scale(sc, sc); X.translate(-b.w / 2, -b.h / 2);
    shadow(35, 12, 0.25); X.fillStyle = bg; rrp(0, 0, b.w, b.h, 24); X.fill(); noShadow();
    X.strokeStyle = acc; X.lineWidth = 3; rrp(0, 0, b.w, b.h, 24); X.stroke();
    const pad = 24, sz = b.h - pad * 2;
    X.fillStyle = o.iconBg || 'rgba(255,255,255,0.08)'; rrp(pad, pad, sz, sz, 16); X.fill();
    const drewIcon = MK.drawIcon(o.iconImg || o.icon, pad + sz / 2, pad + sz / 2, sz, {
      radius: 16,
      pad: Math.round(sz * 0.12),
    });
    if (!drewIcon) {
      X.fillStyle = acc; X.font = font(900, sz * 0.48); X.textAlign = 'center'; X.textBaseline = 'middle';
      X.fillText(o.icon || '⚡', pad + sz / 2, pad + sz / 2 + 2);
    }
    X.direction = 'rtl'; X.textAlign = 'right'; X.textBaseline = 'middle';
    X.fillStyle = ink; X.font = font(900, sz * 0.42);
    X.fillText(o.name || 'Cursor AI', b.w - pad, pad + sz * 0.4);
    if (o.sub) {
      X.fillStyle = col('MUT') || '#94A3B8'; X.font = font(700, sz * 0.28);
      X.fillText(o.sub, b.w - pad, pad + sz * 0.82);
    }
    X.restore();
  };

  /* 🧩 شارة أيقونة عائمة بزنبرك لـ R_DOWN / R_LOWER / R_OFF — o: {s, e, icon, iconImg, label, sub, box, cx, cy, size, bg, ink, acc} */
  MK.iconBadge = function (t, o) {
    if (!live(t, o)) return; const X = C();
    const k = pr(t, o.s, o.s + 0.5); if (k <= 0) return;
    const al = cl(k * 3, 0, 1) * out(t, o); if (al <= 0.01) return;
    const sc = lerp(0.55, 1, spring(k)), floatY = Math.sin((t - o.s) * 2.4) * 5;
    const bg = o.bg || '#FFFFFF', ink = o.ink || col('INK') || '#0F172A', acc = o.acc || col('ACC') || '#0C68E9', mut = o.mut || col('MUT') || '#64748B';
    const b = o.box;
    const iconSz = o.size || (b ? Math.min(88, Math.max(48, Math.round(b.h * 0.58))) : 72);
    const lf = o.labelSize || Math.round(iconSz * 0.44), sf = o.subSize || Math.round(iconSz * 0.30);
    X.save();
    X.font = font(800, lf); const lw = o.label ? X.measureText(String(o.label)).width : 0;
    X.font = font(600, sf); const sw = o.sub ? X.measureText(String(o.sub)).width : 0;
    const textW = Math.max(lw, sw);
    const padX = Math.round(iconSz * 0.34), padY = Math.round(iconSz * 0.24), gap = textW > 0 ? Math.round(iconSz * 0.28) : 0;
    const calcW = padX * 2 + iconSz + gap + textW;
    const calcH = Math.max(iconSz + padY * 2, (o.sub ? lf + sf + 16 : lf) + padY * 2);
    const w = b ? (o.fitBox ? b.w : Math.min(b.w, Math.max(calcW, o.minW || 0))) : calcW;
    const h = b ? (o.fitBox ? b.h : Math.min(b.h, calcH)) : calcH;
    const cx = o.cx !== undefined ? o.cx : (b ? b.x + b.w / 2 : 540);
    const cy = o.cy !== undefined ? o.cy : (b ? b.y + b.h / 2 : 368);
    const r = o.radius !== undefined ? o.radius : (o.sub ? 26 : h / 2);
    X.globalAlpha *= al;
    X.translate(cx, cy + floatY); X.scale(sc, sc);
    shadow(32, 12, 0.14); X.fillStyle = bg; rrp(-w / 2, -h / 2, w, h, r); X.fill(); noShadow();
    X.strokeStyle = o.border || acc; X.lineWidth = o.borderWidth || 2.5; rrp(-w / 2, -h / 2, w, h, r); X.stroke();
    const icx = textW > 0 ? (-w / 2 + padX + iconSz / 2) : 0, icy = 0;
    const drew = MK.drawIcon(o.iconImg || o.icon, icx, icy, iconSz, {
      bg: o.slotBg || 'rgba(12, 104, 233, 0.06)',
      radius: Math.round(iconSz * 0.22),
      pad: Math.round(iconSz * 0.12),
    });
    if (!drew && o.icon) {
      X.fillStyle = acc; X.font = font(900, iconSz * 0.52); X.textAlign = 'center'; X.textBaseline = 'middle';
      X.fillText(String(o.icon), icx, icy + 2);
    }
    if (textW > 0) {
      const tx = w / 2 - padX;
      X.textAlign = 'right'; X.textBaseline = 'middle'; X.direction = 'rtl';
      if (o.sub) {
        X.fillStyle = ink; X.font = font(800, lf); X.fillText(String(o.label || ''), tx, -sf * 0.52);
        X.fillStyle = mut; X.font = font(600, sf); X.fillText(String(o.sub), tx, lf * 0.56);
      } else {
        X.fillStyle = ink; X.font = font(800, lf); X.fillText(String(o.label || ''), tx, 2);
      }
    }
    X.restore();
  };

  /* 💻 شريط كتابة برومبت تفاعلي وكود (Chandler Components) — o: {s, e, box, text, title, cps, bg, ink, acc} */
  MK.promptBar = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 80, y: 320, w: 920, h: 220 };
    const k = eBack(pr(t, o.s, o.s + 0.45)); if (k <= 0) return;
    const bg = o.bg || '#0F172A', ink = o.ink || '#FFFFFF', acc = o.acc || col('ACC') || '#F97316';
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    shadow(40, 14, 0.3); X.fillStyle = bg; rrp(b.x, b.y, b.w, b.h, 24); X.fill(); noShadow();
    const hh = 44;
    X.fillStyle = 'rgba(255,255,255,0.05)'; rrp(b.x, b.y, b.w, hh, 24); X.fill();
    const dots = ['#EF4444', '#F59E0B', '#10B981'];
    dots.forEach((dcol, idx) => {
      X.fillStyle = dcol; X.beginPath(); X.arc(b.x + 28 + idx * 22, b.y + hh / 2, 6, 0, 7); X.fill();
    });
    if (o.title) {
      X.direction = 'rtl'; X.textAlign = 'right'; X.font = font(700, 20); X.fillStyle = '#94A3B8';
      X.fillText(o.title, b.x + b.w - 24, b.y + hh / 2 + 6);
    }
    const txt = o.text || 'Build a fullstack AI video generator...';
    const n = Math.floor(cl((t - o.s - 0.3) * (o.cps || 18), 0, txt.length));
    const sub = txt.slice(0, n);
    X.direction = 'ltr'; X.textAlign = 'left'; X.font = '600 28px Consolas, monospace';
    X.fillStyle = ink; X.fillText(sub, b.x + 28, b.y + hh + 54);
    if (n < txt.length || Math.floor(t * 4) % 2) {
      const tw = X.measureText(sub).width;
      X.fillStyle = acc; X.fillRect(b.x + 28 + tw + 4, b.y + hh + 28, 4, 34);
    }
    X.restore();
  };

  /* 🪟 سلايدر مقارنة مسح عمودي تفاعلي (قبل/بعد) (Chandler Components) — o: {s, e, box, beforeLabel, afterLabel, color} */
  MK.wipeSlider = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 80, y: 220, w: 920, h: 640 };
    const k = eo(pr(t, o.s, o.s + 0.6)); if (k <= 0) return;
    const dur = (o.e ? o.e - o.s : 4.0);
    const sweep = 0.5 + 0.35 * Math.sin((t - o.s) * (Math.PI * 2 / Math.max(1, dur * 0.8)));
    const splitX = b.x + b.w * sweep;
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    shadow(35, 12, 0.2); X.fillStyle = '#1E293B'; rrp(b.x, b.y, b.w, b.h, 28); X.fill(); noShadow();
    X.save(); X.beginPath(); X.rect(b.x, b.y, splitX - b.x, b.h); X.clip();
    X.fillStyle = '#0F172A'; X.fillRect(b.x, b.y, splitX - b.x, b.h);
    X.direction = 'rtl'; X.textAlign = 'right'; X.font = font(900, 36); X.fillStyle = '#94A3B8';
    X.fillText(o.beforeLabel || 'قبل (الطريقة القديمة)', splitX - 30, b.y + 60);
    X.restore();
    X.save(); X.beginPath(); X.rect(splitX, b.y, b.x + b.w - splitX, b.h); X.clip();
    X.fillStyle = '#0C68E9'; X.fillRect(splitX, b.y, b.x + b.w - splitX, b.h);
    X.direction = 'rtl'; X.textAlign = 'left'; X.font = font(900, 36); X.fillStyle = '#FFFFFF';
    X.fillText(o.afterLabel || 'بعد (ReelForge AI)', splitX + 30, b.y + 60);
    X.restore();
    X.strokeStyle = '#FFFFFF'; X.lineWidth = 4;
    X.beginPath(); X.moveTo(splitX, b.y); X.lineTo(splitX, b.y + b.h); X.stroke();
    X.fillStyle = o.color || col('ACC') || '#F97316';
    X.beginPath(); X.arc(splitX, b.y + b.h / 2, 28, 0, 7); X.fill();
    X.fillStyle = '#FFFFFF'; X.font = font(900, 24); X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillText('↔', splitX, b.y + b.h / 2);
    X.restore();
  };

  /* 📦 بطاقة ريبو جيت هاب / مشروع كود (Chandler Components) — o: {s, e, box, repo, desc, stars, forks, lang, bg, ink} */
  MK.repoCard = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 100, y: 300, w: 880, h: 260 };
    const k = eBack(pr(t, o.s, o.s + 0.55)); if (k <= 0) return;
    const bg = o.bg || 'rgba(15, 23, 42, 0.95)', ink = o.ink || '#FFFFFF', acc = o.acc || col('ACC') || '#F97316';
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    const sc = lerp(0.85, 1, cl(k, 0, 1.15));
    X.translate(b.x + b.w / 2, b.y + b.h / 2); X.scale(sc, sc); X.translate(-b.w / 2, -b.h / 2);
    shadow(40, 16, 0.35); X.fillStyle = bg; rrp(0, 0, b.w, b.h, 26); X.fill(); noShadow();
    X.strokeStyle = 'rgba(255,255,255,0.12)'; X.lineWidth = 2; rrp(0, 0, b.w, b.h, 26); X.stroke();
    const pad = 36;
    X.direction = 'ltr'; X.textAlign = 'left'; X.font = font(900, 38); X.fillStyle = ink;
    X.fillText('📁 ' + (o.repo || 'islamlal12/islam-ai-reelforge'), pad, pad + 38);
    X.direction = 'rtl'; X.textAlign = 'right'; X.font = font(700, 26); X.fillStyle = '#94A3B8';
    X.fillText(o.desc || 'نظام إنتاج ومونتاج الفيديو الآلي بالذكاء الاصطناعي', b.w - pad, pad + 95);
    const by = b.h - pad - 10;
    X.direction = 'ltr'; X.textAlign = 'left'; X.font = '700 22px Consolas, monospace';
    X.fillStyle = acc; X.fillText('★ ' + (o.stars || '1.4k'), pad, by);
    X.fillStyle = '#38BDF8'; X.fillText('⑂ ' + (o.forks || '320'), pad + 140, by);
    X.fillStyle = '#E2E8F0'; X.fillText('● ' + (o.lang || 'Python / JS'), pad + 280, by);
    X.restore();
  };

  /* 🖱️ مؤشر الفأرة التفاعلي الحي (Simulated Interactive Cursor) — o: {s, from:[x,y], to:[x,y], dur, clickAt, scale} */
  MK.cursor = function (t, o) {
    if (!live(t, o)) return; const X = C();
    const dur = o.dur || 0.45, p0 = o.from || [540, 1000], p1 = o.to || [540, 600];
    const k = eo(pr(t, o.s, o.s + dur));
    const cx = lerp(p0[0], p1[0], k), cy = lerp(p0[1], p1[1], k);
    const clickAt = o.clickAt || (o.s + dur + 0.1);
    let clickScale = 1, ripple = 0;
    if (t >= clickAt) {
      const dt = t - clickAt;
      if (dt < 0.18) clickScale = lerp(0.82, 1, dt / 0.18);
      if (dt < 0.45) ripple = dt / 0.45;
    }
    X.save(); X.globalAlpha *= out(t, o);
    // Click ripple ring
    if (ripple > 0 && ripple < 1) {
      X.beginPath(); X.arc(cx, cy, ripple * 38, 0, Math.PI * 2);
      X.strokeStyle = col('ACC'); X.lineWidth = 3 * (1 - ripple);
      X.globalAlpha *= (1 - ripple); X.stroke(); X.globalAlpha = 1;
    }
    // Cursor arrow
    X.translate(cx, cy); X.scale(clickScale * (o.scale || 1), clickScale * (o.scale || 1));
    shadow(18, 8, 0.25);
    X.beginPath();
    X.moveTo(0, 0);
    X.lineTo(0, 26);
    X.lineTo(6, 20);
    X.lineTo(13, 31);
    X.lineTo(18, 28);
    X.lineTo(11, 17);
    X.lineTo(19, 17);
    X.closePath();
    X.fillStyle = '#FFFFFF'; X.fill(); noShadow();
    X.strokeStyle = '#0F172A'; X.lineWidth = 2.2; X.lineJoin = 'round'; X.stroke();
    X.restore();
  };

  /* 🎚️ زر التبديل التفاعلي الحي (Interactive Toggle Switch) — o: {s, e, box, opt1, opt2, switchAt} */
  MK.interactiveToggle = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 200, y: 350, w: 680, h: 90 };
    const k = eBack(pr(t, o.s, o.s + 0.5)); if (k <= 0) return;
    const switchAt = o.switchAt || (o.s + 1.2);
    const swK = eo(pr(t, switchAt, switchAt + 0.35));
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    X.translate(b.x + b.w / 2, b.y + b.h / 2); X.scale(cl(k, 0, 1.05), cl(k, 0, 1.05)); X.translate(-b.w / 2, -b.h / 2);
    // Background pill
    shadow(28, 10, 0.10); X.fillStyle = '#F8FAFC'; rrp(0, 0, b.w, b.h, b.h / 2); X.fill(); noShadow();
    X.strokeStyle = 'rgba(15, 23, 42, 0.08)'; X.lineWidth = 2; rrp(0, 0, b.w, b.h, b.h / 2); X.stroke();
    // Sliding active pill
    const pad = 6, thumbW = (b.w - pad * 2) / 2, thumbH = b.h - pad * 2;
    const thumbX = pad + swK * thumbW;
    shadow(16, 6, 0.15);
    X.fillStyle = swK > 0.5 ? col('ACC') : '#FFFFFF';
    rrp(thumbX, pad, thumbW, thumbH, thumbH / 2); X.fill(); noShadow();
    // Labels
    const opt1 = o.opt1 || 'يدوي تقليدي ⏳', opt2 = o.opt2 || 'نظام ذكاء اصطناعي ⚡';
    X.font = font(700, 26); X.textAlign = 'center'; X.textBaseline = 'middle';
    // Left label
    X.fillStyle = swK < 0.5 ? '#0F172A' : '#64748B';
    X.fillText(opt1, pad + thumbW / 2, b.h / 2);
    // Right label
    X.fillStyle = swK > 0.5 ? '#FFFFFF' : '#64748B';
    X.fillText(opt2, pad + thumbW * 1.5, b.h / 2);
    X.restore();
    // Auto-cursor trigger if requested
    if (o.cursor !== false && t >= o.s + 0.3 && t <= switchAt + 0.6) {
      MK.cursor(t, { s: o.s + 0.3, from: [b.x + thumbW / 2, b.y + 160], to: [b.x + thumbW * 1.5, b.y + b.h / 2 + 8], clickAt: switchAt, e: switchAt + 0.5 });
    }
  };

  /* ⌨️ شريط الأوامر والمحادثة التفاعلي (Interactive Prompt & Terminal) — o: {s, e, box, prompt, submitAt} */
  MK.interactivePrompt = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 140, y: 400, w: 800, h: 100 };
    const k = eBack(pr(t, o.s, o.s + 0.45)); if (k <= 0) return;
    const text = o.prompt || 'حلل بيانات المبيعات واقترح خطة العمل...';
    const typeDur = o.typeDur || 1.4;
    const charK = pr(t, o.s + 0.4, o.s + 0.4 + typeDur);
    const numChars = Math.floor(charK * text.length);
    const visibleText = text.slice(0, numChars);
    const submitAt = o.submitAt || (o.s + 0.4 + typeDur + 0.3);
    const isSubmitted = t >= submitAt;
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    // Card frame
    shadow(32, 12, 0.12); X.fillStyle = '#FFFFFF'; rrp(b.x, b.y, b.w, b.h, 24); X.fill(); noShadow();
    X.strokeStyle = isSubmitted ? col('ACC') : 'rgba(15, 23, 42, 0.12)'; X.lineWidth = isSubmitted ? 3 : 2;
    rrp(b.x, b.y, b.w, b.h, 24); X.stroke();
    // Prompt icon
    X.font = font(900, 32); X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillStyle = col('ACC'); X.fillText('✨', b.x + 48, b.y + b.h / 2);
    // Text
    X.direction = 'rtl'; X.textAlign = 'right'; X.font = font(600, 26); X.fillStyle = '#0F172A';
    X.fillText(visibleText, b.x + b.w - 110, b.y + b.h / 2);
    // Blinking cursor
    if (!isSubmitted && Math.floor(t * 3.5) % 2 === 0) {
      const tw = X.measureText(visibleText).width;
      X.fillStyle = col('ACC'); X.fillRect(b.x + b.w - 115 - tw, b.y + b.h / 2 - 14, 3, 28);
    }
    // Action button
    const btnX = b.x + b.w - 80, btnY = b.y + b.h / 2, btnR = 26;
    X.beginPath(); X.arc(btnX, btnY, btnR, 0, Math.PI * 2);
    X.fillStyle = isSubmitted ? col('ACC') : '#F1F5F9'; X.fill();
    X.font = '700 22px system-ui'; X.textAlign = 'center'; X.textBaseline = 'middle';
    X.fillStyle = isSubmitted ? '#FFFFFF' : '#64748B';
    X.fillText(isSubmitted ? '✓' : '↑', btnX, btnY);
    X.restore();
  };

  /* 🔗 شبكة تدفق الوكلاء التفاعلية (Interactive Multi-Node Pipeline) — o: {s, e, box, nodes} */
  MK.interactiveNodeFlow = function (t, o) {
    if (!live(t, o)) return; const X = C(), b = o.box || { x: 100, y: 320, w: 880, h: 220 };
    const k = eo(pr(t, o.s, o.s + 0.45)); if (k <= 0) return;
    const nodes = o.nodes || [
      { title: 'المدخلات', icon: '📥', status: 'Ready' },
      { title: 'وكيل الذكاء', icon: '🧠', status: 'Thinking' },
      { title: 'التنفيذ التلقائي', icon: '⚡', status: 'Done' }
    ];
    X.save(); X.globalAlpha *= cl(k, 0, 1) * out(t, o);
    const n = nodes.length, spacing = b.w / (n - 1 + 0.8), nodeW = 190, nodeH = 150;
    // Connecting lines with animated energy pulse
    for (let i = 0; i < n - 1; i++) {
      const x1 = b.x + 60 + i * spacing + nodeW / 2, x2 = b.x + 60 + (i + 1) * spacing - nodeW / 2;
      const cy = b.y + b.h / 2;
      X.beginPath(); X.moveTo(x1, cy); X.lineTo(x2, cy);
      X.strokeStyle = 'rgba(12, 104, 233, 0.25)'; X.lineWidth = 4; X.stroke();
      // Flowing energy particle
      const pulseT = ((t * 1.4 + i * 0.4) % 1);
      const px = lerp(x1, x2, pulseT);
      X.beginPath(); X.arc(px, cy, 7, 0, Math.PI * 2);
      X.fillStyle = col('ACC'); shadow(12, 0, 0.6); X.fill(); noShadow();
    }
    // Nodes
    nodes.forEach((nd, i) => {
      const nx = b.x + 60 + i * spacing - nodeW / 2, ny = b.y + b.h / 2 - nodeH / 2;
      const active = (t >= o.s + 0.3 + i * 0.5);
      shadow(20, 8, 0.10); X.fillStyle = '#FFFFFF'; rrp(nx, ny, nodeW, nodeH, 20); X.fill(); noShadow();
      X.strokeStyle = active ? col('ACC') : 'rgba(15, 23, 42, 0.10)'; X.lineWidth = active ? 2.5 : 1.5;
      rrp(nx, ny, nodeW, nodeH, 20); X.stroke();
      // Node Icon (cached PNG via MK.resolveIcon, or text fallback)
      const drewNodeIcon = MK.drawIcon(nd.iconImg || nd.icon, nx + nodeW / 2, ny + 48, 54, {
        radius: 12,
        pad: 4,
        bg: nd.iconBg || null,
      });
      if (!drewNodeIcon) {
        X.fillStyle = nd.iconColor || col('ACC');
        X.font = font(900, 36); X.textAlign = 'center'; X.textBaseline = 'middle';
        X.fillText(nd.icon || '⚡', nx + nodeW / 2, ny + 45);
      }
      // Node Title
      X.font = font(700, 22); X.fillStyle = '#0F172A'; X.textAlign = 'center'; X.textBaseline = 'middle';
      X.fillText(nd.title, nx + nodeW / 2, ny + 102);
      // Active tag
      if (active) {
        X.beginPath(); X.arc(nx + nodeW - 20, ny + 20, 6, 0, Math.PI * 2);
        X.fillStyle = '#22C55E'; X.fill();
      }
    });
    X.restore();
  };

  /* 🤖 المساعد التفاعلي الذكي — إسلام بوت (IslamBot / Blue Mascot)
     المجسم الكرتوني الرسمي لإسلام آي لتوجيه الانتباه وشرح الموشن في النصف العلوي (R_DOWN Y: 160-850)
     يدعم الحالات التعبيرية: 'idle' | 'pop' | 'pointing' | 'thinking' | 'shock' | 'celebrate' | 'walk' */
  const MASCOT_MATRICES = {
    idle: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DD.DD.DD......","..OO....OO......"
    ],
    idle_blink: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DD.DD.DD......","..OO....OO......"
    ],
    pop: [
      "....OOOO........",".....OO.........","...OOOOOO.......","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BOOOBOOOOB.....",".BOOOBOOOOB.....",".BBBBBBBBBB.....",
      ".BBBWWWWBBB.....","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DD.DD.DD......","..OOOOOOOO......"
    ],
    pointing_right: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","..BBBBBBBB.OO...","...DDDDDD.OOOOO.","..DDDDDDDD..OO..",
      "..DD.DD.DD......","..OO....OO......"
    ],
    pointing_left: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","...OO.BBBBBBBB..",".OOOOO.DDDDDD...","..OO..DDDDDDDD..",
      "......DD.DD.DD..","......OO....OO.."
    ],
    thinking: [
      "....OOOO........","....OOOO........","...OOOOOO.......","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BB.OBB.OBB.....",".BBO.BBO.BB.....",".BBBBBBBBBB.....",
      "..BBBDDDBB......","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DD.DD.DD......","..OO....OO......"
    ],
    shock: [
      "....RRRR........",".....RR.........","...OOOOOO.......","..BBBBBBBB......",
      ".BOOOOOOOOB.....",".BO.OO.OO.B.....",".BO.OO.OO.B.....",".BOOOOOOOOB.....",
      ".BBBODDOBBB.....","..BBODDOBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DD.DD.DD......","..RR....RR......"
    ],
    celebrate: [
      "....OOOO........",".....OO.........","...OOOOOO.......","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBO.BBO.BB.....",".B.OOB.OOBB.....",".BBBBBBBBBB.....",
      ".BBWWWWWWBB.....","OO.BBBBBB.OO....","OOOO.DD.OOOO....",".OO.DDDD.OO.....",
      "...DD..DD.......","..OOOOOOOO......"
    ],
    walk_1: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "..DDDD...DD.....","..OOOO....OO...."
    ],
    walk_2: [
      ".....OO.........",".....OO.........","....OOOO........","..BBBBBBBB......",
      ".BBBBBBBBBB.....",".BBOOBBOOBB.....",".BBOOBBOOBB.....",".BBBBBBBBBB.....",
      ".BBBBWWBBBB.....","..BBBBBBBB......","...DDDDDD.......","..DDDDDDDD......",
      "....DD...DDDD...","....OO....OOOO.."
    ]
  };

  const MASCOT_COLORS = {
    B: '#0C68E9', O: '#F97316', W: '#FFFFFF', D: '#0F172A',
    R: '#EF4444', G: '#22C55E', K: '#1E293B'
  };

  MK.mascot = function (t, o) {
    if (!live(t, o)) return;
    const X = C();
    const dur = (o.e || (o.s + 4.0)) - o.s;
    const enterK = pr(t, o.s, o.s + 0.4);
    if (enterK <= 0) return;

    // Physics spring overshoot (mass: 0.8, damping: 14, stiffness: 220)
    const springScale = enterK >= 1 ? 1 : 1 - Math.exp(-7 * enterK) * Math.cos(14 * enterK);
    const exitAlpha = out(t, o);
    if (exitAlpha <= 0.01) return;

    const state = o.state || 'idle';
    let cx = o.x !== undefined ? o.x : (o.box ? o.box.x + o.box.w / 2 : 540);
    let cy = o.y !== undefined ? o.y : (o.box ? o.box.y + o.box.h / 2 : 420);
    const size = o.size || (o.box ? Math.min(o.box.w, o.box.h) : 180);
    const facing = o.facing || 'right';

    // Interactive Jump between stages / bar charts
    if (o.jump && t >= o.jump.at) {
      const jk = pr(t, o.jump.at, o.jump.at + (o.jump.dur || 0.35));
      if (jk > 0 && jk < 1) {
        cx = lerp(cx, o.jump.to.x, eo(jk));
        const arc = Math.sin(jk * Math.PI) * (o.jump.h || 80);
        cy = lerp(cy, o.jump.to.y, jk) - arc;
      } else if (jk >= 1 && o.jump.to) {
        cx = o.jump.to.x;
        cy = o.jump.to.y;
      }
    }

    // Breathing float bob
    const bob = Math.sin((t - o.s) * 4.5) * 6;

    X.save();
    X.globalAlpha *= exitAlpha;
    X.translate(cx, cy + bob);

    const sc = (o.scale || 1.0) * springScale;
    X.scale(facing === 'left' ? -sc : sc, sc);

    // Pick active matrix
    let matrix = MASCOT_MATRICES[state] || MASCOT_MATRICES.idle;
    if (state === 'idle') {
      const cycle = ((t - o.s) % 3.0);
      if (cycle > 2.82) matrix = MASCOT_MATRICES.idle_blink;
    } else if (state === 'pointing') {
      matrix = facing === 'left' ? MASCOT_MATRICES.pointing_left : MASCOT_MATRICES.pointing_right;
    } else if (state === 'walk') {
      const wf = Math.floor((t - o.s) * 8) % 2;
      matrix = wf === 0 ? MASCOT_MATRICES.walk_1 : MASCOT_MATRICES.walk_2;
    }

    const cols = matrix[0].length;
    const rows = matrix.length;
    const pxSize = size / cols;
    const ox = -(cols * pxSize) / 2;
    const oy = -(rows * pxSize) / 2;

    // Drop Shadow
    X.save();
    X.scale(1, 0.28);
    X.beginPath();
    X.arc(0, (rows * pxSize) / 0.55, size * 0.42, 0, Math.PI * 2);
    X.fillStyle = 'rgba(15, 23, 42, 0.16)';
    X.fill();
    X.restore();

    // Antenna Aura
    if (state === 'pop' || state === 'thinking' || state === 'celebrate') {
      X.save();
      const glow = 0.35 + 0.25 * Math.sin(t * 10);
      X.fillStyle = state === 'shock' ? `rgba(239, 68, 68, ${glow})` : `rgba(249, 115, 22, ${glow})`;
      X.beginPath();
      X.arc(0, oy + pxSize * 1.5, pxSize * 3.5, 0, Math.PI * 2);
      X.fill();
      X.restore();
    }

    // Render Matrix
    for (let r = 0; r < rows; r++) {
      const row = matrix[r];
      for (let c = 0; c < cols; c++) {
        const color = MASCOT_COLORS[row[c]];
        if (color) {
          X.fillStyle = color;
          X.fillRect(ox + c * pxSize, oy + r * pxSize, pxSize + 0.08, pxSize + 0.08);
        }
      }
    }
    X.restore();

    // Pointing Laser / Guide
    if (o.target && (state === 'pointing' || o.guideLine)) {
      X.save();
      X.strokeStyle = col('CLAY');
      X.lineWidth = 3;
      X.setLineDash([8, 6]);
      X.lineDashOffset = -t * 30;
      X.beginPath();
      X.moveTo(cx + (facing === 'left' ? -size * 0.4 : size * 0.4), cy + bob);
      X.lineTo(o.target.x, o.target.y);
      X.stroke();

      X.setLineDash([]);
      X.fillStyle = col('ACC');
      X.beginPath();
      X.arc(o.target.x, o.target.y, 6 + 2 * Math.sin(t * 8), 0, Math.PI * 2);
      X.fill();
      X.restore();
    }

    // Arabic Speech Bubble (Zero Emojis enforced)
    if (o.bubble && enterK >= 0.7) {
      const bAlpha = cl((enterK - 0.7) / 0.3, 0, 1) * exitAlpha;
      X.save();
      X.globalAlpha *= bAlpha;
      X.font = font(700, 24);
      X.direction = 'rtl';
      X.textAlign = 'center';
      X.textBaseline = 'middle';
      const tw = X.measureText(o.bubble).width;
      const bw = tw + 48, bh = 54;
      const bx = cx - bw / 2, by = cy + bob - size * 0.65 - bh;

      shadow(18, 6, 0.12);
      X.fillStyle = '#FFFFFF';
      rrp(bx, by, bw, bh, 16);
      X.fill();
      noShadow();

      X.strokeStyle = col('ACC');
      X.lineWidth = 2.5;
      rrp(bx, by, bw, bh, 16);
      X.stroke();

      // Tail
      X.fillStyle = '#FFFFFF';
      X.beginPath();
      X.moveTo(cx - 8, by + bh);
      X.lineTo(cx, by + bh + 10);
      X.lineTo(cx + 8, by + bh);
      X.closePath();
      X.fill();
      X.stroke();

      X.fillStyle = col('INK');
      X.fillText(o.bubble, cx, by + bh / 2);
      X.restore();
    }
  };

  /* شارة تصحيح بصري عائمة عالية التباين (بوابة التحقق من المعلومات — بدون إيموجي، آمنة للعربية RTL، بعيدة عن الوجه والكابشن)
     o: {s, e, dur, text, correction_text, label:'تصحيح'|'تحديث', box, cx, cy, y, maxW, bg, ink, acc} */
  MK.correctionBadge = function (t, o) {
    if (!o) return;
    const endT = o.e != null ? o.e : (o.s + (o.dur || 3.5));
    const opts = Object.assign({}, o, { e: endT });
    if (!live(t, opts)) return;
    const X = C();
    if (!X) return;
    const rawText = String(o.text != null ? o.text : (o.correction_text != null ? o.correction_text : '')).replace(/[\r\n]+/g, ' ').trim();
    if (!rawText) return;
    const label = String(o.label || 'تصحيح').replace(/[\r\n]+/g, ' ').trim() || 'تصحيح';

    const kIn = pr(t, opts.s, opts.s + 0.48);
    if (kIn <= 0) return;
    const kOut = out(t, opts);
    const alpha = cl(kIn * 3, 0, 1) * kOut;
    if (alpha <= 0.01) return;

    const sp = spring(kIn);
    const sc = lerp(0.86, 1, sp);
    const slideY = lerp(-24, 0, sp) - (1 - kOut) * 16;

    const isUpdate = label === 'تحديث' || /update/i.test(label);
    const bg = o.bg || col('BG') || '#FFFFFF';
    const ink = o.ink || col('INK') || '#0F172A';
    const acc = o.acc || (isUpdate ? col('ACC') : col('CLAY')) || '#F97316';
    const b = o.box;

    const maxW = b ? b.w : (o.maxW || 920);
    const fontSize = o.fontSize || 30;
    const labelFontSize = o.labelFontSize || 24;
    const padX = 28;
    const padY = 18;
    const gap = 18;
    const accentBarW = 8;

    X.save();
    X.font = font(800, labelFontSize);
    const pillTextW = X.measureText(label).width;
    const pillW = Math.max(96, Math.ceil(pillTextW + 34));
    const pillH = Math.ceil(labelFontSize * 1.65);

    // Wrap correction text cleanly to at most 2 lines inside maxW
    X.font = font(700, fontSize);
    const maxTextW = Math.max(200, maxW - padX * 2 - accentBarW - pillW - gap * 2);
    const words = rawText.split(/\s+/);
    const lines = [];
    let cur = '';
    for (let i = 0; i < words.length; i++) {
      const next = cur ? cur + ' ' + words[i] : words[i];
      if (X.measureText(next).width <= maxTextW || !cur) {
        cur = next;
      } else {
        lines.push(cur);
        cur = words[i];
        if (lines.length === 1) break;
      }
    }
    if (cur) {
      if (lines.length === 1 && words.length > 1) {
        const used = lines[0].split(/\s+/).length;
        let rest = words.slice(used).join(' ');
        while (rest.length > 1 && X.measureText(rest + '…').width > maxTextW) {
          rest = rest.slice(0, -1).trimEnd();
        }
        if (X.measureText(words.slice(used).join(' ')).width > maxTextW) rest += '…';
        lines.push(rest);
      } else {
        let single = cur;
        while (single.length > 1 && X.measureText(single + '…').width > maxTextW) {
          single = single.slice(0, -1).trimEnd();
        }
        if (X.measureText(cur).width > maxTextW) single += '…';
        lines.push(single);
      }
    }

    const widestLine = Math.max(...lines.map(ln => X.measureText(ln).width));
    const lineH = Math.ceil(fontSize * 1.38);
    const contentH = Math.max(pillH, lines.length * lineH);
    const cardW = Math.min(maxW, Math.ceil(padX * 2 + accentBarW + pillW + gap * 2 + widestLine));
    const cardH = Math.ceil(contentH + padY * 2);

    // Safe default position: top safe zone above speaker face & far above bottom captions
    const cx = o.cx !== undefined ? o.cx : (b ? b.x + b.w / 2 : 540);
    const defaultCy = b ? b.y + Math.min(b.h / 2, cardH / 2 + 12) : (o.y !== undefined ? o.y + cardH / 2 : 210 + cardH / 2);
    const cy = o.cy !== undefined ? o.cy : defaultCy;
    const radius = lines.length > 1 ? 24 : Math.min(28, cardH / 2);

    X.globalAlpha *= alpha;
    X.translate(cx, cy + slideY);
    X.scale(sc, sc);

    // Card surface + subtle shadow + crisp border
    shadow(30, 10, 0.14);
    X.fillStyle = bg;
    rrp(-cardW / 2, -cardH / 2, cardW, cardH, radius);
    X.fill();
    noShadow();

    X.strokeStyle = acc;
    X.lineWidth = 2.5;
    rrp(-cardW / 2, -cardH / 2, cardW, cardH, radius);
    X.stroke();

    // Right accent rail (RTL anchor)
    const railX = cardW / 2 - padX * 0.5 - accentBarW;
    const railH = cardH - padY * 1.4;
    X.fillStyle = acc;
    rrp(railX, -railH / 2, accentBarW, railH, accentBarW / 2);
    X.fill();

    // High-contrast label pill on the right (RTL reading start)
    const pillX = railX - gap * 0.75 - pillW;
    const pillY = -pillH / 2;
    X.fillStyle = acc;
    rrp(pillX, pillY, pillW, pillH, pillH / 2);
    X.fill();

    X.fillStyle = '#FFFFFF';
    X.font = font(800, labelFontSize);
    X.direction = 'rtl';
    X.textAlign = 'center';
    X.textBaseline = 'middle';
    X.fillText(label, pillX + pillW / 2, 1);

    // Correction text (RTL, right-aligned next to pill)
    const textRightX = pillX - gap;
    X.fillStyle = ink;
    X.font = font(700, fontSize);
    X.direction = 'rtl';
    X.textAlign = 'right';
    X.textBaseline = 'middle';
    const startY = -((lines.length - 1) * lineH) / 2 + 1;
    for (let i = 0; i < lines.length; i++) {
      X.fillText(lines[i], textRightX, startY + i * lineH);
    }

    X.restore();
  };

  MK.islambot = MK.mascot;

  G.MK = MK;
})();
