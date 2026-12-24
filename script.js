// Grade de fotos + visualizador em tela cheia, sem dependências.
// initLightboxGrid() liga os cliques da grade (#platesGrid) ao visualizador (#lightbox),
// com navegação lateral por arraste, roda do mouse, setas na tela e teclado.
// Chamado tanto no carregamento da página (grade já pronta no HTML) quanto depois
// que o data.js insere as fotos dinamicamente (banco de dados via CMS).
//
// Cada foto tem endereço próprio: pagina.html#foto=NOME-DO-ARQUIVO abre o
// visualizador nela, e o botão "Copiar link" / "Compartilhar" entrega o endereço.
// O nome (e não a posição) vale mesmo nas séries com ordem sorteada.
function initLightboxGrid() {
  var grid = document.getElementById('platesGrid');
  var lightbox = document.getElementById('lightbox');
  if (!lightbox) return;
  // Série: as fotos da grade. Home: a foto de capa (lightbox "single").
  var cells = grid ? grid.querySelectorAll('.plate-cell') : document.querySelectorAll('[data-abre-foto]');
  var single = lightbox.classList.contains('single');

  var track = lightbox.querySelector('.lightbox-track');
  var countEl = lightbox.querySelector('.lightbox-count');
  var closeBtn = lightbox.querySelector('.lightbox-close');
  var prevBtn = lightbox.querySelector('.lightbox-arrow.prev');
  var nextBtn = lightbox.querySelector('.lightbox-arrow.next');
  var slides = Array.prototype.slice.call(track.querySelectorAll('.lightbox-slide'));
  var current = 0;

  function isOpen() { return lightbox.classList.contains('open'); }

  function photoAt(i) { return slides[i] ? slides[i].getAttribute('data-foto') : null; }

  function indexOfPhoto(name) {
    for (var i = 0; i < slides.length; i++) {
      if (name && photoAt(i) === name) return i;
    }
    return -1;
  }

  function photoInAddress() {
    var m = /^#foto=(.+)$/.exec(window.location.hash);
    if (!m) return null;
    try { return decodeURIComponent(m[1]); } catch (e) { return null; }
  }

  // replaceState: trocar de foto não enche o histórico do botão "voltar"
  function setAddress(hash) {
    history.replaceState(null, '', window.location.pathname + window.location.search + hash);
  }

  function updateCount() {
    if (countEl) countEl.textContent = (current + 1) + ' / ' + slides.length;
    if (isOpen() && photoAt(current)) setAddress('#foto=' + encodeURIComponent(photoAt(current)));
  }

  function scrollToIndex(i, smooth) {
    current = Math.max(0, Math.min(slides.length - 1, i));
    track.scrollTo({ left: current * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
    updateCount();
  }

  function open(i) {
    lightbox.classList.add('open');
    document.body.style.overflow = 'hidden';
    scrollToIndex(i, false);
  }

  function close() {
    lightbox.classList.remove('open');
    document.body.style.overflow = '';
    if (photoInAddress()) setAddress('');
  }

  cells.forEach(function (cell, i) {
    function openCell() {
      var named = indexOfPhoto(cell.getAttribute('data-foto'));
      open(named === -1 ? i : named);
    }
    cell.addEventListener('click', openCell);
    if (cell.tagName !== 'BUTTON') {
      cell.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCell(); }
      });
    }
  });

  // Botão que entrega o link da foto aberta. No celular usa a tela de
  // compartilhar do aparelho; no computador copia o endereço.
  var useShare = !!navigator.share && window.matchMedia('(pointer: coarse)').matches;
  var shareLabel = useShare ? 'Compartilhar' : 'Copiar link';
  var shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'lightbox-share mono';
  shareBtn.textContent = shareLabel;
  lightbox.appendChild(shareBtn);

  shareBtn.addEventListener('click', function () {
    var url = window.location.origin + window.location.pathname +
      '#foto=' + encodeURIComponent(photoAt(current));
    // Alguns navegadores embutidos em apps não deixam copiar nem abrem a caixa
    // de texto; o link da foto continua na barra de endereço.
    function showLink() {
      try {
        window.prompt('Copie o link desta foto:', url);
      } catch (e) {
        shareBtn.textContent = 'Copie o endereço da página';
        setTimeout(function () { shareBtn.textContent = shareLabel; }, 4000);
      }
    }
    if (useShare) {
      navigator.share({ url: url }).catch(function (e) {
        if (e.name !== 'AbortError') showLink(); // AbortError: a pessoa desistiu
      });
      return;
    }
    if (!navigator.clipboard) { showLink(); return; }
    navigator.clipboard.writeText(url).then(function () {
      shareBtn.textContent = 'Link copiado';
      setTimeout(function () { shareBtn.textContent = shareLabel; }, 2000);
    }, showLink);
  });

  if (closeBtn) closeBtn.addEventListener('click', close);
  if (prevBtn) prevBtn.addEventListener('click', function () { scrollToIndex(current - 1, true); });
  if (nextBtn) nextBtn.addEventListener('click', function () { scrollToIndex(current + 1, true); });

  document.addEventListener('keydown', function (e) {
    if (!lightbox.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (single) return;
    if (e.key === 'ArrowRight') scrollToIndex(current + 1, true);
    if (e.key === 'ArrowLeft') scrollToIndex(current - 1, true);
  });

  // Roda do mouse (vertical) também navega lateralmente — trackpad já rola de lado sozinho.
  track.addEventListener('wheel', function (e) {
    if (!single && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      track.scrollLeft += e.deltaY;
    }
  }, { passive: false });

  // Mantém o contador sincronizado ao arrastar/rolar manualmente.
  var scrollTimeout;
  track.addEventListener('scroll', function () {
    clearTimeout(scrollTimeout);
    scrollTimeout = setTimeout(function () {
      if (!isOpen()) return;
      current = Math.round(track.scrollLeft / track.clientWidth);
      updateCount();
    }, 80);
  });

  updateCount();

  // Quem chegou por um link de foto (ou colou um na mesma aba)
  function openFromAddress() {
    var i = indexOfPhoto(photoInAddress());
    if (i !== -1) open(i);
    else if (isOpen()) close();
  }
  window.addEventListener('hashchange', openFromAddress);
  openFromAddress();
}

// Header fixo que some ao rolar pra baixo e volta ao rolar pra cima.
// Roda em todas as páginas (o <nav> é igual em todas), independente de data.js.
function initAutoHideNav() {
  var nav = document.querySelector('nav');
  if (!nav) return;

  var lastY = window.scrollY;
  var ticking = false;

  function onScroll() {
    var y = window.scrollY;
    if (y > lastY && y > 120) {
      nav.classList.add('nav-hidden'); // rolando pra baixo, além do topo: esconde
    } else if (y < lastY) {
      nav.classList.remove('nav-hidden'); // rolando pra cima: mostra
    }
    lastY = y;
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(onScroll);
      ticking = true;
    }
  }, { passive: true });
}

document.addEventListener('DOMContentLoaded', function () {
  initAutoHideNav();
  // Só inicializa aqui a grade que já vem pronta no HTML (sem data.js).
  // Se a página usa data.js, ele mesmo chama initLightboxGrid depois de montar as fotos.
  if (!document.body.hasAttribute('data-driven')) {
    initLightboxGrid();
  }
});
