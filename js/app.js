/* Partida do protótipo: injeta o sprite de ícones e desenha a rota atual. */
(function () {
  'use strict';
  const R = window.R;
  document.getElementById('sprite').innerHTML = R.SPRITE;
  R.desenhar();
})();
