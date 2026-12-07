/* أدوات مشتركة لكل الصفحات */
(function () {
  const App = (window.App = window.App || {});

  // معرّف عشوائي آمن يصعب تخمينه (20 حرفًا ≈ 119 بت)
  App.randomId = function (len = 20) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    let out = "";
    for (let i = 0; i < len; i++) out += chars[bytes[i] % 62];
    return out;
  };

  // رمز دخول من 10 أرقام (سهل الكتابة على لوحة أرقام الجوال)
  App.randomCode = function () {
    const bytes = new Uint32Array(10);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => String(b % 10)).join("");
  };

  // تحويل الأرقام العربية (٠١٢) إلى لاتينية وحذف المسافات والرموز
  App.normalizeCode = function (s) {
    return String(s || "")
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/\D/g, "");
  };

  App.formatCode = function (code) {
    return code ? code.slice(0, 5) + " " + code.slice(5) : "";
  };

  App.esc = function (s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  };

  App.formatDateTime = function (ms) {
    if (!ms) return "—";
    try {
      return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "medium", timeStyle: "short" }).format(new Date(ms));
    } catch (e) {
      return new Date(ms).toLocaleString();
    }
  };

  App.formatDate = function (ymd) {
    if (!ymd) return "";
    const [y, m, d] = ymd.split("-").map(Number);
    try {
      return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { dateStyle: "long" }).format(new Date(y, m - 1, d));
    } catch (e) {
      return ymd;
    }
  };

  App.STATUS = {
    new: { label: "جديدة", icon: "🆕" },
    in_progress: { label: "قيد التنفيذ", icon: "⏳" },
    done: { label: "مكتملة", icon: "✅" }
  };

  // رسالة قصيرة أسفل الشاشة تُقرأ بقارئ الشاشة
  App.toast = function (msg, type = "info") {
    let box = document.getElementById("toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "toast";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    box.textContent = msg;
    box.className = "toast show " + type;
    clearTimeout(App._toastT);
    App._toastT = setTimeout(() => (box.className = "toast"), 3500);
  };

  App.copy = async function (text, okMsg = "تم النسخ") {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (_) {}
      ta.remove();
    }
    App.toast(okMsg, "ok");
  };

  // تصغير الصورة قبل حفظها (أقصى عرض 900 بكسل، JPEG) لتبقى خفيفة
  App.compressImage = function (file, maxW = 900, quality = 0.72) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) return reject(new Error("الملف ليس صورة"));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("تعذرت قراءة الصورة"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("تعذر فتح الصورة"));
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          const ctx = c.getContext("2d");
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0, c.width, c.height);
          let q = quality, data = c.toDataURL("image/jpeg", q);
          while (data.length > 350000 && q > 0.35) { q -= 0.1; data = c.toDataURL("image/jpeg", q); }
          if (data.length > 700000) return reject(new Error("الصورة كبيرة جدًا"));
          resolve(data);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  };

  App.baseUrl = function () {
    return location.href.replace(/[^/]*([?#].*)?$/, "");
  };

  App.studentLink = function (sid) {
    return App.baseUrl() + "student.html?id=" + encodeURIComponent(sid);
  };

  // شريط يوضح الوضع الحالي
  App.showModeBanner = function () {
    const el = document.getElementById("modeBanner");
    if (!el) return;
    if (App.db && App.db.mode === "local") {
      el.hidden = false;
      el.innerHTML = "🧪 <strong>الوضع التجريبي المحلي:</strong> البيانات محفوظة في هذا المتصفح فقط، ولا تتزامن بين الأجهزة المختلفة.";
    } else {
      el.hidden = true;
    }
  };
})();
