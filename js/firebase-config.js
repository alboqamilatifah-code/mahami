/*
 * إعدادات منصة مهامي
 * ------------------------------------------------------------
 * الوضع الحالي: مربوط بـ Firebase (المشروع latifah-e95fb)
 *   - لإرجاع الوضع التجريبي المحلي: غيّر useFirebase إلى false.
 *
 * للربط بـ Firebase (المرحلة الثانية):
 *   1) الصق إعدادات مشروعك من Firebase Console داخل firebase أدناه.
 *   2) اكتب بريد المعلم المعتمد في teacherEmail (نفس البريد في firestore.rules).
 *   3) غيّر useFirebase إلى true.
 *
 * ملاحظة أمنية: هذه القيم (apiKey وغيرها) عامة بطبيعتها وليست سرية.
 * الحماية الحقيقية في ملف firestore.rules. لا تضع هنا أي مفتاح خدمة خاص (service account).
 */
window.APP_CONFIG = {
  useFirebase: true,

  teacherEmail: "alboqamilatifah@gmail.com",

  firebase: {
    apiKey: "AIzaSyC2CTlyll7Xz4xelLWaclk54vgjvlmFb8U",
    authDomain: "latifah-e95fb.firebaseapp.com",
    projectId: "latifah-e95fb",
    storageBucket: "latifah-e95fb.firebasestorage.app",
    messagingSenderId: "354086785180",
    appId: "1:354086785180:web:4f2a7186535343a8e55d59"
  }
};
