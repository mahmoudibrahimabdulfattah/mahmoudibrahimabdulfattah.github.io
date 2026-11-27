(() => {
  const overview = document.querySelector('.work-showcase');
  if (!overview || typeof HTMLDialogElement === 'undefined') return;
  const dialogs = [...document.querySelectorAll('.project-dialog')];
  const arabic = document.documentElement.lang === 'ar';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const messages = arabic ? {
    loading: 'جارٍ تحميل الفيديو…', paused: 'استخدم زر التشغيل داخل الفيديو للمتابعة.',
    error: 'تعذّر تشغيل الفيديو هنا. يمكنك استخدام رابط «افتح الفيديو».',
    imageError: 'معاينة الصورة غير متاحة الآن. شرح المشروع متاح بالأسفل.'
  } : {
    loading: 'Loading video…', paused: 'Use the video’s play control to continue.',
    error: 'This video could not play here. You can use the Open video link.',
    imageError: 'The image preview is unavailable. Project details are available below.'
  };
  let active = null;
  let opener = null;
  let scrollY = 0;
  let savedBody = null;
  let closeTimer = 0;
  const pauseAll = () => dialogs.forEach(dialog => dialog.querySelectorAll('video').forEach(video => video.pause()));
  const lockScroll = () => {
    scrollY = window.scrollY;
    const style = document.body.style;
    savedBody = { position: style.position, top: style.top, width: style.width, overflow: style.overflow };
    style.position = 'fixed'; style.top = `-${scrollY}px`; style.width = '100%'; style.overflow = 'hidden';
  };
  const unlockScroll = () => {
    if (!savedBody) return;
    Object.assign(document.body.style, savedBody);
    savedBody = null;
    window.scrollTo({ top: scrollY, behavior: 'instant' });
  };
  const requestClose = (dialog) => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    pauseAll();
    if (reducedMotion.matches) { dialog.close(); return; }
    dialog.classList.add('is-closing');
    // A timeout also closes in background tabs where animation events may stall.
    closeTimer = setTimeout(() => dialog.close(), 150);
  };
  const loadPosters = (dialog) => {
    dialog.querySelectorAll('img[data-src]').forEach(image => {
      if (image.getAttribute('src')) return;
      image.addEventListener('load', () => {
        if (image.classList.contains('project-poster')) {
          const video = dialog.querySelector('video');
          image.hidden = Boolean(video && !video.hidden);
        }
      }, { once: true });
      image.addEventListener('error', () => {
        image.hidden = true;
        const message = document.createElement('p');
        message.className = 'project-placeholder'; message.textContent = messages.imageError;
        image.parentElement.append(message);
      }, { once: true });
      if (image.dataset.srcset) image.srcset = image.dataset.srcset;
      image.src = image.dataset.src;
    });
  };
  document.querySelectorAll('[data-project-dialog]').forEach(button => {
    button.addEventListener('click', () => {
      const dialog = document.getElementById(button.dataset.projectDialog);
      if (!dialog || active) return;
      opener = button;
      dialog.showModal(); active = dialog;
      lockScroll(); dialog.querySelector('.project-dialog-content').scrollTop = 0;
      loadPosters(dialog);
      dialog.querySelectorAll('.story-gallery').forEach(gallery => gallery.dispatchEvent(new Event('galleryopen')));
    });
  });
  dialogs.forEach(dialog => {
    dialog.querySelector('[data-close-project]').addEventListener('click', () => requestClose(dialog));
    dialog.addEventListener('cancel', event => { event.preventDefault(); requestClose(dialog); });
    let backdropStart = false;
    const outside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom;
    };
    dialog.addEventListener('pointerdown', event => { backdropStart = event.target === dialog && outside(event); });
    dialog.addEventListener('click', event => {
      if (backdropStart && event.target === dialog && outside(event)) requestClose(dialog);
      backdropStart = false;
    });
    dialog.addEventListener('close', () => {
      clearTimeout(closeTimer); dialog.classList.remove('is-closing'); pauseAll();
      active = null; unlockScroll();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      opener = null;
    });
    dialog.querySelectorAll('.story-gallery').forEach(gallery => {
      const strip = gallery.querySelector('.story-screens');
      const slides = [...strip.children];
      const previous = gallery.querySelector('[data-gallery-prev]');
      const next = gallery.querySelector('[data-gallery-next]');
      const counter = gallery.querySelector('[data-gallery-count]');
      let current = 0;
      const update = () => {
        const bounds = strip.getBoundingClientRect();
        const edge = arabic ? bounds.right : bounds.left;
        const distances = slides.map(slide => {
          const rect = slide.getBoundingClientRect();
          return Math.abs((arabic ? rect.right : rect.left) - edge);
        });
        current = distances.indexOf(Math.min(...distances));
        const allVisible = strip.scrollWidth <= strip.clientWidth + 1;
        counter.textContent = allVisible ? `1-${slides.length} / ${slides.length}` : `${current + 1} / ${slides.length}`;
        previous.disabled = allVisible || current === 0;
        next.disabled = allVisible || current === slides.length - 1;
      };
      const go = delta => {
        const target = slides[Math.max(0, Math.min(slides.length - 1, current + delta))];
        const bounds = strip.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        // Scroll only the strip; scrollIntoView would also move the story body.
        strip.scrollBy({ left: arabic ? rect.right - bounds.right : rect.left - bounds.left,
          behavior: reducedMotion.matches ? 'instant' : 'smooth' });
      };
      previous.addEventListener('click', () => go(-1));
      next.addEventListener('click', () => go(1));
      strip.addEventListener('scroll', update, { passive: true });
      strip.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        go((event.key === 'ArrowRight' ? 1 : -1) * (arabic ? -1 : 1));
      });
      gallery.addEventListener('galleryopen', update);
      if (typeof ResizeObserver !== 'undefined') new ResizeObserver(update).observe(strip);
    });
    const button = dialog.querySelector('[data-play-project]');
    if (!button) return;
    const video = dialog.querySelector('video');
    const poster = dialog.querySelector('.project-poster');
    const status = dialog.querySelector('[role="status"]');
    const fail = () => {
      video.pause(); video.hidden = true; poster.hidden = !poster.naturalWidth; button.hidden = false;
      status.textContent = messages.error;
      if (document.activeElement === video) button.focus({ preventScroll: true });
    };
    video.addEventListener('error', fail);
    video.addEventListener('playing', () => { status.textContent = ''; });
    button.addEventListener('click', async () => {
      pauseAll(); status.textContent = messages.loading;
      poster.hidden = true; video.hidden = false; button.hidden = true;
      if (!video.getAttribute('src') || video.error) {
        video.querySelectorAll('track[data-src]').forEach(track => { track.src = track.dataset.src; });
        video.src = video.dataset.src; video.load();
      }
      video.focus({ preventScroll: true });
      try { await video.play(); }
      catch (_) {
        if (video.error) fail();
        else if (dialog.open) status.textContent = messages.paused;
      }
    });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); });
})();
