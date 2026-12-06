/* ═══ 🪝 كرت الهوك النصي الفيروسي — أول 5 ثوانٍ (Islam AI ReelForge v4.0) ═══
   - الحجم: ضخم وبارز وعريض (Big & Prominent Font 86-105px, Card Width 880-960px).
   - الموضع: أعلى الشاشة فوق الرأس والعينين مباشرة (y: 180-500px, x: 540 Center) كما بالصور المرجعية تماماً.
   - الأنماط المعتمدة:
     1. card-white: كرت أبيض ضخم ناصع بزوايا دائرية 32px وظل سينمائي ناعم ونصوص فحمية عريضة (#0F172A).
     2. card-orange: كرت برتقالي ضخم بلون هوية إسلام آي (#F97316) ونصوص بيضاء حادة (#FFFFFF).
     3. stacked-badge: شريطان كبسوليان متراكبان: علوي برتقالي عريض بنص أسود ضخم + سفلي أسود بنص أبيض و 🚨.
     4. question-sticker: استيكر أسئلة إنستغرام ستوري التفاعلي برأس داكن (#27272A) وجسم أبيض عريض.
     5. chat-bubble: فقاعة رسائل إنستغرام DM برأس "New messages" وأيقونة حساب وفقاعة بيضاء أنيقة.
   - المدة: 5.0 ثوانٍ كاملة (من 0.0 إلى 5.0 ثانية).
   - حجب الكابشن: يخفي الكابشن العادي طوال أول 5 ثوانٍ لمنع أي تداخل بصري.
*/
(function(){
  if(window.HookCard && window.HookCard.loaded) return;

  const W = 1080, H = 1920;
  let CFG = null, FONTF = 'Readex Pro', ACCC = '#F97316', BGC = '#FFFFFF', INKC = '#0F172A';

  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const pr = (t, a, b) => cl((t - a) / (b - a), 0, 1);
  const eo = k => 1 - Math.pow(1 - k, 3);
  const toWestern = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

  function rr(ctx, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function rrTop(ctx, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function rrBottom(ctx, x, y, w, h, r){
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.lineTo(x, y);
    ctx.closePath();
  }

  function setup(hook, theme){
    CFG = null;
    if(!hook) return;
    if(typeof hook === 'string') hook = { text: hook };
    if(!hook.text || !String(hook.text).trim()) return;

    const TH = theme || {};
    FONTF = TH.font || 'Readex Pro';
    ACCC = TH.acc || '#F97316';
    BGC = TH.bg || '#0B0F19';
    INKC = TH.ink || '#FFFFFF';

    const rawText = toWestern(hook.text).trim();
    let style = hook.style || 'card-white';
    if(style === 'card' || style === 'white') style = 'card-white';
    if(style === 'orange') style = 'card-orange';
    if(style === 'badge') style = 'stacked-badge';
    if(style === 'question') style = 'question-sticker';
    if(style === 'chat' || style === 'dm') style = 'chat-bubble';

    // دعم override للخلفية:
    if(hook.bg === 'orange' || hook.bgColor === '#F97316') {
      if(style === 'card-white') style = 'card-orange';
    } else if(hook.bg === 'white' || hook.bgColor === '#FFFFFF') {
      if(style === 'card-orange') style = 'card-white';
    }

    CFG = {
      text: rawText,
      from: (typeof hook.from === 'number') ? hook.from : 0.0,
      dur: (typeof hook.dur === 'number') ? hook.dur : 5.0, // 5 ثوانٍ كاملة
      pos: hook.pos || 'top', // دائماً top افتراضياً مثل الصور
      style: style,
      subText: hook.subText ? toWestern(hook.subText).trim() : (hook.sub ? toWestern(hook.sub).trim() : ''),
      kicker: hook.kicker ? toWestern(hook.kicker).trim() : '',
      replyText: hook.replyText ? toWestern(hook.replyText).trim() : 'الحمد لله',
      author: hook.author ? toWestern(hook.author).trim() : 'Islam | Ai Educator',
      handle: hook.handle ? toWestern(hook.handle).trim() : '@islam.aisystem',
      avatar: hook.avatar || null,
      topY: (typeof hook.topY === 'number') ? hook.topY : 180 // أعلى الكارت يبدأ عند 180px
    };
  }

  const active = t => !!CFG && t >= CFG.from && t < (CFG.from + CFG.dur);
  // حجب الكابشنات طوال فترة الهوك 0-5 ثوانٍ
  const hideCap = t => active(t) && t < (CFG.from + CFG.dur - 0.2);

  async function fontReady(){
    if(!CFG) return;
    const txt = (CFG.text + CFG.subText + CFG.kicker + 'اتحداك اذا ما حليت مشكلتك هذا الاسبوع متابع اقنعني اعمل دورة الاحتراف مجانا').replace(/[*|]/g, '');
    for(let i = 0; i < 40; i++){
      try {
        await document.fonts.ready;
        const a = await document.fonts.load('900 95px "' + FONTF + '"', txt);
        await document.fonts.load('800 65px "' + FONTF + '"', txt);
        if(a && a.length) return;
      } catch(e){}
      await new Promise(r => setTimeout(r, 100));
    }
  }

  // تجزئة وتنسيق الأسطر بحجم كبير
  function splitLines(ctx, text, maxW, startFs, minFs){
    let parts = text.split(/\s*\|\s*|(?<=[…?!؟])\s*|\n/).map(p => p.trim()).filter(Boolean);
    if(parts.length === 1 && parts[0].split(/\s+/).length >= 5){
      // تقسيم ذكي لسطرين متوازنين إن كانت الجملة طويلة
      const words = parts[0].split(/\s+/);
      const half = Math.ceil(words.length / 2);
      parts = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
    }

    let fs = startFs;
    while(fs > minFs){
      ctx.font = '900 ' + fs + 'px "' + FONTF + '"';
      let fits = true;
      for(const p of parts){
        if(ctx.measureText(p).width > maxW){
          fits = false;
          break;
        }
      }
      if(fits) break;
      fs -= 2;
    }
    return { lines: parts, fs: fs, lh: Math.round(fs * 1.25) };
  }

  // محرك الرسم الرئيسي على الكانفاس
  function drawOnContext(ctx, t, customCfg){
    const cfg = customCfg || CFG;
    if(!cfg) return;
    if(t !== undefined && !active(t) && customCfg === undefined) return;

    const time = (t !== undefined) ? t : cfg.from + 1.0;
    const lt = time - cfg.from;
    const rt = cfg.from + cfg.dur - time;

    // أنيميشن الدخول: أول 0.35 ثانية
    const enterK = eo(pr(lt, 0.0, 0.35));
    // أنيميشن الخروج: آخر 0.35 ثانية
    const exitK = eo(pr(rt, 0.35, 0.0));

    const alpha = cl(enterK * (1 - exitK), 0, 1);
    const lift = -35 * (1 - enterK) - 25 * exitK; // انزلاق سلس للأعلى وللأسفل
    const scale = 0.96 + 0.04 * enterK; // زوم خفيف من 96% إلى 100%

    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = alpha;

    // تطبيق التحجيم والحركة حول المركز الأفقي العلوي (540, 360)
    ctx.translate(540, 360 + lift);
    ctx.scale(scale, scale);
    ctx.translate(-540, -(360 + lift));

    const topBaseY = cfg.topY + lift;

    if(cfg.style === 'stacked-badge'){
      // ═════════════════════════════════════════════════════════════════════════
      // النمط 1: stacked-badge (الصورة 1: شريطان متراكبان عريضان وبارزان جداً)
      // ═════════════════════════════════════════════════════════════════════════
      let mainText = cfg.text;
      let subText = cfg.subText;

      // لو النص فيه سطرين أو علامة كسر ولم يتم تمرير subText:
      if(!subText && (mainText.includes('|') || mainText.includes('\n'))){
        const split = mainText.split(/[|\n]/).map(s => s.trim()).filter(Boolean);
        mainText = split[0];
        subText = split[1] || '';
      }
      if(!subText){
        subText = '🚨 دورة الاحتراف مجانا';
      }

      // حساب حجم النص العلوي (كبير جداً: 88-102px)
      const topMaxW = 880;
      let topFs = 94;
      ctx.font = '900 ' + topFs + 'px "' + FONTF + '"';
      while(ctx.measureText(mainText).width > topMaxW && topFs > 74){
        topFs -= 2;
        ctx.font = '900 ' + topFs + 'px "' + FONTF + '"';
      }
      const topTextW = ctx.measureText(mainText).width;
      const topBadgeW = Math.min(980, Math.max(880, topTextW + 140));
      const topBadgeH = Math.round(topFs * 1.55) + 30; // ارتفاع ضخم ومريح
      const topBadgeX = (W - topBadgeW) / 2;
      const topBadgeY = topBaseY;

      // 1. رسم الشريط العلوي الأصفر / البرتقالي المشرق
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.30)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#F97316'; // لون براند إسلام آي النابض
      rr(ctx, topBadgeX, topBadgeY, topBadgeW, topBadgeH, 32);
      ctx.fill();
      ctx.restore();

      // نص الشريط العلوي: أسود داكن عريض وفخم
      ctx.font = '900 ' + topFs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#0F172A';
      ctx.fillText(mainText, 540, topBadgeY + topBadgeH / 2 + 4);

      // 2. حساب حجم الشريط السفلي الداكن (62-74px)
      const botMaxW = 780;
      let botFs = 68;
      ctx.font = '900 ' + botFs + 'px "' + FONTF + '"';
      while(ctx.measureText(subText).width > botMaxW && botFs > 52){
        botFs -= 2;
        ctx.font = '900 ' + botFs + 'px "' + FONTF + '"';
      }
      const botTextW = ctx.measureText(subText).width;
      const botBadgeW = Math.min(840, Math.max(680, botTextW + 110));
      const botBadgeH = Math.round(botFs * 1.55) + 24;
      const botBadgeX = (W - botBadgeW) / 2;
      const botBadgeY = topBadgeY + topBadgeH + 18; // مسافة 18px بين الشريطين

      // رسم الشريط السفلي الأسود
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 35;
      ctx.shadowOffsetY = 14;
      ctx.fillStyle = '#18181B';
      rr(ctx, botBadgeX, botBadgeY, botBadgeW, botBadgeH, 26);
      ctx.fill();
      ctx.restore();

      // نص الشريط السفلي: أبيض ناصع مع الإيموجي
      ctx.font = '900 ' + botFs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(subText, 540, botBadgeY + botBadgeH / 2 + 3);

    } else if(cfg.style === 'card-orange'){
      // ═════════════════════════════════════════════════════════════════════════
      // النمط 2: card-orange (كرت برتقالي ضخم بلون براند إسلام #F97316)
      // ═════════════════════════════════════════════════════════════════════════
      const layout = splitLines(ctx, cfg.text, 860, 96, 76);
      const fs = layout.fs;
      const lh = layout.lh;
      const lines = layout.lines;

      let maxLineW = 0;
      for(const l of lines){
        const w = ctx.measureText(l).width;
        if(w > maxLineW) maxLineW = w;
      }

      const cardW = Math.min(960, Math.max(860, maxLineW + 130));
      const cardH = lines.length * lh + 80;
      const cardX = (W - cardW) / 2;
      const cardY = topBaseY;

      // رسم الكارت البرتقالي الناصع
      ctx.save();
      ctx.shadowColor = 'rgba(249,115,22,0.38)';
      ctx.shadowBlur = 50;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#F97316';
      rr(ctx, cardX, cardY, cardW, cardH, 34);
      ctx.fill();
      ctx.restore();

      // النصوص البيضاء الناصعة الضخمة
      ctx.font = '900 ' + fs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#FFFFFF';
      const startTextY = cardY + 44 + lh / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 540, startTextY + idx * lh);
      });

    } else if(cfg.style === 'question-sticker'){
      // ═════════════════════════════════════════════════════════════════════════
      // النمط 4: question-sticker (استيكر إنستغرام ستوري التفاعلي الضخم)
      // ═════════════════════════════════════════════════════════════════════════
      const headerText = cfg.kicker || 'سؤال عن الذكاء الاصطناعي';
      const layout = splitLines(ctx, cfg.text, 820, 84, 66);
      const fs = layout.fs;
      const lh = layout.lh;
      const lines = layout.lines;

      const cardW = 900;
      const headerH = 74;
      const bodyH = lines.length * lh + 80;
      const cardH = headerH + bodyH;
      const cardX = (W - cardW) / 2;
      const cardY = topBaseY;

      // 1. رأس الاستيكر الداكن
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.25)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#27272A';
      rrTop(ctx, cardX, cardY, cardW, headerH, 30);
      ctx.fill();

      // 2. جسم الاستيكر الأبيض
      ctx.fillStyle = '#FFFFFF';
      rrBottom(ctx, cardX, cardY + headerH, cardW, bodyH, 30);
      ctx.fill();
      ctx.restore();

      // نص الرأس
      ctx.font = '800 36px "' + FONTF + '"';
      ctx.fillStyle = '#F4F4F5';
      ctx.fillText(headerText, 540, cardY + headerH / 2 + 2);

      // نص السؤال الفيروسي
      ctx.font = '900 ' + fs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#0F172A';
      const startBodyY = cardY + headerH + 42 + lh / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 540, startBodyY + idx * lh);
      });

    } else if(cfg.style === 'chat-bubble'){
      // ═════════════════════════════════════════════════════════════════════════
      // النمط 5: chat-bubble (فقاعة رسائل إنستغرام DM الضخمة)
      // ═════════════════════════════════════════════════════════════════════════
      const layout = splitLines(ctx, cfg.text, 720, 78, 62);
      const fs = layout.fs;
      const lh = layout.lh;
      const lines = layout.lines;

      const cardW = 920;
      const cardH = lines.length * lh + 190;
      const cardX = (W - cardW) / 2;
      const cardY = topBaseY;

      // بطاقة بيضاء خلفية للحوار
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.24)';
      ctx.shadowBlur = 45;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#FFFFFF';
      rr(ctx, cardX, cardY, cardW, cardH, 34);
      ctx.fill();
      ctx.restore();

      // رأس الإشعار "New messages"
      ctx.font = '700 28px "' + FONTF + '"';
      ctx.fillStyle = '#64748B';
      ctx.fillText('New messages', 540, cardY + 36);

      // خط فاصل رفيع
      ctx.strokeStyle = 'rgba(226,232,240,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cardX + 40, cardY + 54);
      ctx.lineTo(cardX + cardW - 40, cardY + 54);
      ctx.stroke();

      // دائرة البروفايل الرمزية على اليمين
      const avatarX = cardX + cardW - 65;
      const avatarY = cardY + 115;
      ctx.save();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '900 24px "' + FONTF + '"';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('I', avatarX, avatarY + 2);
      ctx.restore();

      // فقاعة الرسالة الرمادية الناعمة
      const bubbleW = cardW - 170;
      const bubbleH = lines.length * lh + 40;
      const bubbleX = cardX + 45;
      const bubbleY = cardY + 75;
      ctx.fillStyle = '#F1F5F9';
      rr(ctx, bubbleX, bubbleY, bubbleW, bubbleH, 22);
      ctx.fill();

      // نص الرسالة الفيروسي
      ctx.font = '900 ' + fs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'right';
      const textStartX = bubbleX + bubbleW - 25;
      lines.forEach((line, idx) => {
        ctx.fillText(line, textStartX, bubbleY + 22 + idx * lh + lh / 2);
      });

      // رد سريع بنفسجي / برتقالي أسفلها ("الحمد لله")
      const replyW = 190;
      const replyH = 50;
      const replyX = bubbleX;
      const replyY = bubbleY + bubbleH + 12;
      ctx.fillStyle = '#7C3AED'; // بنفسجي جذاب مثل الصورة
      rr(ctx, replyX, replyY, replyW, replyH, 25);
      ctx.fill();
      ctx.font = '800 28px "' + FONTF + '"';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(cfg.replyText, replyX + replyW / 2, replyY + replyH / 2 + 2);

    } else {
      // ═════════════════════════════════════════════════════════════════════════
      // النمط الافتراضي المعتمد: card-white (الصورة 2: البطاقة البيضاء الضخمة النظيفة)
      // ═════════════════════════════════════════════════════════════════════════
      // عرض كبير جداً (860px) وخط ضخم جداً (88-102px) كما بالصورة بدقة!
      const layout = splitLines(ctx, cfg.text, 840, 96, 76);
      const fs = layout.fs;
      const lh = layout.lh;
      const lines = layout.lines;

      let maxLineW = 0;
      for(const l of lines){
        const w = ctx.measureText(l).width;
        if(w > maxLineW) maxLineW = w;
      }

      // أبعاد الكارت الضخم
      const cardW = Math.min(940, Math.max(860, maxLineW + 120));
      const cardH = lines.length * lh + 80; // حواف مريحة وممتلئة
      const cardX = (W - cardW) / 2;
      const cardY = topBaseY;

      // 1. رسم الكارت الأبيض الصلب بزوايا دائرية 32px وظل سينمائي ناعم
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 48;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#FFFFFF';
      rr(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.fill();
      ctx.restore();

      // 2. كتابة النصوص الفحمية الداكنة بالخط الضخم جداً #0F172A
      ctx.font = '900 ' + fs + 'px "' + FONTF + '"';
      ctx.fillStyle = '#0F172A';
      const startTextY = cardY + 42 + lh / 2;
      lines.forEach((line, idx) => {
        ctx.fillText(line, 540, startTextY + idx * lh);
      });
    }

    ctx.restore();
  }

  function draw(t){
    const cv = document.getElementById('cv');
    if(!cv) return;
    const ctx = cv.getContext('2d');
    drawOnContext(ctx, t);
  }

  function renderToCanvas(canvas, hook, theme, t){
    const ctx = canvas.getContext('2d');
    const prevCfg = CFG;
    setup(hook, theme);
    drawOnContext(ctx, t);
    CFG = prevCfg;
  }

  window.HookCard = {
    loaded: true,
    setup: setup,
    draw: draw,
    active: active,
    hideCap: hideCap,
    ready: fontReady,
    renderToCanvas: renderToCanvas,
    get cfg(){ return CFG; }
  };

  // ── الربط التلقائي بالمحركات ──
  const addScene = () => {
    if(CFG && typeof SCENE_LIST !== 'undefined' && Array.isArray(SCENE_LIST) && !SCENE_LIST.some(x => x[0] === 'hookCard')){
      SCENE_LIST.push(['hookCard', t => draw(t)]);
    }
  };

  if(typeof window.init === 'function'){
    const origInit = window.init;
    window.init = function(d){
      const res = origInit.apply(this, arguments);
      const th = (d && d.theme) || {};
      setup(th.hook || (d && d.hook), th);
      addScene();
      return Promise.all([res, fontReady()]).then(x => x[0]);
    };
  }

  if(typeof window.caption === 'function'){
    const origCaption = window.caption;
    window.caption = function(t){
      if(hideCap(t)) return;
      return origCaption(t);
    };
  }

  if(typeof window.drawCaption === 'function'){
    const origDrawCap = window.drawCaption;
    window.drawCaption = function(t, y){
      if(hideCap(t)) return;
      return origDrawCap(t, y);
    };
  }

  if(typeof window.draw === 'function'){
    const origDraw = window.draw;
    window.draw = function(t){
      origDraw(t);
      if(active(t)){
        draw(t);
      }
    };
  }
})();
