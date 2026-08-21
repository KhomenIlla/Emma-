/* Фирменные иконки: силуэты наших фигур + геометрия, один цвет (currentColor).
   Используются в таббаре, на главной и в заголовках разделов. */
window.Icon = (function () {
  'use strict';

  // Силуэты фигур (однотонные, из наших векторных путей, 24×24)
  const PAWN = 'M12 4.6a2.9 2.9 0 0 0-1.6 5.3C9.2 10.7 8.5 12 8.5 13.4c0 .9.4 1.7 1 2.3-1.6.8-2.7 2.4-2.7 4.3h10.4c0-1.9-1.1-3.5-2.7-4.3.6-.6 1-1.4 1-2.3 0-1.4-.7-2.7-1.9-3.5A2.9 2.9 0 0 0 12 4.6z';
  const KNIGHT = 'M18.8 20H7.6c0-3 1.2-5 3-6.2l-.4-3.6 2.3 1.4 1.2-2.5 1.5 2.7c2 1.5 3.6 4.4 3.6 8.2zM9.6 9.9a.55.55 0 1 0 0-1.1.55.55 0 0 0 0 1.1z';

  function pawn(tx) { return `<path d="${PAWN}" fill="currentColor"${tx ? ` transform="${tx}"` : ''}/>`; }
  function knight(tx) { return `<path d="${KNIGHT}" fill="currentColor"${tx ? ` transform="${tx}"` : ''}/>`; }
  const G = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';

  const ICONS = {
    // Главная: домик + пешка
    home: `<path d="M4 11.2 12 4l8 7.2" ${G}/><path d="M6.3 10.2V20h11.4v-9.8" ${G}/>`,
    // Задачи: конь + прицел
    puzzles: `${knight('translate(4.4 3) scale(.86)')}<circle cx="5.4" cy="5.4" r="2.6" ${G}/>`,
    // Уроки: книга + пешка
    learn: `<path d="M4 6.5c2.6-1.2 5.2-1.2 8 .4 2.8-1.6 5.4-1.6 8-.4V18c-2.6-1.2-5.2-1.2-8 .4-2.8-1.6-5.4-1.6-8-.4z" ${G}/><path d="M12 6.9v11.5" ${G}/>`,
    // Тренер: бабл + конь
    coach: `<path d="M4 6a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6v8a2.5 2.5 0 0 1-2.5 2.5H9L4.5 20v-3.6A2.5 2.5 0 0 1 4 14z" ${G}/>`,
    // Игра: конь и пешка под углами
    play: `${knight('rotate(10 8.5 12) translate(2 2) scale(.9)')}${pawn('rotate(-12 17 15) translate(8.5 7.5) scale(.62)')}`,
    // Профиль: график + пешка
    profile: `<path d="M4.5 4.5v15h15" ${G}/><path d="M8 15.5l3.4-3.8 2.7 2.2 4-4.6" ${G}/>`,
    // Онлайн: молния + пешка
    online: `<path d="M13.2 3.5 6.8 12.6h4l-1.6 7.9 7-9.5h-4.2z" fill="currentColor"/>`,
    // Турнир: кубок + пешка
    tournament: `<path d="M7 4h10v4.2A5 5 0 0 1 7 8.2z" ${G}/><path d="M7 5.4H4.4a3 3 0 0 0 3 3.4M17 5.4h2.6a3 3 0 0 1-3 3.4" ${G}/><path d="M10 12.6h4v3h-4zM8 18.8h8" ${G}/>`,
    // Дебюты/репертуар: книжка + конь
    book: `<path d="M5 4.5h9.5a2.5 2.5 0 0 1 2.5 2.5v12.5H7.5A2.5 2.5 0 0 1 5 17z" ${G}/><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H17" ${G}/>`,
    // Сессия дня: солнышко + пешка
    today: `<circle cx="12" cy="12" r="4" ${G}/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" ${G}/>`,
    drill: `<circle cx="12" cy="12" r="7.5" ${G}/><circle cx="12" cy="12" r="3.4" ${G}/><circle cx="12" cy="12" r=".8" fill="currentColor"/>`,
    back: `<path d="M14.5 5.5 8 12l6.5 6.5" ${G}/>`,
  };

  function svg(name, size) {
    const body = ICONS[name] || ICONS.home;
    return `<svg class="ico ico-${name}" width="${size || 24}" height="${size || 24}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  }
  return { svg };
})();
