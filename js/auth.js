/* تسجيل دخول المعلم وخروجه (Google عبر Firebase، أو دخول تجريبي في الوضع المحلي) */
(function () {
  const App = (window.App = window.App || {});

  App.initTeacherAuth = function ({ onSignedIn, onSignedOut }) {
    const loginView = document.getElementById("loginView");
    const appView = document.getElementById("appView");
    const btnLogin = document.getElementById("btnLogin");
    const btnLogout = document.getElementById("btnLogout");
    const loginHint = document.getElementById("loginHint");

    if (App.db.mode === "local") {
      btnLogin.querySelector(".label").textContent = "دخول تجريبي (الوضع المحلي)";
      loginHint.textContent = "في الوضع المحلي لا يلزم حساب Google. بعد ربط Firebase سيظهر هنا زر الدخول بحساب Google ويُسمح لحساب المعلم المعتمد فقط.";
    }

    btnLogin.addEventListener("click", async () => {
      btnLogin.disabled = true;
      try { await App.db.teacherSignIn(); }
      catch (e) { console.error(e); App.toast("تعذر تسجيل الدخول: " + (e.message || e), "error"); }
      finally { btnLogin.disabled = false; }
    });
    btnLogout.addEventListener("click", () => App.db.teacherSignOut());

    let signedIn = false;
    App.db.onTeacherAuth((user, isTeacher) => {
      if (user && isTeacher) {
        loginView.hidden = true;
        appView.hidden = false;
        document.getElementById("teacherName").textContent = user.displayName || user.email || "";
        if (!signedIn) { signedIn = true; onSignedIn(user); }
      } else {
        loginView.hidden = false;
        appView.hidden = true;
        if (signedIn) { signedIn = false; onSignedOut(); }
      }
    });
  };
})();
