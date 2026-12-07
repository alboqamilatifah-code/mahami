/* صفحة الطالب */
(function () {
  const { esc } = App;
  const $ = (id) => document.getElementById(id);
  const sid = new URLSearchParams(location.search).get("id") || "";
  let unsub = [];
  let tasks = [];
  let lastDone = null;

  const CHEERS = ["أحسنت! 🌟", "رائع! استمر 💪", "عمل ممتاز! 🎉", "أنت مبدع! ⭐", "بطل! 🏆"];

  function show(view) {
    ["badLink", "codeView", "tasksView"].forEach((v) => ($(v).hidden = v !== view));
  }

  // حجم الخط المفضل
  const FONT_KEY = "mahami.bigfont";
  function applyFont(on) {
    document.body.classList.toggle("big-font", on);
    $("btnFont").setAttribute("aria-pressed", on);
  }
  try { applyFont(localStorage.getItem(FONT_KEY) === "1"); } catch (e) {}
  $("btnFont").addEventListener("click", () => {
    const on = !document.body.classList.contains("big-font");
    applyFont(on);
    try { localStorage.setItem(FONT_KEY, on ? "1" : "0"); } catch (e) {}
  });

  // قراءة نص المهمة بصوت (إن كان المتصفح يدعم ذلك)
  const canSpeak = "speechSynthesis" in window;
  function speak(text) {
    if (!canSpeak) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ar-SA";
    u.rate = 0.9;
    speechSynthesis.speak(u);
  }

  function render() {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === "done").length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const bar = $("myProgress");
    bar.setAttribute("aria-valuenow", pct);
    bar.querySelector(".bar").style.width = pct + "%";
    $("progressText").textContent = total
      ? (done === total ? `🎉 أنجزت كل مهامك (${done} من ${total})` : `أنجزت ${done} من ${total} مهام`)
      : "";

    // غير المكتملة أولًا، ثم حسب تاريخ التسليم
    const list = tasks.slice().sort((a, b) =>
      (a.status === "done") - (b.status === "done") || (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || (a.createdAt || 0) - (b.createdAt || 0));

    if (!list.length) {
      $("myTasks").innerHTML = '<div class="card empty-student"><div class="logo" aria-hidden="true">😊</div><p>لا توجد مهام الآن.</p></div>';
      return;
    }
    $("myTasks").innerHTML = list.map((t, i) => {
      const isDone = t.status === "done";
      const steps = (t.description || "").split(/\n+/).map((s) => s.trim()).filter(Boolean);
      return `
      <article class="card stask ${isDone ? "is-done" : ""}" data-tid="${t.id}" aria-labelledby="t-${t.id}">
        <div class="stask-head">
          <span class="stask-icon" aria-hidden="true">${isDone ? "✅" : "📝"}</span>
          <h3 id="t-${t.id}">${esc(t.title)}</h3>
          ${isDone ? '<span class="badge badge-ok">مكتملة</span>' : ""}
        </div>
        ${t.imageData ? `<img class="stask-img" src="${t.imageData}" alt="صورة توضيحية للمهمة: ${esc(t.title)}">` : ""}
        ${steps.length > 1 ? `<ol class="steps">${steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : steps.length ? `<p class="stask-desc">${esc(steps[0])}</p>` : ""}
        ${t.dueDate ? `<p class="due"><span aria-hidden="true">📅</span> التسليم: ${esc(App.formatDate(t.dueDate))}</p>` : ""}
        ${/^https:\/\/[^\s"'<>]+$/.test(t.lessonUrl || "") ? `<a class="btn btn-lesson btn-xl" href="${esc(t.lessonUrl)}" target="_blank" rel="noopener"><span aria-hidden="true">📖</span> افتح الدرس</a>` : ""}
        <div class="stask-actions">
          ${isDone
            ? `<p class="done-note"><span aria-hidden="true">🌟</span> أنجزتها ${App.formatDateTime(t.completedAt)}</p>
               <button class="btn btn-ghost" data-act="undo" type="button">↩️ تراجع</button>`
            : `<button class="btn btn-done btn-xl" data-act="done" type="button"><span aria-hidden="true">✔️</span> أنجزت المهمة</button>`}
          ${canSpeak ? `<button class="btn btn-ghost" data-act="speak" type="button" aria-label="استمع إلى المهمة: ${esc(t.title)}">🔊 استمع</button>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  $("myTasks").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const tid = btn.closest("[data-tid]").dataset.tid;
    const t = tasks.find((x) => x.id === tid);
    if (!t) return;
    if (btn.dataset.act === "speak") return speak(t.title + ". " + (t.description || ""));
    btn.disabled = true;
    try {
      if (btn.dataset.act === "done") {
        lastDone = tid;
        await App.db.setMyTaskStatus(sid, tid, "done");
        cheer();
      } else if (btn.dataset.act === "undo") {
        await App.db.setMyTaskStatus(sid, tid, "in_progress");
      }
    } catch (err) {
      console.error(err);
      App.toast("لم يتم الحفظ، حاول مرة أخرى", "error");
      btn.disabled = false;
    }
  });

  function cheer() {
    const box = $("cheer");
    const allDone = tasks.length && tasks.every((t) => t.status === "done");
    box.textContent = allDone ? "🎉 رائع جدًا! أنجزت جميع مهامك!" : CHEERS[Math.floor(Math.random() * CHEERS.length)];
    box.hidden = false;
    clearTimeout(cheer._t);
    cheer._t = setTimeout(() => (box.hidden = true), 5000);
    // إبقاء التركيز في مكان منطقي بعد إعادة الرسم
    requestAnimationFrame(() => {
      const card = document.querySelector(`[data-tid="${lastDone}"] button`);
      if (card) card.focus();
    });
  }

  function stopWatching() { unsub.forEach((u) => u && u()); unsub = []; }

  function enter() {
    stopWatching();
    show("tasksView");
    const denied = () => { stopWatching(); show("codeView"); $("codeError").textContent = "انتهت صلاحية الدخول. اكتب الرمز مرة أخرى."; };
    unsub.push(App.db.watchStudentProfile(sid, (p) => {
      $("hello").textContent = "أهلًا " + p.name + " 👋";
      document.title = "مهام " + p.name;
    }, denied));
    unsub.push(App.db.watchStudentTasks(sid, (list) => {
      const wasDone = new Set(tasks.filter((t) => t.status === "done").map((t) => t.id));
      tasks = list;
      render();
      if (lastDone && !wasDone.has(lastDone)) {
        const c = document.querySelector(`[data-tid="${lastDone}"] button`);
        if (c) c.focus();
      }
    }, denied));
  }

  $("codeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = App.normalizeCode($("codeInput").value);
    const err = $("codeError");
    if (code.length !== 10) { err.textContent = "الرمز يتكون من 10 أرقام."; $("codeInput").focus(); return; }
    err.textContent = "";
    $("btnCode").disabled = true;
    try {
      await App.db.studentLogin(sid, code);
      $("codeInput").value = "";
      enter();
    } catch (ex) {
      err.textContent = ex.message === "inactive" ? "الحساب موقوف. تواصل مع معلمك." : "الرمز غير صحيح. تأكد منه وحاول مرة أخرى.";
      $("codeInput").focus();
    } finally {
      $("btnCode").disabled = false;
    }
  });

  $("btnLogoutStudent").addEventListener("click", async () => {
    stopWatching();
    await App.db.studentLogout(sid);
    tasks = [];
    show("codeView");
    $("codeError").textContent = "";
    $("codeInput").focus();
  });

  (async function start() {
    if (!/^[A-Za-z0-9]{20}$/.test(sid)) return show("badLink");
    try { await App.db.init(); }
    catch (e) { show("badLink"); $("badLink").querySelector("p").textContent = e.message; return; }
    App.showModeBanner();
    if (await App.db.studentResume(sid)) enter();
    else { show("codeView"); $("codeInput").focus(); }
  })();
})();
