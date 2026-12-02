'use strict';
// Both photographs remain readable when JavaScript is unavailable.
const roomControls = document.querySelector('.room-controls');
if (roomControls) {
  const buttons = [...roomControls.querySelectorAll('[data-room-view]')];
  function showRoom(button) {
    buttons.forEach(item => {
      const selected = item === button;
      item.setAttribute('aria-pressed', String(selected));
      document.getElementById(item.dataset.roomView).hidden = !selected;
    });
  }
  roomControls.hidden = false;
  showRoom(buttons[0]);
  buttons.forEach(button => button.addEventListener('click', () => showRoom(button)));
}
// Explicit playback keeps the film out of the initial page download.
const filmLink = document.querySelector('.film-jump');
const film = document.querySelector('#entrance-film video');
if (filmLink && film) {
  filmLink.addEventListener('click', () => {
    film.focus({preventScroll: true});
    film.play().catch(() => { /* Native controls remain available. */ });
  });
}
