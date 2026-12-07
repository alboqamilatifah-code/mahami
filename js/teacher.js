/* لوحة تحكم المعلم */
(function () {
  const { esc, STATUS } = App;
  const $ = (id) => document.getElementById(id);

  let students = [];
  let tasks = [];
  let unsub = [];
  let editingTaskId = null;
  let pendingImage = undefined; // undefined = بدون تغيير، null = حذف، نص = صورة جديدة

  /* ---------- التبويبات (تعمل بلوحة المفاتيح) ---------- */
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute("aria-controls")).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => selectTab(t));
    t.addEventListener("keydown", (e) => {
      // RTL: السهم الأيسر = التالي
      if (e.key === "ArrowLeft") selectTab(tabs[(i + 1) % tabs.length], true);
      if (e.key === "ArrowRight") selectTab(tabs[(i - 1 + tabs.length) % tabs.length], true);
      if (e.key === "Home") selectTab(tabs[0], true);
      if (e.key === "End") selectTab(tabs[tabs.length - 1], true);
    });
  });

  /* ---------- الحسابات ---------- */
  function statsFor(sid) {
    const mine = tasks.filter((t) => t.studentId === sid);
    const done = mine.filter((t) => t.status === "done").length;
    const last = mine.reduce((m, t) => Math.max(m, t.completedAt || 0), 0);
    return { total: mine.length, done, remaining: mine.length - done, pct: mine.length ? Math.round((done / mine.length) * 100) : 0, last, list: mine };
  }
  const nameOf = (sid) => (students.find((s) => s.id === sid) || {}).name || "—";
  const sortedStudents = () => students.slice().sort((a, b) => a.name.localeCompare(b.name, "ar"));
  const progressBar = (pct, label) =>
    `<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="${esc(label)}"><div class="bar" style="width:${pct}%"></div></div>`;

  /* ---------- المتابعة ---------- */
  function renderProgress() {
    const grid = $("progressGrid");
    const active = sortedStudents();
    $("progressEmpty").hidden = active.length > 0;
    $("btnSeed").hidden = !(App.db.mode === "local" && active.length === 0);

    const totalTasks = tasks.length;
    const doneTasks = tasks.filter((t) => t.status === "done").length;
    const pct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;
    $("summary").innerHTML = `
      <div class="stat"><span class="num">${students.length}</span><span>طالب</span></div>
      <div class="stat"><span class="num">${totalTasks}</span><span>مهمة</span></div>
      <div class="stat"><span class="num">${doneTasks}</span><span>مكتملة</span></div>
      <div class="stat"><span class="num">${pct}%</span><span>الإنجاز العام</span></div>`;

    grid.innerHTML = active.map((s) => {
      const st = statsFor(s.id);
      return `
      <article class="card progress-card${s.active ? "" : " inactive"}" data-sid="${s.id}">
        <h3>${esc(s.name)} ${s.active ? "" : '<span class="badge badge-muted">موقوف</span>'}</h3>
        <div class="pct-big">${st.pct}%</div>
        ${progressBar(st.pct, "نسبة إنجاز " + s.name)}
        <dl class="kv">
          <div><dt>المهام</dt><dd data-k="total">${st.total}</dd></div>
          <div><dt>المكتملة</dt><dd data-k="done">${st.done}</dd></div>
          <div><dt>المتبقية</dt><dd data-k="remaining">${st.remaining}</dd></div>
        </dl>
        <p class="muted small">آخر إنجاز: ${st.last ? App.formatDateTime(st.last) : "لا يوجد بعد"}</p>
      </article>`;
    }).join("");
  }

  /* ---------- الطلاب ---------- */
  function renderStudents() {
    const grid = $("studentsGrid");
    if (!students.length) { grid.innerHTML = '<p class="empty">لم تتم إضافة طلاب بعد.</p>'; return; }
    grid.innerHTML = sortedStudents().map((s) => {
      const st = statsFor(s.id);
      return `
      <article class="card student-card${s.active ? "" : " inactive"}" data-sid="${s.id}">
        <div class="row-between">
          <h3>${esc(s.name)}</h3>
          <span class="badge ${s.active ? "badge-ok" : "badge-muted"}">${s.active ? "نشط" : "موقوف"}</span>
        </div>
        <p class="muted small">${st.total} مهام · ${st.pct}% منجز</p>
        <div class="code-box">
          <span class="muted small">رمز الدخول:</span>
          <code class="code" data-code="${esc(s.code)}" dir="ltr">••••• •••••</code>
          <button class="btn btn-ghost small" data-act="toggle-code" type="button" aria-label="إظهار رمز ${esc(s.name)}">إظهار</button>
        </div>
        <div class="btn-row">
          <button class="btn btn-secondary small" data-act="copy-link" type="button">🔗 نسخ الرابط</button>
          <button class="btn btn-secondary small" data-act="copy-code" type="button">🔑 نسخ الرمز</button>
          <a class="btn btn-ghost small" href="${esc(App.studentLink(s.id))}" target="_blank" rel="noopener">👁️ فتح صفحة الطالب</a>
        </div>
        <details>
          <summary>إعدادات الطالب</summary>
          <div class="btn-row">
            <button class="btn btn-ghost small" data-act="rename" type="button">✏️ تعديل الاسم</button>
            <button class="btn btn-ghost small" data-act="regen" type="button">♻️ رمز جديد</button>
            <button class="btn btn-ghost small" data-act="toggle-active" type="button">${s.active ? "⏸️ إيقاف الحساب" : "▶️ تفعيل الحساب"}</button>
            <button class="btn btn-danger small" data-act="delete" type="button">🗑️ حذف</button>
          </div>
        </details>
      </article>`;
    }).join("");
  }

  $("studentsGrid").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const card = btn.closest("[data-sid]");
    const sid = card.dataset.sid;
    const s = students.find((x) => x.id === sid);
    if (!s) return;
    try {
      switch (btn.dataset.act) {
        case "toggle-code": {
          const c = card.querySelector(".code");
          const shown = btn.textContent === "إخفاء";
          c.textContent = shown ? "••••• •••••" : App.formatCode(c.dataset.code);
          btn.textContent = shown ? "إظهار" : "إخفاء";
          break;
        }
        case "copy-link": App.copy(App.studentLink(sid), "تم نسخ رابط " + s.name); break;
        case "copy-code": App.copy(s.code, "تم نسخ رمز " + s.name); break;
        case "rename": {
          const n = prompt("الاسم الجديد:", s.name);
          if (n && n.trim()) { await App.db.updateStudent(sid, { name: n.trim().slice(0, 60) }); App.toast("تم تعديل الاسم", "ok"); }
          break;
        }
        case "regen":
          if (confirm("سيتم إنشاء رمز جديد وإلغاء الرمز القديم، وسيحتاج الطالب لإدخال الرمز الجديد. متابعة؟")) {
            await App.db.regenerateCode(sid);
            App.toast("تم إنشاء رمز جديد", "ok");
          }
          break;
        case "toggle-active":
          await App.db.updateStudent(sid, { active: !s.active });
          App.toast(s.active ? "تم إيقاف حساب الطالب" : "تم تفعيل حساب الطالب", "ok");
          break;
        case "delete":
          if (confirm(`حذف ${s.name} وجميع مهامه نهائيًا؟`)) { await App.db.deleteStudent(sid); App.toast("تم الحذف", "ok"); }
          break;
      }
    } catch (err) { console.error(err); App.toast("حدث خطأ: " + err.message, "error"); }
  });

  $("studentForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $("studentName").value.trim();
    if (!name) return;
    try {
      await App.db.addStudent(name.slice(0, 60));
      $("studentName").value = "";
      App.toast("تمت إضافة " + name + " وإنشاء رابطه الخاص", "ok");
    } catch (err) { console.error(err); App.toast("تعذرت الإضافة: " + err.message, "error"); }
  });

  /* ---------- مكتبة الدروس ---------- */
  const LESSONS = window.LESSONS || [];
  (function fillLessons() {
    const cats = [...new Set(LESSONS.map((l) => l.cat))];
    $("lessonPick").innerHTML = '<option value="">— بدون درس جاهز —</option>' + cats.map((c) =>
      `<optgroup label="${esc(c)}">${LESSONS.map((l, i) => l.cat === c ? `<option value="${i}">${l.needsShare ? "🔒 " : ""}${esc(l.title)}</option>` : "").join("")}</optgroup>`).join("");
  })();
  $("lessonPick").addEventListener("change", (e) => {
    const l = LESSONS[e.target.value];
    if (!l) return;
    $("taskTitle").value = l.title;
    $("taskDesc").value = l.desc;
    $("taskLink").value = l.url;
    if (l.needsShare) App.toast("🔒 هذا الدرس غير مشارك بعد: شاركه للعامة من Claude ليفتحه الطالب", "error");
  });
  const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u || "") ? u : "");

  /* ---------- المهام ---------- */
  function fillStudentSelects() {
    const opts = sortedStudents().map((s) => `<option value="${s.id}">${esc(s.name)}${s.active ? "" : " (موقوف)"}</option>`).join("");
    const keep = (id, html) => { const el = $(id); const v = el.value; el.innerHTML = html; if ([...el.options].some((o) => o.value === v)) el.value = v; };
    keep("taskStudent", (students.length > 1 && !editingTaskId ? '<option value="__all">👥 جميع الطلاب النشطين</option>' : "") + opts);
    keep("filterStudent", '<option value="">كل الطلاب</option>' + opts);
    keep("reportStudent", '<option value="">📋 تقرير إجمالي لجميع الطلاب</option>' + opts);
  }

  function renderTasks() {
    const fs = $("filterStudent").value, fst = $("filterStatus").value;
    const list = tasks
      .filter((t) => (!fs || t.studentId === fs) && (!fst || t.status === fst))
      .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    if (!list.length) { $("tasksList").innerHTML = '<p class="empty">لا توجد مهام مطابقة.</p>'; return; }
    $("tasksList").innerHTML = list.map((t) => `
      <article class="card task-row status-${t.status}" data-tid="${t.id}">
        ${t.imageData ? `<img class="thumb" src="${t.imageData}" alt="">` : ""}
        <div class="task-main">
          <h3>${esc(t.title)}</h3>
          <p class="muted small">👤 ${esc(nameOf(t.studentId))}${t.dueDate ? " · 📅 " + esc(App.formatDate(t.dueDate)) : ""}${t.completedAt ? " · ✅ أُنجزت " + App.formatDateTime(t.completedAt) : ""}</p>
          ${t.description ? `<p class="desc">${esc(t.description)}</p>` : ""}
          ${safeUrl(t.lessonUrl) ? `<p class="small"><a href="${esc(t.lessonUrl)}" target="_blank" rel="noopener">📖 فتح الدرس</a></p>` : ""}
        </div>
        <div class="task-side">
          <label class="sr-only" for="st-${t.id}">حالة المهمة</label>
          <select id="st-${t.id}" data-act="status">
            ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${t.status === k ? "selected" : ""}>${v.icon} ${v.label}</option>`).join("")}
          </select>
          <div class="btn-row">
            <button class="btn btn-ghost small" data-act="edit" type="button">✏️ تعديل</button>
            <button class="btn btn-danger small" data-act="delete" type="button">🗑️ حذف</button>
          </div>
        </div>
      </article>`).join("");
  }

  $("filterStudent").addEventListener("change", renderTasks);
  $("filterStatus").addEventListener("change", renderTasks);

  $("tasksList").addEventListener("change", async (e) => {
    if (e.target.dataset.act !== "status") return;
    const tid = e.target.closest("[data-tid]").dataset.tid;
    try { await App.db.updateTask(tid, { status: e.target.value }); App.toast("تم تحديث الحالة", "ok"); }
    catch (err) { App.toast("تعذر التحديث: " + err.message, "error"); }
  });

  $("tasksList").addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.tagName === "SELECT") return;
    const tid = btn.closest("[data-tid]").dataset.tid;
    const t = tasks.find((x) => x.id === tid);
    if (!t) return;
    if (btn.dataset.act === "delete") {
      if (confirm(`حذف المهمة «${t.title}»؟`)) {
        try { await App.db.deleteTask(tid); App.toast("تم حذف المهمة", "ok"); if (editingTaskId === tid) resetTaskForm(); }
        catch (err) { App.toast("تعذر الحذف: " + err.message, "error"); }
      }
    }
    if (btn.dataset.act === "edit") startEdit(t);
  });

  function setPreview(src) {
    const box = $("imagePreview");
    box.hidden = !src;
    if (src) box.querySelector("img").src = src;
  }

  $("taskImage").addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try { pendingImage = await App.compressImage(f); setPreview(pendingImage); }
    catch (err) { App.toast(err.message, "error"); e.target.value = ""; }
  });
  $("btnRemoveImage").addEventListener("click", () => { pendingImage = null; $("taskImage").value = ""; setPreview(null); });

  function startEdit(t) {
    editingTaskId = t.id;
    fillStudentSelects();
    $("taskStudent").value = t.studentId;
    $("taskTitle").value = t.title;
    $("taskDesc").value = t.description || "";
    $("taskDue").value = t.dueDate || "";
    $("taskLink").value = t.lessonUrl || "";
    $("lessonPick").value = "";
    $("taskStatus").value = t.status;
    pendingImage = undefined;
    $("taskImage").value = "";
    setPreview(t.imageData);
    $("taskFormTitle").textContent = "تعديل مهمة";
    $("btnSaveTask").textContent = "💾 حفظ التعديل";
    $("btnCancelEdit").hidden = false;
    $("taskForm").scrollIntoView({ behavior: "smooth", block: "start" });
    $("taskTitle").focus();
  }

  function resetTaskForm() {
    editingTaskId = null;
    pendingImage = undefined;
    $("taskForm").reset();
    setPreview(null);
    $("taskFormTitle").textContent = "إضافة مهمة";
    $("btnSaveTask").textContent = "💾 حفظ المهمة";
    $("btnCancelEdit").hidden = true;
    fillStudentSelects();
  }
  $("btnCancelEdit").addEventListener("click", resetTaskForm);

  $("taskForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const target = $("taskStudent").value;
    const data = {
      title: $("taskTitle").value.trim().slice(0, 120),
      description: $("taskDesc").value.trim().slice(0, 2000),
      dueDate: $("taskDue").value || "",
      lessonUrl: $("taskLink").value.trim() || null,
      status: $("taskStatus").value
    };
    if (data.lessonUrl && !safeUrl(data.lessonUrl)) return App.toast("رابط الدرس يجب أن يبدأ بـ https://", "error");
    if (!target) return App.toast("أضف طالبًا أولًا من قسم «الطلاب»", "error");
    if (!data.title) return App.toast("اكتب عنوان المهمة", "error");
    const btn = $("btnSaveTask");
    btn.disabled = true;
    try {
      if (editingTaskId) {
        const f = { ...data, studentId: target };
        if (pendingImage !== undefined) f.imageData = pendingImage;
        const old = tasks.find((t) => t.id === editingTaskId);
        if (old && old.status === f.status) delete f.status; // لا تغيّر وقت الإنجاز دون داعٍ
        await App.db.updateTask(editingTaskId, f);
        App.toast("تم حفظ التعديل", "ok");
      } else {
        const ids = target === "__all" ? students.filter((s) => s.active).map((s) => s.id) : [target];
        for (const sid of ids) await App.db.addTask({ ...data, studentId: sid, imageData: pendingImage || null });
        App.toast(ids.length > 1 ? `تمت إضافة المهمة لـ ${ids.length} طلاب` : "تمت إضافة المهمة لـ " + nameOf(ids[0]), "ok");
      }
      resetTaskForm();
    } catch (err) { console.error(err); App.toast("تعذر الحفظ: " + err.message, "error"); }
    finally { btn.disabled = false; }
  });

  /* ---------- التقارير ---------- */
  function taskTable(list, withStudent) {
    if (!list.length) return '<p class="muted">لا توجد مهام.</p>';
    return `<table class="table">
      <thead><tr>${withStudent ? "<th>الطالب</th>" : ""}<th>المهمة</th><th>التسليم</th><th>الحالة</th><th>وقت الإنجاز</th></tr></thead>
      <tbody>${list.map((t) => `<tr class="status-${t.status}">
        ${withStudent ? `<td>${esc(nameOf(t.studentId))}</td>` : ""}
        <td>${esc(t.title)}</td>
        <td>${t.dueDate ? esc(App.formatDate(t.dueDate)) : "—"}</td>
        <td>${STATUS[t.status].icon} ${STATUS[t.status].label}</td>
        <td>${t.completedAt ? App.formatDateTime(t.completedAt) : "—"}</td></tr>`).join("")}</tbody></table>`;
  }

  function renderReport() {
    const sid = $("reportStudent").value;
    const now = App.formatDateTime(Date.now());
    if (sid) {
      const s = students.find((x) => x.id === sid);
      if (!s) return;
      const st = statsFor(sid);
      const done = st.list.filter((t) => t.status === "done");
      const notDone = st.list.filter((t) => t.status !== "done");
      $("report").innerHTML = `
        <div class="report-head"><h2>تقرير إنجاز الطالب: ${esc(s.name)}</h2><p class="muted small">تاريخ التقرير: ${now}</p></div>
        <div class="summary">
          <div class="stat"><span class="num">${st.total}</span><span>إجمالي المهام</span></div>
          <div class="stat"><span class="num">${st.done}</span><span>مكتملة</span></div>
          <div class="stat"><span class="num">${st.remaining}</span><span>متبقية</span></div>
          <div class="stat"><span class="num">${st.pct}%</span><span>نسبة الإنجاز</span></div>
        </div>
        <h3>✅ المهام المكتملة (${done.length})</h3>${taskTable(done)}
        <h3>⏳ المهام غير المكتملة (${notDone.length})</h3>${taskTable(notDone)}`;
    } else {
      const rows = sortedStudents().map((s) => ({ s, st: statsFor(s.id) }));
      const total = tasks.length, done = tasks.filter((t) => t.status === "done").length;
      $("report").innerHTML = `
        <div class="report-head"><h2>التقرير الإجمالي لجميع الطلاب</h2><p class="muted small">تاريخ التقرير: ${now}</p></div>
        <div class="summary">
          <div class="stat"><span class="num">${students.length}</span><span>طالب</span></div>
          <div class="stat"><span class="num">${total}</span><span>مهمة</span></div>
          <div class="stat"><span class="num">${done}</span><span>مكتملة</span></div>
          <div class="stat"><span class="num">${total ? Math.round((done / total) * 100) : 0}%</span><span>الإنجاز العام</span></div>
        </div>
        ${rows.length ? `<table class="table">
          <thead><tr><th>الطالب</th><th>المهام</th><th>المكتملة</th><th>المتبقية</th><th>النسبة</th><th>آخر إنجاز</th></tr></thead>
          <tbody>${rows.map(({ s, st }) => `<tr><td>${esc(s.name)}${s.active ? "" : " (موقوف)"}</td><td>${st.total}</td><td>${st.done}</td><td>${st.remaining}</td><td>${st.pct}%</td><td>${App.formatDateTime(st.last)}</td></tr>`).join("")}</tbody>
        </table>` : '<p class="muted">لا يوجد طلاب.</p>'}
        <h3>تفاصيل المهام</h3>${taskTable(tasks.slice().sort((a, b) => nameOf(a.studentId).localeCompare(nameOf(b.studentId), "ar")), true)}`;
    }
  }
  $("reportStudent").addEventListener("change", renderReport);
  $("btnPrint").addEventListener("click", () => window.print());

  $("btnSeed").addEventListener("click", async () => {
    await App.db.seedDemo();
    App.toast("تمت إضافة بيانات تجريبية", "ok");
  });

  /* ---------- التشغيل ---------- */
  function renderAll() {
    fillStudentSelects();
    renderProgress();
    renderStudents();
    renderTasks();
    renderReport();
  }

  const onErr = (err) => { console.error(err); App.toast("تعذر قراءة البيانات: " + (err.code || err.message), "error"); };

  (async function start() {
    try { await App.db.init(); }
    catch (e) { document.body.innerHTML = `<main class="landing"><div class="card landing-card"><h1>تعذر التشغيل</h1><p>${esc(e.message)}</p></div></main>`; return; }
    App.showModeBanner();
    App.initTeacherAuth({
      onSignedIn() {
        unsub.push(App.db.watchStudents((list) => { students = list; renderAll(); }, onErr));
        unsub.push(App.db.watchTasks((list) => { tasks = list; renderAll(); }, onErr));
      },
      onSignedOut() { unsub.forEach((u) => u && u()); unsub = []; students = []; tasks = []; }
    });
  })();
})();
