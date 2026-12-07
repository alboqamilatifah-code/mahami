/*
 * طبقة البيانات: واجهة واحدة لها تنفيذان
 *   - LocalBackend   : تجريبي، يحفظ في localStorage (هذا المتصفح فقط)
 *   - FirebaseBackend: Firestore + Authentication مع تحديث لحظي
 *
 * بنية البيانات (نفسها في الوضعين):
 *   students/{studentId}  { name, active, createdAt }
 *   secrets/{studentId}   { code }                         ← للمعلم فقط
 *   tasks/{taskId}        { studentId, title, description, imageData,
 *                           dueDate, status, createdAt, updatedAt, completedAt }
 *   sessions/{uid}        { studentId, code, createdAt }   ← Firebase فقط
 */
(function () {
  const App = (window.App = window.App || {});
  const cfg = window.APP_CONFIG || {};

  /* ======================= الوضع المحلي ======================= */
  function LocalBackend() {
    const KEY = "mahami.data.v1";
    const TEACHER_KEY = "mahami.teacher.v1";
    const listeners = new Set();

    const load = () => {
      try {
        const d = JSON.parse(localStorage.getItem(KEY));
        if (d && d.students && d.tasks && d.secrets) return d;
      } catch (e) {}
      return { students: {}, secrets: {}, tasks: {} };
    };
    const save = (d) => {
      localStorage.setItem(KEY, JSON.stringify(d));
      emit();
    };
    const emit = () => listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });

    // تحديث لحظي بين نوافذ المتصفح نفسه
    window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === TEACHER_KEY) emit(); });

    const subscribe = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };
    const list = (obj) => Object.entries(obj).map(([id, v]) => ({ id, ...v }));

    const api = {
      mode: "local",
      async init() {},

      /* --- المعلم --- */
      onTeacherAuth(cb) {
        return subscribe(() => {
          const on = localStorage.getItem(TEACHER_KEY) === "1";
          cb(on ? { email: "معلم تجريبي", displayName: "المعلم (تجريبي)" } : null, on);
        });
      },
      async teacherSignIn() { localStorage.setItem(TEACHER_KEY, "1"); emit(); },
      async teacherSignOut() { localStorage.removeItem(TEACHER_KEY); emit(); },

      watchStudents(cb) {
        return subscribe(() => {
          const d = load();
          cb(list(d.students).map((s) => ({ ...s, code: (d.secrets[s.id] || {}).code || "" })));
        });
      },
      watchTasks(cb) { return subscribe(() => cb(list(load().tasks))); },

      async addStudent(name) {
        const d = load();
        const id = App.randomId();
        const code = App.randomCode();
        d.students[id] = { name, active: true, createdAt: Date.now() };
        d.secrets[id] = { code };
        save(d);
        return { id, code };
      },
      async updateStudent(id, fields) {
        const d = load();
        if (!d.students[id]) throw new Error("الطالب غير موجود");
        Object.assign(d.students[id], fields);
        save(d);
      },
      async regenerateCode(id) {
        const d = load();
        const code = App.randomCode();
        d.secrets[id] = { code };
        save(d);
        return code;
      },
      async deleteStudent(id) {
        const d = load();
        delete d.students[id];
        delete d.secrets[id];
        for (const [tid, t] of Object.entries(d.tasks)) if (t.studentId === id) delete d.tasks[tid];
        save(d);
      },

      async addTask(t) {
        const d = load();
        const id = App.randomId();
        const now = Date.now();
        d.tasks[id] = { ...t, status: t.status || "new", createdAt: now, updatedAt: now, completedAt: t.status === "done" ? now : null };
        save(d);
        return id;
      },
      async updateTask(id, fields) {
        const d = load();
        const t = d.tasks[id];
        if (!t) throw new Error("المهمة غير موجودة");
        const now = Date.now();
        if (fields.status && fields.status !== t.status) fields.completedAt = fields.status === "done" ? now : null;
        Object.assign(t, fields, { updatedAt: now });
        save(d);
      },
      async deleteTask(id) {
        const d = load();
        delete d.tasks[id];
        save(d);
      },

      /* --- الطالب --- */
      async studentResume(sid) {
        const d = load();
        const saved = localStorage.getItem("mahami.session." + sid);
        return !!(saved && d.secrets[sid] && d.secrets[sid].code === saved && d.students[sid] && d.students[sid].active);
      },
      async studentLogin(sid, code) {
        const d = load();
        if (!d.students[sid] || !d.secrets[sid] || d.secrets[sid].code !== code) throw new Error("bad-code");
        if (!d.students[sid].active) throw new Error("inactive");
        localStorage.setItem("mahami.session." + sid, code);
      },
      async studentLogout(sid) { localStorage.removeItem("mahami.session." + sid); },

      watchStudentProfile(sid, cb, onError) {
        return subscribe(() => {
          const d = load();
          const saved = localStorage.getItem("mahami.session." + sid);
          const s = d.students[sid];
          if (!s || !s.active || !d.secrets[sid] || d.secrets[sid].code !== saved) return onError && onError(new Error("denied"));
          cb({ id: sid, name: s.name });
        });
      },
      watchStudentTasks(sid, cb) {
        return subscribe(() => cb(list(load().tasks).filter((t) => t.studentId === sid)));
      },
      async setMyTaskStatus(sid, taskId, status) {
        const d = load();
        const t = d.tasks[taskId];
        if (!t || t.studentId !== sid) throw new Error("denied");
        const now = Date.now();
        t.status = status;
        t.completedAt = status === "done" ? now : null;
        t.updatedAt = now;
        save(d);
      },

      // بيانات تجريبية للاستعراض
      async seedDemo() {
        const a = await api.addStudent("سارة أحمد");
        const b = await api.addStudent("محمد علي");
        const today = new Date();
        const ymd = (n) => { const x = new Date(today); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
        await api.addTask({ studentId: a.id, title: "قراءة قصة قصيرة", description: "اقرأ قصة «الأرنب والسلحفاة».\nارسم الشخصية التي أعجبتك.", imageData: null, dueDate: ymd(2) });
        await api.addTask({ studentId: a.id, title: "تمرين الجمع", description: "حل التمارين من 1 إلى 5 في الكتاب صفحة 12.", imageData: null, dueDate: ymd(3) });
        await api.addTask({ studentId: b.id, title: "ترتيب الحقيبة", description: "رتّب حقيبتك المدرسية.\nضع الكتب حسب جدول الغد.", imageData: null, dueDate: ymd(1) });
      }
    };
    return api;
  }

  /* ======================= وضع Firebase ======================= */
  function FirebaseBackend() {
    const V = "10.14.1";
    let auth, fs, FieldValue;
    const ts = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v || null);
    const norm = (doc) => {
      const d = doc.data({ serverTimestamps: "estimate" }) || {};
      return { id: doc.id, ...d, createdAt: ts(d.createdAt), updatedAt: ts(d.updatedAt), completedAt: ts(d.completedAt) };
    };
    const loadScript = (src) => new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = src; s.onload = res; s.onerror = () => rej(new Error("تعذر تحميل Firebase — تحقق من الاتصال بالإنترنت"));
      document.head.appendChild(s);
    });
    const isTeacherEmail = (u) => !!(u && u.email && u.email.toLowerCase() === String(cfg.teacherEmail || "").toLowerCase());

    const api = {
      mode: "firebase",
      async init() {
        const base = cfg.sdkBase || `https://www.gstatic.com/firebasejs/${V}/`;
        await loadScript(base + "firebase-app-compat.js");
        await Promise.all([loadScript(base + "firebase-auth-compat.js"), loadScript(base + "firebase-firestore-compat.js")]);
        if (!firebase.apps.length) firebase.initializeApp(cfg.firebase);
        auth = firebase.auth();
        fs = firebase.firestore();
        // اتصال بالاستطلاع الطويل: أكثر ثباتًا في Safari (الماك والآيفون) وخلف الشبكات المقيِّدة
        fs.settings({ experimentalForceLongPolling: true, experimentalAutoDetectLongPolling: false, merge: true });
        // للاختبار على المحاكي المحلي فقط (Firebase Emulator Suite)
        if (cfg.useEmulators && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
          auth.useEmulator("http://127.0.0.1:9099", { disableWarnings: true });
          fs.useEmulator("127.0.0.1", 8080);
        }
        FieldValue = firebase.firestore.FieldValue;
      },

      /* --- المعلم --- */
      onTeacherAuth(cb) {
        return auth.onAuthStateChanged((u) => {
          if (u && !u.isAnonymous) {
            if (isTeacherEmail(u)) return cb(u, true);
            App.toast("هذا الحساب غير معتمد كحساب معلم", "error");
            auth.signOut();
            return cb(null, false);
          }
          cb(null, false);
        });
      },
      async teacherSignIn() {
        const p = new firebase.auth.GoogleAuthProvider();
        p.setCustomParameters({ prompt: "select_account" });
        try {
          await auth.signInWithPopup(p);
        } catch (e) {
          if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") return auth.signInWithRedirect(p);
          throw e;
        }
      },
      async teacherSignOut() { await auth.signOut(); },

      watchStudents(cb, onError) {
        let students = [], secrets = {};
        const push = () => cb(students.map((s) => ({ ...s, code: (secrets[s.id] || {}).code || "" })));
        const u1 = fs.collection("students").onSnapshot((q) => { students = q.docs.map(norm); push(); }, onError);
        const u2 = fs.collection("secrets").onSnapshot((q) => { secrets = {}; q.docs.forEach((d) => (secrets[d.id] = d.data())); push(); }, onError);
        return () => { u1(); u2(); };
      },
      watchTasks(cb, onError) {
        return fs.collection("tasks").onSnapshot((q) => cb(q.docs.map(norm)), onError);
      },

      async addStudent(name) {
        const id = App.randomId();
        const code = App.randomCode();
        const b = fs.batch();
        b.set(fs.doc("students/" + id), { name, active: true, createdAt: FieldValue.serverTimestamp() });
        b.set(fs.doc("secrets/" + id), { code });
        await b.commit();
        return { id, code };
      },
      async updateStudent(id, fields) { await fs.doc("students/" + id).update(fields); },
      async regenerateCode(id) {
        const code = App.randomCode();
        await fs.doc("secrets/" + id).set({ code });
        return code;
      },
      async deleteStudent(id) {
        const q = await fs.collection("tasks").where("studentId", "==", id).get();
        const b = fs.batch();
        q.docs.forEach((d) => b.delete(d.ref));
        b.delete(fs.doc("secrets/" + id));
        b.delete(fs.doc("students/" + id));
        await b.commit();
      },

      async addTask(t) {
        const id = App.randomId();
        const st = t.status || "new";
        await fs.doc("tasks/" + id).set({
          studentId: t.studentId, title: t.title, description: t.description || "",
          imageData: t.imageData || null, dueDate: t.dueDate || "", lessonUrl: t.lessonUrl || null, status: st,
          createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp(),
          completedAt: st === "done" ? FieldValue.serverTimestamp() : null
        });
        return id;
      },
      async updateTask(id, fields) {
        const f = { ...fields, updatedAt: FieldValue.serverTimestamp() };
        if (fields.status) f.completedAt = fields.status === "done" ? FieldValue.serverTimestamp() : null;
        await fs.doc("tasks/" + id).update(f);
      },
      async deleteTask(id) { await fs.doc("tasks/" + id).delete(); },

      /* --- الطالب: دخول مجهول + جلسة تتحقق منها قواعد الأمان --- */
      async _ensureAnon() {
        if (!auth.currentUser) await new Promise((r) => { const u = auth.onAuthStateChanged(() => { u(); r(); }); });
        if (!auth.currentUser) await auth.signInAnonymously();
        return auth.currentUser.uid;
      },
      async studentResume(sid) {
        const uid = await api._ensureAnon();
        try {
          const s = await fs.doc("sessions/" + uid).get();
          if (!s.exists || s.data().studentId !== sid) return false;
          await fs.doc("students/" + sid).get(); // يفشل إذا تغيّر الرمز أو أوقف الحساب
          return true;
        } catch (e) { return false; }
      },
      async studentLogin(sid, code) {
        const uid = await api._ensureAnon();
        const ref = fs.doc("sessions/" + uid);
        try { await ref.delete(); } catch (e) {}
        try {
          await ref.set({ studentId: sid, code, createdAt: FieldValue.serverTimestamp() });
        } catch (e) {
          throw new Error("bad-code");
        }
      },
      async studentLogout() {
        if (auth.currentUser) { try { await fs.doc("sessions/" + auth.currentUser.uid).delete(); } catch (e) {} }
      },
      watchStudentProfile(sid, cb, onError) {
        return fs.doc("students/" + sid).onSnapshot((d) => cb({ id: sid, name: (d.data() || {}).name || "" }), onError);
      },
      watchStudentTasks(sid, cb, onError) {
        return fs.collection("tasks").where("studentId", "==", sid).onSnapshot((q) => cb(q.docs.map(norm)), onError);
      },
      async setMyTaskStatus(sid, taskId, status) {
        await fs.doc("tasks/" + taskId).update({
          status,
          updatedAt: FieldValue.serverTimestamp(),
          completedAt: status === "done" ? FieldValue.serverTimestamp() : null
        });
      }
    };
    return api;
  }

  const ready = cfg.useFirebase && cfg.firebase && cfg.firebase.apiKey && cfg.firebase.projectId;
  App.db = ready ? FirebaseBackend() : LocalBackend();
  if (cfg.useFirebase && !ready) console.warn("useFirebase=true لكن إعدادات Firebase ناقصة — تم التشغيل في الوضع المحلي.");
})();
