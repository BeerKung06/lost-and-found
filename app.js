/* การทำงานทั้งหมด: ประเภทสิ่งของอยู่ที่ CATS, จับคู่รายการอยู่ที่ scorePair */
(function () {
  // ค่าตั้งค่าอยู่ใน config.js (SUPABASE_URL, SUPABASE_KEY)
  var SUPABASE_URL = window.LF_CONFIG.SUPABASE_URL, SUPABASE_KEY = window.LF_CONFIG.SUPABASE_KEY;
  var CATS = ["กระเป๋า/กระเป๋าสตางค์", "โทรศัพท์/อุปกรณ์อิเล็กทรอนิกส์", "กุญแจ", "เอกสาร/บัตร", "เครื่องประดับ/นาฬิกา", "เสื้อผ้า/ร่ม", "สัตว์เลี้ยง", "อื่น ๆ"];
  var KIND_LABEL = { lost: "ของหาย", found: "เจอของ" };
  var items = [];
  var state = { kind: "all", q: "", cat: "all", status: "open" };
  var db = null, myId = null, canWrite = true, local = false;

  var remote = !!(SUPABASE_URL && SUPABASE_KEY);
  function api(method, query, body) {
    return fetch(SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/items" + (query || ""), {
      method: method,
      headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return method === "GET" ? r.json() : null;
    });
  }
  function loadRemote() {
    return api("GET", "?select=*&order=createdAt.desc&limit=500").then(function (rows) {
      items = rows.map(function (x) { x.createdAt = +x.createdAt || 0; x.photo = x.photo || ""; return x; });
      say(""); render();
    }).catch(function () { say("โหลดรายการไม่ได้ในขณะนี้ กำลังลองใหม่"); });
  }
  function getMyId() {
    try { var v = localStorage.getItem("lf_uid"); if (!v) { v = "u" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("lf_uid", v); } return v; } catch (e) { return "u" + Math.random().toString(36).slice(2); }
  }

  var $ = function (id) { return document.getElementById(id); };
  var listEl = $("list");

  function fillCats() {
    var f = $("f-cat"), cf = $("catFilter");
    cf.appendChild(new Option("ทุกประเภท", "all"));
    CATS.forEach(function (c) { f.appendChild(new Option(c, c)); cf.appendChild(new Option(c, c)); });
  }
  function todayISO() {
    var d = new Date(); var m = String(d.getMonth() + 1).padStart(2, "0"), dd = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + dd;
  }
  function fmtDate(iso) {
    if (!iso) return "-";
    var p = iso.split("-"); if (p.length !== 3) return iso;
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function metaRow(label, value) {
    var d = el("div"); d.appendChild(document.createTextNode(label + " ")); d.appendChild(el("b", null, value)); return d;
  }

  function visible() {
    var q = state.q.trim().toLowerCase();
    return items.filter(function (it) {
      if (state.kind !== "all" && it.kind !== state.kind) return false;
      // open = still waiting; found = a lost item its owner got back; returned = a found item handed to its owner
      var st = !it.resolved ? "open" : (it.kind === "lost" ? "found" : "returned");
      if (st !== state.status) return false;
      if (state.cat !== "all" && it.cat !== state.cat) return false;
      if (!q) return true;
      return [it.title, it.place, it.desc, it.cat].join(" ").toLowerCase().indexOf(q) !== -1;
    });
  }

  function goTo(id) {
    state.kind = "all"; state.q = ""; state.cat = "all"; state.status = "open";
    Array.prototype.forEach.call($("statusTabs").children, function (t) { t.setAttribute("aria-pressed", String(t.dataset.status === "open")); });
    $("q").value = ""; $("catFilter").value = "all";
    Array.prototype.forEach.call($("tabs").children, function (t) { t.setAttribute("aria-pressed", String(t.dataset.kind === "all")); });
    render();
    var target = document.getElementById("item-" + id);
    if (!target) return;
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    target.classList.add("flash");
    setTimeout(function () { target.classList.remove("flash"); }, 2500);
  }
  // "new since your last visit": last-visit time lives in this browser only
  var seenAt = 0;
  function saveSeen() { try { localStorage.setItem("lf_lastSeen", String(Date.now())); } catch (e) {} }
  try { var sv = localStorage.getItem("lf_lastSeen"); if (sv) seenAt = +sv || 0; } catch (e) {}
  if (!seenAt) { seenAt = Date.now(); saveSeen(); }
  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") saveSeen(); });
  window.addEventListener("pagehide", saveSeen);
  function isNew(it) { return it.createdAt > seenAt && !(myId && it.authorId === myId); }
  function updateNewBar() {
    var nb = $("newbar"), l = 0, f = 0;
    items.forEach(function (it) { if (isNew(it)) { if (it.kind === "lost") l++; else f++; } });
    if (!l && !f) { nb.hidden = true; return; }
    nb.textContent = "";
    nb.appendChild(el("span", null, "ใหม่ตั้งแต่คุณเข้าครั้งล่าสุด: ของหาย " + l + " · เจอของ " + f));
    var b = el("button", "btn ghost small", "ทำเครื่องหมายว่าอ่านแล้ว"); b.type = "button";
    b.addEventListener("click", function () { seenAt = Date.now(); saveSeen(); render(); });
    nb.appendChild(b); nb.hidden = false;
  }
  var openM = {};
  function grams(s) {
    s = (s || "").toLowerCase().replace(/[\s\d\-_.,\/()]+/g, "");
    var g = {};
    for (var i = 0; i < s.length - 1; i++) g[s.substr(i, 2)] = 1;
    if (s.length === 1) g[s] = 1;
    return g;
  }
  function overlap(a, b) {
    var na = Object.keys(a).length, nb = Object.keys(b).length;
    if (!na || !nb) return 0;
    var c = 0; for (var k in a) if (b[k]) c++;
    return c / Math.min(na, nb);
  }
  function scorePair(a, b) {
    var s = 0;
    if (a.cat === b.cat) s += 3;
    var t = overlap(grams(a.title), grams(b.title));
    var p = overlap(grams(a.place), grams(b.place));
    var d = overlap(grams(a.desc), grams(b.desc));
    s += t * 5 + p * 2 + d * 2;
    var lost = a.kind === "lost" ? a : b, found = a.kind === "lost" ? b : a;
    if (lost.date && found.date) {
      var diff = (Date.parse(found.date) - Date.parse(lost.date)) / 864e5;
      if (diff >= 0 && diff <= 30) s += 1;
    }
    return { s: s, t: t, p: p };
  }
  // image similarity: 64-bit difference hash + 4x4 colour grid, computed in the browser and cached
  var sigCache = {}, sigBusy = {}, sigTimer = null;
  function photoKey(it) { return it.id + ":" + it.photo.length; }
  function hasPhoto(it) { return typeof it.photo === "string" && it.photo.indexOf("data:image/jpeg;base64,") === 0; }
  function computeSig(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onerror = reject;
      img.onload = function () {
        var g = document.createElement("canvas"); g.width = 9; g.height = 8;
        var gx = g.getContext("2d"); gx.drawImage(img, 0, 0, 9, 8);
        var d = gx.getImageData(0, 0, 9, 8).data, gray = [], bits = [], y, x;
        for (var i = 0; i < 72; i++) gray.push(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
        for (y = 0; y < 8; y++) for (x = 0; x < 8; x++) bits.push(gray[y * 9 + x] > gray[y * 9 + x + 1] ? 1 : 0);
        var c = document.createElement("canvas"); c.width = 4; c.height = 4;
        var cx = c.getContext("2d"); cx.drawImage(img, 0, 0, 4, 4);
        var cd = cx.getImageData(0, 0, 4, 4).data, col = [];
        for (var j = 0; j < 16; j++) col.push(cd[j * 4], cd[j * 4 + 1], cd[j * 4 + 2]);
        resolve({ h: bits, c: col });
      };
      img.src = url;
    });
  }
  function ensureSigs() {
    items.forEach(function (it) {
      if (!hasPhoto(it)) return;
      var k = photoKey(it);
      if (sigCache[k] || sigBusy[k]) return;
      sigBusy[k] = true;
      computeSig(it.photo).then(function (s) { sigCache[k] = s; }, function () { sigCache[k] = { bad: true }; }).then(function () {
        clearTimeout(sigTimer); sigTimer = setTimeout(render, 150);
      });
    });
  }
  function imgSim(a, b) {
    if (!hasPhoto(a) || !hasPhoto(b)) return null;
    var sa = sigCache[photoKey(a)], sb = sigCache[photoKey(b)];
    if (!sa || !sb || sa.bad || sb.bad) return null;
    var ham = 0, i;
    for (i = 0; i < 64; i++) if (sa.h[i] !== sb.h[i]) ham++;
    var diff = 0;
    for (i = 0; i < 48; i++) diff += Math.abs(sa.c[i] - sb.c[i]);
    var colorSim = Math.max(0, 1 - (diff / 48 / 255) * 2.5);
    return 0.5 * (1 - ham / 64) + 0.5 * colorSim;
  }
  function matchesFor(it) {
    if (it.resolved) return [];
    var out = [];
    items.forEach(function (x) {
      if (x.id === it.id || x.kind === it.kind || x.resolved) return;
      var r = scorePair(it, x);
      var sim = imgSim(it, x), total = r.s;
      if (sim !== null && sim >= 0.7) total += (sim - 0.7) * 20;
      var textOk = r.t >= 0.3 || r.p >= 0.5, imgOk = sim !== null && sim >= 0.82;
      if (total >= 4.5 && (textOk || imgOk)) out.push({ item: x, s: total, sim: sim });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    return out.slice(0, 5);
  }

  function render() {
    ensureSigs();
    updateNewBar();
    var nFound = items.filter(function (x) { return x.resolved && x.kind === "lost"; }).length;
    var nRet = items.filter(function (x) { return x.resolved && x.kind === "found"; }).length;
    document.querySelector('#statusTabs [data-status="open"]').textContent = "ยังไม่เสร็จ (" + (items.length - nFound - nRet) + ")";
    document.querySelector('#statusTabs [data-status="found"]').textContent = "เจอของแล้ว (" + nFound + ")";
    document.querySelector('#statusTabs [data-status="returned"]').textContent = "ส่งคืนแล้ว (" + nRet + ")";
    var rows = visible();
    listEl.textContent = "";
    $("count").textContent = items.length ? "แสดง " + rows.length + " จาก " + items.length + " รายการ" : "";
    if (!rows.length && state.status !== "open" && state.kind === "all" && state.cat === "all" && !state.q.trim()) {
      var ed = el("div", "empty");
      var isFoundTab = state.status === "found";
      ed.appendChild(el("strong", null, isFoundTab ? "ยังไม่มีรายการที่เจอของแล้ว" : "ยังไม่มีรายการที่ส่งคืนแล้ว"));
      ed.appendChild(document.createTextNode(isFoundTab ? "เมื่อคนที่ทำของหายกด “เจอของแล้ว” รายการจะย้ายมาอยู่ที่นี่" : "เมื่อคนที่เจอของกด “คืนเจ้าของแล้ว” รายการจะย้ายมาอยู่ที่นี่"));
      listEl.appendChild(ed);
      return;
    }
    if (!rows.length) {
      var e = el("div", "empty");
      e.appendChild(el("strong", null, items.length ? "ไม่พบรายการที่ตรงกับคำค้น" : "ยังไม่มีรายการ"));
      e.appendChild(document.createTextNode(items.length ? "ลองเปลี่ยนคำค้นหรือประเภท" : "กด “แจ้งของหาย / เจอของ” เพื่อโพสต์รายการแรก"));
      listEl.appendChild(e);
      return;
    }
    rows.forEach(function (it) {
      var c = el("article", "card" + (it.resolved ? " done" : ""));
      c.id = "item-" + it.id;
      var tr = el("div", "chiprow");
      tr.appendChild(el("span", "chip " + it.kind, KIND_LABEL[it.kind] || ""));
      if (isNew(it)) tr.appendChild(el("span", "chip newtag", "ใหม่"));
      c.appendChild(tr);
      if (typeof it.photo === "string" && it.photo.indexOf("data:image/jpeg;base64,") === 0) {
        var im = el("img", "photo"); im.src = it.photo; im.alt = "รูปของ " + it.title; im.loading = "lazy"; c.appendChild(im);
      }
      c.appendChild(el("h3", null, it.title));
      var m = el("div", "meta");
      m.appendChild(metaRow("สถานที่", it.place));
      m.appendChild(metaRow("วันที่", fmtDate(it.date)));
      m.appendChild(metaRow("ประเภท", it.cat));
      c.appendChild(m);
      if (it.desc) c.appendChild(el("p", "desc", it.desc));
      if (it.resolved) c.appendChild(el("div", "stamp", it.kind === "lost" ? "เจอแล้ว" : "คืนเจ้าของแล้ว"));
      var ct = el("div", "contact");
      ct.appendChild(el("span", null, "ติดต่อ: " + it.contact));
      var copy = el("button", "btn ghost small", "คัดลอก"); copy.type = "button";
      copy.addEventListener("click", function () {
        var done = function () { copy.textContent = "คัดลอกแล้ว"; setTimeout(function () { copy.textContent = "คัดลอก"; }, 1500); };
        try { navigator.clipboard.writeText(it.contact).then(done, function () { copy.textContent = it.contact; }); } catch (e) { copy.textContent = "เลือกข้อความเอง"; }
      });
      ct.appendChild(copy);
      c.appendChild(ct);
      var ms = matchesFor(it);
      if (ms.length) {
        var mb = el("button", "match-btn", (openM[it.id] ? "▾ " : "▸ ") + "อาจตรงกัน " + ms.length + " รายการ");
        mb.type = "button"; mb.setAttribute("aria-expanded", String(!!openM[it.id]));
        mb.addEventListener("click", function () { openM[it.id] = !openM[it.id]; render(); });
        c.appendChild(mb);
        if (openM[it.id]) {
          var ml = el("div", "match-list");
          ms.forEach(function (m) {
            var x = m.item, row = el("div", "match-item");
            row.appendChild(el("span", "chip " + x.kind, KIND_LABEL[x.kind] || ""));
            row.appendChild(el("strong", null, x.title));
            row.appendChild(el("div", "m", x.place + " · " + fmtDate(x.date)));
            if (m.sim !== null && m.sim >= 0.7) row.appendChild(el("div", "m", "ภาพคล้ายกันประมาณ " + Math.round(m.sim * 100) + "%"));
            row.appendChild(el("div", "m", "ติดต่อ: " + x.contact));
            var go = el("button", "btn ghost small", "ไปที่โพสต์นี้"); go.type = "button";
            go.addEventListener("click", function () { goTo(x.id); });
            row.appendChild(go);
            ml.appendChild(row);
          });
          c.appendChild(ml);
        }
      }
      if (myId && it.authorId === myId) {
        var a = el("div", "actions");
        var r = el("button", "btn ghost small", it.resolved ? "เปิดรายการอีกครั้ง" : (it.kind === "lost" ? "เจอของแล้ว" : "คืนเจ้าของแล้ว")); r.type = "button";
        r.addEventListener("click", function () { toggleResolved(it); });
        var d = el("button", "btn ghost small", "ลบโพสต์"); d.type = "button";
        d.addEventListener("click", function () {
          if (d.dataset.sure !== "1") { d.dataset.sure = "1"; d.textContent = "กดอีกครั้งเพื่อลบ"; return; }
          removeItem(it);
        });
        a.appendChild(r); a.appendChild(d); c.appendChild(a);
      }
      listEl.appendChild(c);
    });
  }

  var photoData = "";
  function readPhoto(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onerror = reject;
      fr.onload = function () {
        var img = new Image();
        img.onerror = reject;
        img.onload = function () {
          var max = 720, s = Math.min(1, max / Math.max(img.width, img.height));
          var cv = document.createElement("canvas");
          cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
          var cx = cv.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
          cx.drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL("image/jpeg", 0.72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  $("f-photo").addEventListener("change", function (e) {
    var f = e.target.files && e.target.files[0];
    photoData = ""; $("photoPrev").textContent = "";
    if (!f) return;
    if (f.type.indexOf("image/") !== 0) { $("formErr").textContent = "เลือกไฟล์รูปภาพเท่านั้น"; e.target.value = ""; return; }
    $("formErr").textContent = "";
    readPhoto(f).then(function (d) {
      photoData = d;
      var p = el("img", "photo"); p.src = d; p.alt = "ตัวอย่างรูปที่แนบ"; $("photoPrev").appendChild(p);
    }, function () { $("formErr").textContent = "เปิดรูปนี้ไม่ได้ ลองใช้ไฟล์ JPG หรือ PNG"; e.target.value = ""; });
  });

  function say(t) { $("status").textContent = t || ""; }

  function toggleResolved(it) {
    if (local) { it.resolved = !it.resolved; render(); return; }
    if (remote) { api("PATCH", "?id=eq." + encodeURIComponent(it.id), { resolved: !it.resolved }).then(loadRemote, function () { say("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"); }); return; }
    db.doc("items/" + it.id).update({ resolved: !it.resolved }).catch(function () { say("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"); });
  }
  function removeItem(it) {
    if (local) { items = items.filter(function (x) { return x.id !== it.id; }); render(); return; }
    if (remote) { api("DELETE", "?id=eq." + encodeURIComponent(it.id)).then(loadRemote, function () { say("ลบไม่สำเร็จ ลองใหม่อีกครั้ง"); }); return; }
    db.doc("items/" + it.id).delete().catch(function () { say("ลบไม่สำเร็จ ลองใหม่อีกครั้ง"); });
  }

  // controls
  $("openForm").addEventListener("click", function () {
    $("formPanel").hidden = false; $("f-date").value = todayISO(); $("f-title").focus();
    $("formPanel").scrollIntoView({ block: "nearest" });
  });
  $("cancelForm").addEventListener("click", function () { $("formPanel").hidden = true; $("formErr").textContent = ""; });
  $("tabs").addEventListener("click", function (e) {
    var b = e.target.closest(".tab"); if (!b) return;
    state.kind = b.dataset.kind;
    Array.prototype.forEach.call($("tabs").children, function (t) { t.setAttribute("aria-pressed", String(t === b)); });
    render();
  });
  $("statusTabs").addEventListener("click", function (e) {
    var b = e.target.closest(".tab"); if (!b) return;
    state.status = b.dataset.status;
    Array.prototype.forEach.call($("statusTabs").children, function (t) { t.setAttribute("aria-pressed", String(t === b)); });
    render();
  });
  $("q").addEventListener("input", function (e) { state.q = e.target.value; render(); });
  $("catFilter").addEventListener("change", function (e) { state.cat = e.target.value; render(); });

  $("postForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var kind = document.querySelector("input[name=kind]:checked").value;
    var rec = {
      kind: kind, title: $("f-title").value.trim(), cat: $("f-cat").value, place: $("f-place").value.trim(),
      date: $("f-date").value, desc: $("f-desc").value.trim(), contact: $("f-contact").value.trim(),
      photo: photoData, resolved: false, authorId: myId || "", createdAt: Date.now()
    };
    if (!rec.title || !rec.place || !rec.contact) { $("formErr").textContent = "กรอกชื่อสิ่งของ สถานที่ และวิธีติดต่อกลับให้ครบ"; return; }
    $("formErr").textContent = "";
    var btn = $("submitBtn"); btn.disabled = true;
    var finish = function () {
      btn.disabled = false; $("postForm").reset(); photoData = ""; $("photoPrev").textContent = ""; $("formPanel").hidden = true; say("");
    };
    if (local) { rec.id = "l" + Date.now(); items.unshift(rec); render(); finish(); return; }
    if (remote) {
      api("POST", "", rec).then(function () { finish(); return loadRemote(); }, function () { btn.disabled = false; $("formErr").textContent = "โพสต์ไม่สำเร็จ ตรวจการตั้งค่าฐานข้อมูลหรือลองรูปที่เล็กลง"; });
      return;
    }
    db.collection("items").add(rec).then(finish, function (err) {
      btn.disabled = false;
      $("formErr").textContent = (err && err.code === "invalid_argument")
        ? "บัญชีนี้ยังโพสต์ไม่ได้ ขอให้เจ้าของหน้าเว็บเปิดสิทธิ์ผู้ร่วมแก้ไข"
        : "โพสต์ไม่สำเร็จ ลองใหม่อีกครั้ง";
    });
  });

  function startDb() {
    var timer = setTimeout(function () { say("ยังเชื่อมต่อข้อมูลไม่ได้ รายการอาจไม่เป็นปัจจุบัน"); }, 10000);
    db.collection("items").orderBy("createdAt", "desc").limit(500).onSnapshot(function (snap) {
      if (!snap.metadata.fromCache) { clearTimeout(timer); say(""); }
      items = snap.docs.map(function (d) { var x = Object.assign({}, d.data()); x.id = d.id; return x; });
      render();
    }, function () { clearTimeout(timer); say("โหลดรายการไม่ได้ในขณะนี้"); });
  }

  fillCats();
  render();

  if (remote) {
    myId = getMyId();
    say("กำลังโหลดรายการ...");
    loadRemote();
    setInterval(function () { if (!document.hidden) loadRemote(); }, 10000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) loadRemote(); });
    return;
  }
  var C = window.claude;
  Promise.all([C ? C.use("db") : null, C ? C.use("user") : null]).then(function (r) {
    db = r[0];
    var user = r[1];
    if (!db) { local = true; say("โหมดทดลอง: ยังไม่ได้ตั้งค่าฐานข้อมูล รายการจะไม่ถูกแชร์ให้คนอื่น (ดู README.md)"); return; }
    var idP = user ? user.id() : Promise.resolve(null);
    return idP.then(function (id) { myId = id; startDb(); });
  }).catch(function () { local = true; say("โหมดทดลอง: รายการที่โพสต์จะไม่ถูกบันทึกถาวร"); });
})();
