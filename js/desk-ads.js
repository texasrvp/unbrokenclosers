/* Coach's Desk: ad and leave-behind maker. Draws on a canvas in brand colors, with a QR code. No outside services. */
(function () {
  "use strict";
  var cfg = window.UC_CONFIG || {};
  var SITE = cfg.siteUrl || "https://unbrokenclosers.com";
  var DISP = "'Barlow Condensed', 'Arial Narrow', Arial, sans-serif", BODY = "'Public Sans', Arial, Helvetica, sans-serif";
  var C = { navy: "#08184a", navy2: "#0f2766", navy3: "#1e3d8f", chalk: "#f3f5fa", red: "#e3262f", redDeep: "#d0202a", redLight: "#ff6b72", ink: "#0d1733", steel: "#55606d" };
  var SIZES = { square: { w: 1080, h: 1080, label: "Square post (Facebook, Instagram, LinkedIn)" }, story: { w: 1080, h: 1920, label: "Story or Reel cover (tall)" }, flyer: { w: 2550, h: 3300, label: "Printed flyer (8.5 × 11 in)" } };
  var LINKS = [
    ["Free Team Workshop", SITE + "/workshop"], ["Book a call", SITE + "/book.html"], ["Closer’s Circle (Skool)", cfg.skoolJoinUrl || SITE + "/programs.html"],
    ["The 7 Sales Fears", SITE + "/fears.html"], ["Objection Library", SITE + "/objection-library.html"], ["Team Readiness Scorecard", SITE + "/team-scorecard.html"],
    ["Nominate a closer", SITE + "/nominate.html"], ["Home page", SITE + "/"]
  ];
  var lib = [], fears = [];
  var BULLETS_WS = "Every rep leaves with an Objection Armor Card\nBuilt for today’s buyer: ChatGPT prices, record payments, upside-down trades\nYou get a signed copy of my book";
  var T = {
    workshop: { name: "Free Team Workshop (for managers)", size: "square", theme: "dark", qrLabel: "Scan to book", link: SITE + "/workshop",
      kicker: "Free for sales managers", headline: "Is your team losing deals to the same five objections?",
      body: "I’ll come to your morning meeting and run a free 45-minute workshop on the objections costing your team deals right now.",
      bullets: BULLETS_WS, cta: "Book your free workshop", photo: false },
    leave: { name: "Drop-in leave-behind (print it)", size: "flyer", theme: "light", qrLabel: "Scan to pick a morning", link: SITE + "/workshop",
      kicker: "Sorry I missed you", headline: "Coach LJ stopped by to give your team a free workshop.",
      body: "45 minutes at your morning meeting, on the objections costing your team deals this month. No cost, no contract.",
      bullets: BULLETS_WS, cta: "I’ll call you soon, or book a morning yourself", photo: true, writeIn: true },
    circle: { name: "Closer’s Circle (for reps)", size: "square", theme: "dark", qrLabel: "Scan to join", link: cfg.skoolJoinUrl || SITE + "/programs.html",
      kicker: "For salespeople", headline: "Practice with closers who get it.",
      body: "Live coaching every Tuesday, the full Rebuttal Vault and a group that pushes you to do your best work.",
      bullets: "Founding members pay $49 a month, locked in\nMonth to month. Cancel any time", cta: "Join the Closer’s Circle", photo: false },
    objection: { name: "Objection of the week", size: "square", theme: "dark", qrLabel: "Scan for the full answer", pick: "objection",
      kicker: "Objection of the week", cta: "All my answers, free", photo: false },
    fear: { name: "The 7 Sales Fears", size: "story", theme: "dark", qrLabel: "Find your #1 fear", pick: "fear",
      kicker: "The 7 Sales Fears", cta: "Take the 2-minute Fear Finder", photo: false },
    award: { name: "Closer of the Month", size: "square", theme: "dark", qrLabel: "Nominate a closer", link: SITE + "/nominate.html",
      kicker: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }), headline: "Closer of the Month",
      winner: "Winner’s name", store: "Store name", body: "Why they won: the numbers and the way they treat customers.", bullets: "", cta: "Know a closer who deserves it?", photo: false }
  };
  var cur = null, f = {}, winnerImg = null, ljImg = null, mounted = false;

  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function curly(s) { return String(s || "").replace(/(^|[\s(])"/g, "$1“").replace(/"/g, "”").replace(/'/g, "’"); }

  /* ---------- Drawing helpers ---------- */
  function lines(ctx, text, maxW) {
    var out = [];
    String(text || "").split("\n").forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean), line = "";
      words.forEach(function (w) { var t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
      if (line) out.push(line);
    });
    return out;
  }
  function mark(ctx, x, y, s, chev) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.fillStyle = "transparent";
    ctx.strokeStyle = C.red; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(10, 5); ctx.lineTo(7, 33); ctx.lineTo(29, 33); ctx.lineTo(32, 5); ctx.stroke();
    ctx.strokeStyle = chev; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(13, 26); ctx.lineTo(19.5, 20); ctx.lineTo(26, 26); ctx.moveTo(13, 18); ctx.lineTo(19.5, 12); ctx.lineTo(26, 18); ctx.stroke();
    ctx.restore();
  }
  function qr(ctx, text, x, y, size, dark) {
    var m = window.UC_qr && window.UC_qr(text); if (!m) return;
    var n = m.length, quiet = 2, cell = size / (n + quiet * 2);
    ctx.fillStyle = "#fff"; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = dark;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) ctx.fillRect(Math.floor(x + (c + quiet) * cell), Math.floor(y + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function circleImg(ctx, img, cx, cy, rad, ring) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
    var s = Math.max(rad * 2 / img.width, rad * 2 / img.height);
    ctx.drawImage(img, cx - img.width * s / 2, cy - img.height * s / 2.6, img.width * s, img.height * s); ctx.restore();
    ctx.strokeStyle = ring; ctx.lineWidth = rad * 0.08; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
  }

  function draw(canvas) {
    var S = SIZES[f.size], W = S.w, H = S.h, u = W / 1080, ctx = canvas.getContext("2d");
    canvas.width = W; canvas.height = H;
    var dark = f.theme === "dark", fg = dark ? C.chalk : C.ink, sub = dark ? "#c9d3ef" : C.steel, pad = 72 * u, tall = H / W > 1.4;
    // Background
    if (dark) {
      var g = ctx.createRadialGradient(W * 0.15, H * 0.05, 0, W * 0.15, H * 0.05, Math.max(W, H) * 1.05);
      g.addColorStop(0, C.navy3); g.addColorStop(0.55, C.navy); g.addColorStop(1, "#050f33");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Red slash in the top-right corner only, so it never runs through the words
      ctx.save(); ctx.beginPath(); ctx.rect(W * 0.72, 0, W * 0.28, pad + 120 * u); ctx.clip();
      ctx.globalAlpha = 0.95; ctx.fillStyle = C.red; ctx.translate(W * 0.9, 0); ctx.transform(1, 0, -0.45, 1, 0, 0); ctx.fillRect(0, 0, 16 * u, H); ctx.globalAlpha = 0.35; ctx.fillStyle = "#5b8cff"; ctx.fillRect(52 * u, 0, 16 * u, H); ctx.restore();
      ctx.fillStyle = C.red; ctx.fillRect(0, H - 12 * u, W, 12 * u);
    } else {
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.navy; ctx.fillRect(0, 0, W, 150 * u); ctx.fillStyle = C.red; ctx.fillRect(0, 150 * u, W, 10 * u);
    }
    // Header
    var hy = dark ? pad : 30 * u;
    mark(ctx, pad, hy, 84 * u, C.chalk);
    ctx.fillStyle = dark ? C.chalk : "#fff"; ctx.textBaseline = "middle";
    ctx.font = "700 " + 50 * u + "px " + DISP; ctx.fillText("UNBROKEN CLOSERS", pad + 104 * u, hy + 30 * u);
    ctx.font = "600 " + 22 * u + "px " + BODY; ctx.fillStyle = dark ? sub : "#c9d3ef"; ctx.fillText("Field sales coaching · Coach LJ", pad + 106 * u, hy + 68 * u);
    ctx.textBaseline = "alphabetic";
    var top = (dark ? hy + 84 * u : 160 * u) + (tall ? 120 : 56) * u;

    // Bottom block: CTA + link on the left, QR on the right
    var qrS = (f.size === "flyer" ? 300 : tall ? 300 : 250) * u, bottomH = qrS + 40 * u;
    var by = H - pad - bottomH;
    var contentW = W - pad * 2;

    // Middle blocks, fitted to the space between top and by
    var isAward = cur === "award";
    function layout(k, doDraw) {
      var y = top, hs = (tall ? 112 : 96) * u * k, bs = 34 * u * Math.min(1, 0.55 + k * 0.45);
      function text(str, font, color, lh, maxW, x) {
        ctx.font = font; var ls = lines(ctx, str, maxW || contentW);
        ls.forEach(function (l, i) { if (doDraw) { ctx.fillStyle = color; ctx.fillText(l, x || pad, y + lh * (i + 0.8)); } });
        y += ls.length * lh; return ls.length;
      }
      if (f.kicker) { text(String(f.kicker).toUpperCase(), "700 " + 30 * u + "px " + BODY, dark ? C.redLight : C.redDeep, 40 * u); y += 14 * u; }
      if (isAward && winnerImg) { var r = 150 * u * Math.min(1, k + 0.2); if (doDraw) circleImg(ctx, winnerImg, W / 2, y + r, r, C.red); y += r * 2 + 30 * u; }
      if (f.headline) { text(curly(f.headline), "700 " + hs + "px " + DISP, fg, hs * 1.02); y += 24 * u; }
      if (isAward) {
        text(f.winner, "700 " + 84 * u * k + "px " + DISP, dark ? C.redLight : C.redDeep, 88 * u * k);
        text(f.store, "600 " + 36 * u + "px " + BODY, fg, 48 * u); y += 16 * u;
      }
      if (f.quote) {
        ctx.font = "400 " + bs * 1.05 + "px " + BODY; var ql = lines(ctx, curly(f.quote), contentW - 70 * u), qh = ql.length * bs * 1.5 + 90 * u;
        if (doDraw) {
          ctx.fillStyle = dark ? "rgba(255,255,255,0.08)" : "#f3f5fa"; roundRect(ctx, pad, y, contentW, qh, 14 * u); ctx.fill();
          ctx.fillStyle = dark ? C.red : C.redDeep; ctx.fillRect(pad, y, 10 * u, qh);
          ctx.fillStyle = dark ? C.redLight : C.redDeep; ctx.font = "700 " + 24 * u + "px " + BODY; ctx.fillText("SAY THIS:", pad + 40 * u, y + 46 * u);
          ctx.fillStyle = fg; ctx.font = "400 " + bs * 1.05 + "px " + BODY; ql.forEach(function (l, i) { ctx.fillText(l, pad + 40 * u, y + 62 * u + bs * 1.5 * (i + 0.8)); });
        }
        y += qh + 24 * u;
      }
      if (f.body) { text(curly(f.body), "400 " + bs + "px " + BODY, sub, bs * 1.45); y += 20 * u; }
      String(f.bullets || "").split("\n").map(function (b) { return b.trim(); }).filter(Boolean).forEach(function (b) {
        ctx.font = "600 " + bs * 0.95 + "px " + BODY; var bl = lines(ctx, curly(b), contentW - 50 * u);
        if (doDraw) { ctx.fillStyle = dark ? C.red : C.redDeep; ctx.fillRect(pad, y + bs * 0.42, 22 * u, 8 * u); ctx.fillStyle = fg; bl.forEach(function (l, i) { ctx.fillText(l, pad + 46 * u, y + bs * 1.4 * (i + 0.8)); }); }
        y += bl.length * bs * 1.4 + 14 * u;
      });
      if (f.writeIn) {
        y += 20 * u;
        if (doDraw) {
          ctx.strokeStyle = C.steel; ctx.lineWidth = 2 * u; ctx.font = "600 " + 30 * u + "px " + BODY; ctx.fillStyle = fg;
          [["For:", 0], ["I’ll call you on:", 1]].forEach(function (p) { var yy = y + p[1] * 80 * u + 40 * u; ctx.fillText(p[0], pad, yy); var w0 = ctx.measureText(p[0]).width + 20 * u; ctx.beginPath(); ctx.moveTo(pad + w0, yy + 6 * u); ctx.lineTo(W - pad, yy + 6 * u); ctx.stroke(); });
        }
        y += 180 * u;
      }
      return y;
    }
    var k = tall ? 1.3 : 1; while (k > 0.45 && layout(k, false) > by - 20 * u) k -= 0.05;
    var extra = by - 20 * u - layout(k, false);
    if (extra > 0) top += extra * (tall ? 0.4 : 0.25); // balance the empty space on tall formats
    layout(k, true);

    // Bottom block
    var leftW = contentW - qrS - 40 * u, x = pad, yb = by + 20 * u;
    if (f.photo && ljImg) { var pr = 70 * u; circleImg(ctx, ljImg, x + pr, yb + pr, pr, C.red); ctx.fillStyle = fg; ctx.font = "700 " + 40 * u + "px " + DISP; ctx.fillText("Coach LJ", x + pr * 2 + 24 * u, yb + pr - 4 * u); ctx.font = "400 " + 24 * u + "px " + BODY; ctx.fillStyle = sub; ctx.fillText("Veteran · 30+ years in sales", x + pr * 2 + 24 * u, yb + pr + 30 * u); yb += pr * 2 + 30 * u; }
    ctx.font = "700 " + 40 * u + "px " + BODY; var cl = lines(ctx, curly(f.cta), leftW - (dark ? 60 * u : 0));
    if (dark) { ctx.fillStyle = C.redDeep; roundRect(ctx, x, yb, Math.min(leftW, Math.max.apply(null, cl.map(function (l) { return ctx.measureText(l).width; })) + 60 * u), cl.length * 52 * u + 40 * u, 12 * u); ctx.fill(); ctx.fillStyle = "#fff"; cl.forEach(function (l, i) { ctx.fillText(l, x + 30 * u, yb + 20 * u + 52 * u * (i + 0.8)); }); yb += cl.length * 52 * u + 60 * u; }
    else { ctx.fillStyle = C.redDeep; cl.forEach(function (l, i) { ctx.fillText(l, x, yb + 52 * u * (i + 0.8)); }); yb += cl.length * 52 * u + 20 * u; }
    var shown = String(f.link || "").replace(/^https?:\/\//, "").replace(/\/$/, "").replace(/\.html(#.*)?$/, "");
    var ls = 28; ctx.font = "600 " + ls * u + "px " + BODY;
    while (ls > 16 && ctx.measureText(shown).width > leftW) { ls -= 1; ctx.font = "600 " + ls * u + "px " + BODY; }
    if (ctx.measureText(shown).width > leftW) shown = shown.split("/")[0];
    ctx.fillStyle = fg; ctx.fillText(shown, x, yb + 30 * u); yb += 40 * u;
    var contact = [cfg.phone, cfg.email].filter(Boolean).join(" · ");
    if (contact && (f.size === "flyer" || cur === "leave")) { ctx.font = "400 " + 26 * u + "px " + BODY; ctx.fillStyle = sub; ctx.fillText(contact, x, yb + 30 * u); }
    var qx = W - pad - qrS, qy = H - pad - qrS - 40 * u;
    if (f.link) {
      qr(ctx, f.link, qx, qy, qrS, C.navy);
      ctx.fillStyle = fg; ctx.font = "700 " + 24 * u + "px " + BODY; ctx.textAlign = "center"; ctx.fillText(f.qrLabel || "Scan me", qx + qrS / 2, qy + qrS + 32 * u); ctx.textAlign = "left";
    }
  }

  function caption() {
    var L = f.link || SITE;
    if (cur === "workshop" || cur === "leave") return "Sales managers: is your team losing deals to price, payment and “I need to think about it”? I’ll run a free 45-minute workshop at your morning meeting. Every rep leaves with an Objection Armor Card, and you get a signed copy of my book.\n\nPick a morning: " + L + "\n\n#salestraining #cardealership #salesmanager #CentralTexas";
    if (cur === "circle") return "Salespeople: you don’t have to figure it out alone. The Closer’s Circle meets live every Tuesday. Bring your toughest objection and we’ll work it together.\n\nJoin here: " + L + "\n\n#sales #closers #salescoaching";
    if (cur === "objection") return "Heard this one this week? “" + (f.headline || "").replace(/[“”"]/g, "") + "”\n\nHere’s what I’d say: " + (f.quote || "").replace(/[“”]/g, "") + "\n\nThe full breakdown, free: " + L + "\n\n#sales #objectionhandling #carsales";
    if (cur === "fear") return (f.headline || "") + ". " + (f.body || "") + "\n\nWhat happened in your past can quietly cap your income. Find your #1 sales fear in two minutes: " + L + "\n\n#sales #mindset #unbroken";
    if (cur === "award") return "Congratulations to " + f.winner + " of " + f.store + ", our Closer of the Month! " + (f.body || "") + "\n\nKnow a closer who deserves it? " + L + "\n\n#closerofthemonth #sales #recognition";
    return "";
  }

  function pickList() {
    if (T[cur].pick === "objection") return '<label>Pick the objection<select id="ad-pick">' + lib.map(function (o, i) { return '<option value="' + i + '">' + esc(o.objection) + "</option>"; }).join("") + "</select></label>";
    if (T[cur].pick === "fear") return '<label>Pick the fear<select id="ad-pick">' + fears.map(function (o, i) { return '<option value="' + i + '">' + esc(o.name) + "</option>"; }).join("") + "</select></label>";
    return "";
  }
  function applyPick(i) {
    if (T[cur].pick === "objection" && lib[i]) { var o = lib[i]; f.headline = o.objection; f.quote = o.say.replace(/^“|”$/g, "").slice(0, 320).replace(/\s+\S*$/, o.say.length > 320 ? "…" : ""); f.body = ""; f.bullets = ""; f.link = SITE + "/objection-" + o.slug + ".html"; }
    if (T[cur].pick === "fear" && fears[i]) { var x = fears[i]; f.headline = x.name; f.body = x.says; f.bullets = "Your first step: " + x.step; f.quote = ""; f.link = SITE + "/fears.html#fear-finder"; }
  }

  function form() {
    var linkOpts = LINKS.map(function (l) { return '<option value="' + esc(l[1]) + '"' + (l[1] === f.link ? " selected" : "") + ">" + esc(l[0]) + "</option>"; }).join("");
    var custom = !LINKS.some(function (l) { return l[1] === f.link; });
    return '<form class="form" id="ad-form">' +
      '<label>What are you making?<select id="ad-tpl">' + Object.keys(T).map(function (k) { return '<option value="' + k + '"' + (k === cur ? " selected" : "") + ">" + esc(T[k].name) + "</option>"; }).join("") + "</select></label>" +
      pickList() +
      '<div class="two"><label>Size<select name="size">' + Object.keys(SIZES).map(function (k) { return '<option value="' + k + '"' + (k === f.size ? " selected" : "") + ">" + esc(SIZES[k].label) + "</option>"; }).join("") + '</select></label>' +
      '<label>Colors<select name="theme"><option value="dark"' + (f.theme === "dark" ? " selected" : "") + '>Navy (screens)</option><option value="light"' + (f.theme === "light" ? " selected" : "") + ">White (saves ink)</option></select></label></div>" +
      '<label>Small line on top<input name="kicker" value="' + esc(f.kicker) + '"></label>' +
      '<label>Big headline<textarea name="headline" rows="2">' + esc(f.headline) + "</textarea></label>" +
      (cur === "award" ? '<div class="two"><label>Winner<input name="winner" value="' + esc(f.winner) + '"></label><label>Store<input name="store" value="' + esc(f.store) + '"></label></div><label>Winner photo (optional)<input id="ad-photo" type="file" accept="image/*"></label>' : "") +
      (f.quote ? '<label>“Say this” box<textarea name="quote" rows="4">' + esc(f.quote) + "</textarea></label>" : "") +
      '<label>Short paragraph<textarea name="body" rows="3">' + esc(f.body) + "</textarea></label>" +
      '<label>Bullet points (one per line)<textarea name="bullets" rows="3">' + esc(f.bullets) + "</textarea></label>" +
      '<label>Button words<input name="cta" value="' + esc(f.cta) + '"></label>' +
      '<label>Where the QR code goes<select id="ad-link">' + linkOpts + '<option value="custom"' + (custom ? " selected" : "") + ">Another link…</option></select></label>" +
      '<label' + (custom ? "" : " hidden") + ' id="ad-custom-wrap">Link<input id="ad-custom" value="' + esc(custom ? f.link : "") + '" placeholder="https://"></label>' +
      '<label class="checks" style="display:block"><span style="display:flex;gap:.6rem;align-items:center"><input type="checkbox" name="photo"' + (f.photo ? " checked" : "") + "> Put my photo on it</span></label>" +
      "</form>";
  }

  function paint() {
    var cv = document.getElementById("ad-canvas"); if (!cv) return;
    draw(cv);
    var cap = document.getElementById("ad-caption"); if (cap) cap.textContent = caption();
  }

  function mount(el) {
    el.innerHTML = '<div class="ads-grid"><div id="ad-controls"></div><div><div class="ad-preview"><canvas id="ad-canvas" role="img" aria-label="Ad preview"></canvas></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.6rem;margin:.75rem 0"><button class="btn red" id="ad-dl" type="button">Download picture</button><button class="btn line" id="ad-copy" type="button">Copy the caption</button></div>' +
      '<details class="help" open><summary>Caption to paste with it</summary><p class="caption-box" id="ad-caption"></p></details>' +
      '<details class="help"><summary>How to use these</summary><p><b>Drop-ins:</b> print 20 leave-behinds (white colors save ink). Write the manager’s name and the day you’ll call on each one before you walk in.<br><b>Facebook and LinkedIn:</b> download the square post, then paste the caption. Post 3 times a week.<br><b>Every QR code</b> opens your site, and anything they fill out lands in your Desk.</p></details></div></div>';
    choose(cur || "workshop");
    el.addEventListener("input", onInput); el.addEventListener("change", onInput);
    document.getElementById("ad-dl").addEventListener("click", function () {
      var cv = document.getElementById("ad-canvas");
      cv.toBlob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "unbroken-closers-" + cur + "-" + f.size + ".png"; document.body.appendChild(a); a.click(); a.remove(); }, "image/png");
    });
    document.getElementById("ad-copy").addEventListener("click", function () {
      var t = caption();
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { window.UC_desk && window.UC_desk.toast("Caption copied."); }).catch(function () { window.UC_desk && window.UC_desk.toast("Press and hold the caption to copy it."); });
    });
    mounted = true;
  }
  function choose(k) {
    cur = k; f = Object.assign({}, T[k]); f.quote = f.quote || ""; winnerImg = null;
    if (T[k].pick) applyPick(0);
    document.getElementById("ad-controls").innerHTML = form(); paint();
  }
  function onInput(e) {
    var t = e.target;
    if (t.id === "ad-tpl") { if (e.type === "change") choose(t.value); return; }
    if (t.id === "ad-pick") { if (e.type === "change") { applyPick(+t.value); var keep = t.value; document.getElementById("ad-controls").innerHTML = form(); document.getElementById("ad-pick").value = keep; paint(); } return; }
    if (t.id === "ad-link") { var c = t.value === "custom"; document.getElementById("ad-custom-wrap").hidden = !c; if (!c) f.link = t.value; paint(); return; }
    if (t.id === "ad-custom") { f.link = t.value.trim(); paint(); return; }
    if (t.id === "ad-photo") {
      var file = t.files && t.files[0]; if (!file) return;
      var rd = new FileReader(); rd.onload = function () { var im = new Image(); im.onload = function () { winnerImg = im; paint(); }; im.src = rd.result; }; rd.readAsDataURL(file); return;
    }
    if (!t.name || !t.closest("#ad-form")) return;
    f[t.name] = t.type === "checkbox" ? t.checked : t.value;
    paint();
  }

  window.UC_renderAds = function (el) {
    if (mounted && el.querySelector("#ad-canvas")) { paint(); return; }
    var fontsReady = document.fonts ? Promise.all([document.fonts.load("700 40px " + DISP), document.fonts.load("400 20px " + BODY), document.fonts.load("600 20px " + BODY), document.fonts.load("700 20px " + BODY)]).catch(function () {}) : Promise.resolve();
    var data = Promise.all([fetch("data/library.json").then(function (r) { return r.json(); }), fetch("data/fears.json").then(function (r) { return r.json(); })])
      .then(function (d) { lib = d[0]; fears = d[1]; }).catch(function () {});
    var photo = new Promise(function (res) { var im = new Image(); im.onload = function () { ljImg = im; res(); }; im.onerror = function () { res(); }; im.src = cfg.photo || "img/lj.jpg"; });
    el.innerHTML = '<p class="empty">Loading the ad maker…</p>';
    Promise.all([fontsReady, data, photo]).then(function () { mount(el); });
  };
  window.UC_drawAd = function (canvas, key, overrides) { cur = key; f = Object.assign({}, T[key], overrides || {}); f.quote = f.quote || ""; if (T[key].pick && !overrides) applyPick(0); draw(canvas); };
})();
