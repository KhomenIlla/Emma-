/*
 * Интеграция с Telegram Mini Apps.
 * Работает автономно: вне Telegram все методы — безопасные заглушки.
 */
window.TG = (function () {
  'use strict';
  const app = () => window.Telegram && window.Telegram.WebApp;

  const api = {
    get available() { const a = app(); return !!(a && a.platform && a.platform !== 'unknown'); },

    init() {
      const a = app();
      if (!a) return;
      try {
        a.ready();
        a.expand();
        if (a.disableVerticalSwipes) a.disableVerticalSwipes();
        if (a.enableClosingConfirmation) a.enableClosingConfirmation();
      } catch (e) { /* старые версии SDK */ }
    },

    // Тактильный отклик
    tap() { const a = app(); try { a && a.HapticFeedback && a.HapticFeedback.impactOccurred('light'); } catch (e) {} },
    move(captured) { const a = app(); try { a && a.HapticFeedback && a.HapticFeedback.impactOccurred(captured ? 'medium' : 'light'); } catch (e) {} },
    success() { const a = app(); try { a && a.HapticFeedback && a.HapticFeedback.notificationOccurred('success'); } catch (e) {} },
    error() { const a = app(); try { a && a.HapticFeedback && a.HapticFeedback.notificationOccurred('error'); } catch (e) {} },
    warn() { const a = app(); try { a && a.HapticFeedback && a.HapticFeedback.impactOccurred('heavy'); } catch (e) {} },

    // Цвета темы Telegram → CSS-переменные приложения
    applyTheme() {
      const a = app();
      if (!a || !a.themeParams || !a.colorScheme) return;
      // Подстраиваем только фон/акцент, доска и панели остаются фирменными
      if (a.themeParams.bg_color && a.colorScheme === 'light') {
        // В светлой теме Telegram оставляем тёмную доску-панель, но мягчим фон
        document.documentElement.style.setProperty('--bg', a.themeParams.bg_color);
        document.documentElement.style.setProperty('--text', a.themeParams.text_color || '#1c1c1e');
      }
      if (a.themeParams.button_color) {
        document.documentElement.style.setProperty('--green', a.themeParams.button_color);
      }
    },

    user() {
      const a = app();
      if (!a) return { id: null, firstName: null, username: null, photoUrl: null };
      const u = a.initDataUnsafe && a.initDataUnsafe.user;
      return u ? { id: u.id || null, firstName: u.first_name || null, username: u.username || null, photoUrl: u.photo_url || null } : { id: null, firstName: null, username: null, photoUrl: null };
    },
    userName() { const u = this.user(); return u.firstName || u.username || null; },

    // CloudStorage: getKey → Promise<string|null>
    cloudGet(key) {
      return new Promise((resolve) => {
        const a = app();
        if (!a || !a.CloudStorage) return resolve(null);
        try {
          a.CloudStorage.getItem(key, (err, value) => resolve(err ? null : value));
        } catch (e) { resolve(null); }
      });
    },
    cloudSet(key, value) {
      const a = app();
      if (!a || !a.CloudStorage) return Promise.resolve(false);
      return new Promise(resolve => { try { a.CloudStorage.setItem(key, value, err => resolve(!err)); } catch (e) { resolve(false); } });
    },

    // Нативное окно Telegram с готовым текстом и ссылкой. В браузере остаётся web-share/fallback.
    shareResult(text, url) {
      const invite = url || window.CHESS_TRAINER_SHARE_URL || location.href.split('#')[0];
      const link = `https://t.me/share/url?url=${encodeURIComponent(invite)}&text=${encodeURIComponent(text)}`;
      const a = app();
      try {
        if (a && a.openTelegramLink) { a.openTelegramLink(link); return true; }
        if (navigator.share) { navigator.share({ text, url: invite }).catch(() => {}); return true; }
        window.open(link, '_blank', 'noopener'); return true;
      } catch (e) { return false; }
    },
  };
  return api;
})();
