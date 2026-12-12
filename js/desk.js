/* Coach's Desk: LJ's private client tracker. Talks to /api/desk. */
(function () {
  "use strict";
  var API = "/api/desk";
  var STAGES = ["New", "Talking", "Meeting booked", "Workshop done", "Proposal sent", "Client", "Not now"];
  var INDUSTRIES = ["Car dealership", "F&I office", "Insurance agency", "Home services", "Media / advertising", "Other"];
  var SOURCES = ["Drop-in", "Cold call", "Referral", "Website", "Cal.com booking", "Event", "Friend / past co-worker", "Other"];
  var SERVICE = ["Training #1 done", "Training #2 done", "Scorecard sent to the GM", "Closer of the Month award ordered", "Monthly check-in with the GM", "Payment received"];

  // What happened -> what to do next. days = when the next step is due. ask = pick a date yourself.
  var LOG = {
    "Called": [
      { o: "No answer", days: 2, next: "Call again" },
      { o: "Left a voicemail", days: 2, next: "Call again (left a voicemail)" },
      { o: "Talked: interested", days: 1, next: "Text the workshop link and lock in a date", stage: "Talking" },
      { o: "Booked a workshop or meeting", ask: true, next: "Workshop / meeting at their store", stage: "Meeting booked" },
      { o: "Talked: not right now", days: 30, next: "Check back in", stage: "Not now" },
      { o: "Said no", days: 90, next: "Friendly check-in", stage: "Not now" }
    ],
    "Dropped in": [
      { o: "Manager wasn’t there", days: 2, next: "Call the manager (left a flyer)" },
      { o: "Left a flyer and card", days: 2, next: "Call about the flyer I left" },
      { o: "Talked: interested", days: 1, next: "Call to lock in a workshop date", stage: "Talking" },
      { o: "Booked a workshop or meeting", ask: true, next: "Workshop / meeting at their store", stage: "Meeting booked" },
      { o: "Talked: not right now", days: 30, next: "Drop in again", stage: "Not now" }
    ],
    "Emailed or texted": [
      { o: "Sent it", days: 3, next: "Call to follow up on my message" },
      { o: "They wrote back", days: 1, next: "Call them back" }
    ],
    "Meeting or workshop": [
      { o: "Workshop went great", days: 1, next: "Send the Team Program proposal", stage: "Workshop done" },
      { o: "Sent the proposal", days: 3, next: "Call about the proposal", stage: "Proposal sent" },
      { o: "They signed!", days: 7, next: "Kickoff training", stage: "Client", start: true },
      { o: "Not yet", days: 7, next: "Follow up on the proposal" },
      { o: "No-show", days: 1, next: "Call to rebook" }
    ],
    "Client service": [
      { o: "Training done", days: 14, next: "Next training" },
      { o: "Check-in with the GM done", days: 30, next: "Monthly check-in" },
      { o: "Problem to fix", days: 1, next: "Call the GM back with a fix" }
    ]
  };

  var state = { records: [], tab: "today", stage: "All", q: "" };
  var token = null;
  try { token = localStorage.getItem("uc_desk_token"); } catch (e) {}

  var $ = function (s, el) { return (el || document).querySelector(s); };
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function todayStr(d) { d = d || new Date(); var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function addDays(n) { var d = new Date(); d.setDate(d.getDate() + n); return todayStr(d); }
  function nice(dateStr) {
    if (!dateStr) return "";
    var t = todayStr(), diff = Math.round((new Date(dateStr + "T12:00") - new Date(t + "T12:00")) / 86400000);
    if (diff === 0) return "Today"; if (diff === 1) return "Tomorrow"; if (diff === -1) return "Yesterday";
    if (diff < 0) return Math.abs(diff) + " days late";
    return new Date(dateStr + "T12:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  }
  function when(iso) { try { return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return iso; } }
  function name(r) { return r.business || r.contact || r.email || "No name yet"; }
  function toast(msg) { var t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600); }
  function money(n) { return "$" + Math.round(n || 0).toLocaleString("en-US"); }
  function telHref(p) { return "tel:" + String(p || "").replace(/[^\d+]/g, ""); }

  function call(body) {
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (token || "") }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { d._status = r.status; return d; }); });
  }

  /* ---------- Sign in ---------- */
  function showSignin(msg) { $("#app").hidden = true; $("#signin").hidden = false; $("#signin-msg").textContent = msg || ""; $("#pw").focus(); }
  $("#signin-form").addEventListener("submit", function (e) {
    e.preventDefault();
    $("#signin-msg").textContent = "Checking…";
    call({ op: "login", password: $("#pw").value }).then(function (d) {
      if (!d.token) { $("#signin-msg").textContent = d.error || "That didn’t work."; return; }
      token = d.token; try { localStorage.setItem("uc_desk_token", token); } catch (e2) {}
      $("#pw").value = ""; start();
    }).catch(function () { $("#signin-msg").textContent = "Can’t reach the site. Check your connection."; });
  });
  $("#signout").addEventListener("click", function () { token = null; try { localStorage.removeItem("uc_desk_token"); localStorage.removeItem("uc_desk_cache"); } catch (e) {} showSignin("Signed out."); });

  function load() {
    $("#sync").textContent = "Loading…";
    return call({ op: "list" }).then(function (d) {
      if (d._status === 401) { showSignin(d.error); return; }
      if (!d.records) { $("#sync").textContent = d.error || "Couldn’t load"; return; }
      state.records = d.records;
      try { localStorage.setItem("uc_desk_cache", JSON.stringify(d.records)); } catch (e) {}
      $("#sync").textContent = "Up to date"; render();
    }).catch(function () { $("#sync").textContent = "Offline: showing your last copy"; });
  }
  function start() {
    $("#signin").hidden = true; $("#app").hidden = false;
    try { var c = JSON.parse(localStorage.getItem("uc_desk_cache") || "null"); if (c) { state.records = c; render(); } } catch (e) {}
    load();
  }
  $("#refresh").addEventListener("click", load);

  function save(r, msg) {
    var i = state.records.findIndex(function (x) { return x.id && x.id === r.id; });
    if (i >= 0) state.records[i] = r; else state.records.push(r);
    render(); $("#sync").textContent = "Saving…";
    return call({ op: "save", record: r }).then(function (d) {
      if (d._status === 401) { showSignin(d.error); return null; }
      if (!d.record) { $("#sync").textContent = "Not saved"; toast(d.error || "Not saved. Try again."); return null; }
      var j = state.records.indexOf(r); if (j >= 0) state.records[j] = d.record; else state.records.push(d.record);
      try { localStorage.setItem("uc_desk_cache", JSON.stringify(state.records)); } catch (e) {}
      $("#sync").textContent = "Saved"; if (msg) toast(msg); render(); return d.record;
    }).catch(function () { $("#sync").textContent = "Not saved: offline"; toast("You’re offline. It didn’t save."); return null; });
  }

  /* ---------- Tabs ---------- */
  document.querySelectorAll(".tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      state.tab = b.getAttribute("data-tab");
      document.querySelectorAll(".tabs button").forEach(function (x) { x.removeAttribute("aria-current"); });
      b.setAttribute("aria-current", "page");
      document.querySelectorAll(".tab").forEach(function (t) { t.hidden = t.id !== "tab-" + state.tab; });
      $("#add").hidden = state.tab === "ads";
      render();
    });
  });

  function card(r) {
    var t = todayStr(), d = r.next && r.next.date, cls = r.stage === "Client" ? "client" : !d ? "" : d < t ? "late" : d === t ? "today" : "";
    return '<button type="button" class="card ' + cls + '" data-id="' + esc(r.id) + '"><div class="row1"><b>' + esc(name(r)) + '</b><span class="due">' + esc(nice(d)) + "</span></div>" +
      '<div class="who">' + esc([r.contact !== name(r) ? r.contact : "", r.role, r.phone].filter(Boolean).join(" · ")) + ' <span class="pill">' + esc(r.stage) + "</span></div>" +
      (r.next && r.next.what ? '<div class="what">' + esc(r.next.what) + "</div>" : "") + "</button>";
  }
  function list(arr, emptyMsg) { return arr.length ? arr.map(card).join("") : '<p class="empty">' + emptyMsg + "</p>"; }
  function byNext(a, b) { return (a.next.date || "9999").localeCompare(b.next.date || "9999"); }
  function biz() { return state.records.filter(function (r) { return r.kind !== "rep"; }); }

  var SCRIPTS =
    '<details class="help"><summary>What do I say? (phone)</summary><p class="script">“Hi, this is Coach LJ with Unbroken Closers. Is this the sales manager? I’ll be quick. I run a free 45-minute workshop at your morning meeting on the five objections costing your team deals right now, including customers walking in with ChatGPT numbers. Every rep gets an Objection Armor Card and you get a signed copy of my book. Would Tuesday or Thursday morning work better?”</p></details>' +
    '<details class="help"><summary>What do I say? (drop-in)</summary><p class="script">“Hi, I’m Coach LJ. I coach sales teams here in Central Texas. Is the sales manager around for two minutes?” If yes, use the phone script. If no: “No problem. Could you hand them this? I’ll call tomorrow.” Write their name on the flyer, then log it before you leave the parking lot.</p></details>' +
    '<details class="help"><summary>What do I say? (voicemail)</summary><p class="script">“Hi [name], Coach LJ with Unbroken Closers. I help sales teams close the deals they’re losing to price and payment objections. I’d love to give your team a free 45-minute workshop. Call me back at [your number]. Again, Coach LJ, [your number].”</p></details>' +
    '<details class="help"><summary>The 3 rules</summary><p>1. Every morning, call everyone on this page first. 2. Right after every call, drop-in or email, press the business and tap <b>Log what happened</b>. 3. Never leave a business without a next step. The Desk picks the date for you.</p></details>';

  function renderToday() {
    var t = todayStr(), week = addDays(7);
    var withNext = biz().filter(function (r) { return r.next && r.next.date; }).sort(byNext);
    var late = withNext.filter(function (r) { return r.next.date < t; });
    var now = withNext.filter(function (r) { return r.next.date === t; });
    var soon = withNext.filter(function (r) { return r.next.date > t && r.next.date <= week; });
    var noNext = biz().filter(function (r) { return !(r.next && r.next.date) && r.stage !== "Client"; });
    $("#tab-today").innerHTML =
      '<div class="stats"><div class="stat"><b>' + now.length + '</b><span>today</span></div><div class="stat late"><b>' + late.length + '</b><span>overdue</span></div><div class="stat"><b>' + soon.length + "</b><span>this week</span></div></div>" +
      (late.length ? '<div class="group-title"><h2>Overdue</h2><span>Do these first</span></div>' + list(late, "") : "") +
      '<div class="group-title"><h2>Today</h2><span>' + new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) + "</span></div>" +
      list(now, state.records.length ? "Nothing due today. Make 10 new calls or do 3 drop-ins, and add each one with <b>+ Add</b>." : "Your Desk is empty. Tap <b>+ Add</b> to put in your first business.") +
      '<div class="group-title"><h2>Next 7 Days</h2></div>' + list(soon, "Nothing scheduled this week yet.") +
      (noNext.length ? '<div class="group-title"><h2>Needs a Next Step</h2><span>Give each one a date</span></div>' + list(noNext, "") : "") +
      '<div class="group-title"><h2>Cheat Sheet</h2></div>' + SCRIPTS;
  }

  function renderPipeline() {
    var all = biz(), q = state.q.toLowerCase();
    var counts = {}; STAGES.forEach(function (s) { counts[s] = 0; }); all.forEach(function (r) { counts[r.stage] = (counts[r.stage] || 0) + 1; });
    var shown = all.filter(function (r) { return (state.stage === "All" || r.stage === state.stage) && (!q || JSON.stringify([r.business, r.contact, r.phone, r.email, r.notes]).toLowerCase().indexOf(q) >= 0); })
      .sort(function (a, b) { return STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || byNext(a, b); });
    $("#tab-pipeline").innerHTML =
      '<input class="search" id="q" type="search" placeholder="Search name, phone, email, notes" value="' + esc(state.q) + '">' +
      '<div class="chips">' + ["All"].concat(STAGES).map(function (s) { return '<button type="button" class="chip" data-stage="' + esc(s) + '" aria-pressed="' + (state.stage === s) + '">' + esc(s) + " " + (s === "All" ? all.length : counts[s]) + "</button>"; }).join("") + "</div>" +
      list(shown, "No businesses here yet.");
    $("#q").addEventListener("input", function (e) { state.q = e.target.value; var pos = e.target.selectionStart; renderPipeline(); var n = $("#q"); n.focus(); n.setSelectionRange(pos, pos); });
    document.querySelectorAll("#tab-pipeline .chip").forEach(function (c) { c.addEventListener("click", function () { state.stage = c.getAttribute("data-stage"); renderPipeline(); }); });
  }

  function renderClients() {
    var cl = biz().filter(function (r) { return r.stage === "Client"; });
    var mrr = cl.reduce(function (s, r) { return s + (r.value || 0); }, 0), m = todayStr().slice(0, 7);
    var open = cl.filter(function (r) { var s = (r.service || {})[m] || {}; return SERVICE.some(function (k) { return !s[k]; }); }).length;
    $("#tab-clients").innerHTML =
      '<div class="stats"><div class="stat"><b>' + cl.length + '</b><span>clients</span></div><div class="stat"><b>' + money(mrr) + '</b><span>a month</span></div><div class="stat late"><b>' + open + "</b><span>with to-dos this month</span></div></div>" +
      list(cl, "No clients yet. When a business signs, open it, tap <b>Log what happened</b>, then <b>Meeting or workshop</b> and <b>They signed!</b>") +
      '<details class="help"><summary>How to take care of a client every month</summary><p>Open the client and work down the checklist: two trainings, the scorecard to the GM, the Closer of the Month award, a check-in with the GM and the payment. A new checklist starts every month by itself.</p></details>';
  }

  function renderSignups() {
    var reps = state.records.filter(function (r) { return r.kind === "rep"; }).sort(function (a, b) { return (b.createdAt || "").localeCompare(a.createdAt || ""); });
    $("#tab-signups").innerHTML = '<p class="step-lbl">Reps who took the assessment, Fear Finder or joined the newsletter. They get your follow-up emails automatically. Invite the good ones to the Closer’s Circle, and ask where they work: their manager could be your next client.</p>' +
      (reps.length ? reps.map(function (r) { return '<button type="button" class="card" data-id="' + esc(r.id) + '"><div class="row1"><b>' + esc(r.contact || r.email) + '</b><span class="due">' + esc(when(r.createdAt)) + '</span></div><div class="who">' + esc(r.email) + " · " + esc(r.source) + "</div></button>"; }).join("") : '<p class="empty">No signups yet.</p>');
  }

  function render() {
    if (state.tab === "today") renderToday();
    else if (state.tab === "pipeline") renderPipeline();
    else if (state.tab === "clients") renderClients();
    else if (state.tab === "signups") renderSignups();
    else if (state.tab === "ads" && window.UC_renderAds) window.UC_renderAds($("#tab-ads"));
  }
  $(".body").addEventListener("click", function (e) {
    var c = e.target.closest(".card[data-id]"); if (!c) return;
    var r = state.records.find(function (x) { return x.id === c.getAttribute("data-id"); }); if (r) openRecord(r);
  });

  /* ---------- Sheet ---------- */
  var lastFocus = null;
  function openSheet(title, html) {
    lastFocus = document.activeElement;
    $("#sheet-title").textContent = title; $("#sheet-body").innerHTML = html;
    $("#sheet").hidden = false; $("#sheet-back").hidden = false; document.body.style.overflow = "hidden";
    $("#sheet-body").scrollTop = 0; $("#sheet-close").focus();
  }
  function closeSheet() { $("#sheet").hidden = true; $("#sheet-back").hidden = true; document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }
  $("#sheet-close").addEventListener("click", closeSheet);
  $("#sheet-back").addEventListener("click", closeSheet);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#sheet").hidden) closeSheet(); });

  function opts(arr, cur) { return arr.map(function (s) { return '<option' + (s === cur ? " selected" : "") + ">" + esc(s) + "</option>"; }).join(""); }
  function fieldsForm(r) {
    return '<form class="form" id="f">' +
      '<label>Business name<input name="business" value="' + esc(r.business) + '" placeholder="Killeen Ford"></label>' +
      '<div class="two"><label>Who you talk to<input name="contact" value="' + esc(r.contact) + '" placeholder="Pat Jones"></label><label>Their job<input name="role" value="' + esc(r.role) + '" placeholder="Sales manager"></label></div>' +
      '<div class="two"><label>Phone<input name="phone" type="tel" value="' + esc(r.phone) + '"></label><label>Email<input name="email" type="email" value="' + esc(r.email) + '"></label></div>' +
      '<label>Address<input name="address" value="' + esc(r.address) + '" placeholder="Street, city"></label>' +
      '<div class="two"><label>Type of business<select name="industry"><option value="">Pick one</option>' + opts(INDUSTRIES, r.industry) + '</select></label><label>How you met<select name="source"><option value="">Pick one</option>' + opts(SOURCES.indexOf(r.source) >= 0 || !r.source ? SOURCES : SOURCES.concat(r.source), r.source) + "</select></label></div>" +
      '<div class="two"><label>Stage<select name="stage">' + opts(STAGES, r.stage || "New") + '</select></label><label>Team size<input name="teamSize" value="' + esc(r.teamSize) + '" placeholder="8 reps"></label></div>' +
      '<div class="two"><label>Monthly amount ($)<input name="value" type="number" min="0" step="1" value="' + esc(r.value || "") + '" placeholder="1200"></label><label>Client since<input name="startDate" type="date" value="' + esc(r.startDate) + '"></label></div>' +
      '<label>Notes<textarea name="notes" placeholder="Anything worth remembering: names of reps, what the GM cares about, best time to call">' + esc(r.notes) + "</textarea></label>" +
      "</form>";
  }
  function readForm(r) {
    var f = $("#f"); if (!f) return r;
    ["business", "contact", "role", "phone", "email", "address", "industry", "source", "stage", "teamSize", "startDate", "notes"].forEach(function (k) { if (f.elements[k]) r[k] = f.elements[k].value.trim(); });
    r.value = Number(f.elements.value.value) || 0;
    return r;
  }

  function addRecord() {
    var r = { kind: "business", stage: "New", source: "", next: { date: addDays(1), what: "Call to introduce myself and offer the free workshop" }, log: [] };
    openSheet("Add a Business",
      fieldsForm(r).replace("</form>", '<label>Next step<input name="nextWhat" value="' + esc(r.next.what) + '"></label><label>When<input name="nextDate" type="date" value="' + r.next.date + '"></label><button class="btn red wide" type="submit">Save</button></form>'));
    $("#f").elements.business.focus();
    $("#f").addEventListener("submit", function (e) {
      e.preventDefault(); readForm(r);
      if (!r.business && !r.contact) { toast("Put in a business or a name first."); return; }
      r.next = { date: $("#f").elements.nextDate.value, what: $("#f").elements.nextWhat.value.trim() };
      r.log = [{ at: new Date().toISOString(), type: "Added", outcome: r.source ? "Met by " + r.source.toLowerCase() : "Added to the Desk", note: "" }];
      closeSheet(); save(r, "Saved. It’s on your list.");
    });
  }
  $("#add").addEventListener("click", addRecord);

  function gcal(r) {
    if (!r.next || !r.next.date) return "";
    var d = r.next.date.replace(/-/g, ""), d2 = todayStr(new Date(new Date(r.next.date + "T12:00").getTime() + 86400000)).replace(/-/g, "");
    return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent((r.next.what || "Follow up") + ": " + name(r)) + "&dates=" + d + "/" + d2 +
      "&details=" + encodeURIComponent([r.contact, r.phone, r.email, "Open the Desk: " + location.origin + "/desk.html"].filter(Boolean).join("\n")) + (r.address ? "&location=" + encodeURIComponent(r.address) : "");
  }

  function openRecord(r) {
    var m = todayStr().slice(0, 7), svc = (r.service || {})[m] || {};
    var maps = r.address ? "https://maps.google.com/?q=" + encodeURIComponent(r.address) : "https://maps.google.com/?q=" + encodeURIComponent(name(r));
    var html =
      '<div class="actions">' +
      '<a href="' + (r.phone ? telHref(r.phone) : "#") + '" aria-disabled="' + !r.phone + '"><span class="ico" aria-hidden="true">📞</span>Call</a>' +
      '<a href="' + (r.phone ? "sms:" + String(r.phone).replace(/[^\d+]/g, "") : "#") + '" aria-disabled="' + !r.phone + '"><span class="ico" aria-hidden="true">💬</span>Text</a>' +
      '<a href="' + (r.email ? "mailto:" + esc(r.email) : "#") + '" aria-disabled="' + !r.email + '"><span class="ico" aria-hidden="true">✉️</span>Email</a>' +
      '<a href="' + esc(maps) + '" target="_blank" rel="noopener"><span class="ico" aria-hidden="true">📍</span>Map</a></div>' +
      '<button class="btn red wide" id="log-btn" type="button">Log what happened</button>' +
      '<div class="next-box" style="margin-top:1rem"><div class="lbl">Next step</div><form class="form" id="nf"><input name="what" value="' + esc(r.next && r.next.what) + '" placeholder="What’s next?"><div class="two"><input name="date" type="date" value="' + esc(r.next && r.next.date) + '"><button class="btn navy" type="submit">Update</button></div></form>' +
      (r.next && r.next.date ? '<p style="margin:.5rem 0 0"><a href="' + esc(gcal(r)) + '" target="_blank" rel="noopener">Add this to my Google Calendar</a></p>' : "") + "</div>" +
      (r.stage === "Client" ? '<h3>This Month’s Checklist</h3><div class="checks" id="svc">' + SERVICE.map(function (k, i) { return '<label><input type="checkbox" data-k="' + esc(k) + '"' + (svc[k] ? " checked" : "") + ">" + esc(k) + "</label>"; }).join("") + "</div>" : "") +
      (r.kind === "rep" ? '<button class="btn line wide" id="promote" type="button" style="margin-bottom:1rem">Move to my pipeline (they could be a client)</button>' : "") +
      "<h3>What’s Happened</h3>" +
      ((r.log || []).length ? '<ul class="timeline">' + r.log.slice().reverse().map(function (e) { return '<li><div class="when">' + esc(when(e.at)) + " · " + esc(e.type) + "</div><b>" + esc(e.outcome) + "</b>" + (e.note ? '<div class="note">' + esc(e.note) + "</div>" : "") + "</li>"; }).join("") + "</ul>" : '<p class="empty">Nothing logged yet.</p>') +
      '<h3 style="margin-top:1.5rem">Details</h3>' + fieldsForm(r).replace("</form>", '<button class="btn navy wide" type="submit">Save details</button></form>') +
      '<button class="danger-link" id="del" type="button">Delete this record</button>';
    openSheet(name(r), html);
    $("#log-btn").addEventListener("click", function () { logFlow(r); });
    $("#nf").addEventListener("submit", function (e) { e.preventDefault(); r.next = { what: e.target.what.value.trim(), date: e.target.date.value }; save(r, "Next step saved."); openRecord(r); });
    $("#f").addEventListener("submit", function (e) { e.preventDefault(); readForm(r); save(r, "Saved."); $("#sheet-title").textContent = name(r); });
    var sv = $("#svc"); if (sv) sv.addEventListener("change", function (e) {
      r.service = r.service || {}; r.service[m] = r.service[m] || {}; r.service[m][e.target.getAttribute("data-k")] = e.target.checked; save(r, e.target.checked ? "Checked off." : "Unchecked.");
    });
    var pr = $("#promote"); if (pr) pr.addEventListener("click", function () { r.kind = "business"; r.stage = "New"; r.next = { date: todayStr(), what: "Call: ask where they work and who their manager is" }; save(r, "Moved to your pipeline."); closeSheet(); });
    $("#del").addEventListener("click", function () {
      if (!window.confirm("Delete " + name(r) + "? This can’t be undone.")) return;
      state.records = state.records.filter(function (x) { return x !== r; }); render(); closeSheet();
      call({ op: "delete", id: r.id }).then(function (d) { toast(d.ok ? "Deleted." : "Couldn’t delete. Refresh and try again."); });
    });
  }

  // Step 1: what did you do? Step 2: what happened? Step 3: confirm the next step.
  function logFlow(r) {
    openSheet("What Did You Do?", '<p class="step-lbl">Step 1 of 3 · ' + esc(name(r)) + '</p><div class="big-choices">' +
      Object.keys(LOG).map(function (k) { return '<button type="button" data-k="' + esc(k) + '">' + esc(k) + "</button>"; }).join("") + "</div>");
    document.querySelectorAll(".big-choices button").forEach(function (b) { b.addEventListener("click", function () { step2(r, b.getAttribute("data-k")); }); });
  }
  function step2(r, type) {
    openSheet("What Happened?", '<p class="step-lbl">Step 2 of 3 · ' + esc(type) + '</p><div class="big-choices">' +
      LOG[type].map(function (x, i) { return '<button type="button" data-i="' + i + '">' + esc(x.o) + "</button>"; }).join("") + "</div>");
    document.querySelectorAll(".big-choices button").forEach(function (b) { b.addEventListener("click", function () { step3(r, type, LOG[type][+b.getAttribute("data-i")]); }); });
  }
  function step3(r, type, rule) {
    var date = rule.ask ? addDays(7) : addDays(rule.days);
    openSheet("Next Step", '<p class="step-lbl">Step 3 of 3 · ' + esc(type) + ": " + esc(rule.o) + '</p><form class="form" id="lf">' +
      (rule.stage && rule.stage !== r.stage ? '<p class="script">Moving them to <b>' + esc(rule.stage) + "</b>.</p>" : "") +
      '<label>Anything to remember? (optional)<textarea name="note" placeholder="Who you talked to, what they said, what they care about"></textarea></label>' +
      '<label>' + (rule.ask ? "What day is it?" : "Next step") + '<input name="what" value="' + esc(rule.next) + '"></label>' +
      '<label>When' + (rule.ask ? "" : " (I picked it for you, change it if you want)") + '<input name="date" type="date" value="' + date + '" required></label>' +
      '<button class="btn red wide" type="submit">Save</button></form>');
    $("#lf").elements.note.focus();
    $("#lf").addEventListener("submit", function (e) {
      e.preventDefault(); var f = e.target;
      r.log = (r.log || []).concat({ at: new Date().toISOString(), type: type, outcome: rule.o, note: f.note.value.trim() });
      if (rule.stage) r.stage = rule.stage;
      if (rule.start && !r.startDate) r.startDate = todayStr();
      r.next = { what: f.what.value.trim(), date: f.date.value };
      save(r, "Logged. Next: " + nice(r.next.date) + ".").then(function (saved) { if (saved) openRecord(saved); });
    });
  }

  /* ---------- Export (backup to a spreadsheet) ---------- */
  $("#export").addEventListener("click", function () {
    var cols = ["business", "contact", "role", "phone", "email", "address", "industry", "source", "stage", "value", "startDate", "nextDate", "nextWhat", "lastActivity", "notes"];
    var rows = [cols.join(",")].concat(state.records.map(function (r) {
      var last = (r.log || [])[r.log.length - 1];
      var v = { nextDate: r.next && r.next.date, nextWhat: r.next && r.next.what, lastActivity: last ? when(last.at) + " " + last.type + ": " + last.outcome : "" };
      return cols.map(function (c) { var x = String(v[c] != null ? v[c] : r[c] == null ? "" : r[c]); return '"' + x.replace(/"/g, '""') + '"'; }).join(",");
    }));
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    a.download = "coach-desk-" + todayStr() + ".csv"; document.body.appendChild(a); a.click(); a.remove();
  });

  window.UC_desk = { toast: toast };
  if (token) start(); else showSignin();
})();
