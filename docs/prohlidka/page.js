const tourUrl = document.getElementById('stage').dataset.tourUrl;
const mediaId = 'o94bvwytqs';
const gallery = ['01', '02', '03', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22'];
const dialog = document.querySelector('.media-dialog');
const dialogTitle = dialog.querySelector('h2');
const dialogBody = dialog.querySelector('.dialog-content');
const tourFallback = dialog.querySelector('.tour-fallback');
const motion = document.querySelector('.hero-motion');
const motionText = motion.querySelector('span');
const hero = document.querySelector('.hero-media');
const compactHero = window.matchMedia('(max-width: 600px)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let video;
let resumeHero = false;
let suspendedHero;
const touchTour = window.matchMedia('(pointer: coarse)');

function syncHero() {
  if (reducedMotion.matches) {
    video?.remove();
    video = undefined;
    motion.hidden = true;
    return;
  }
  if (video) return;
  video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = compactHero.matches ? './assets/hero-conis-prohlidka-v8-mobile.mp4' : './assets/hero-conis-prohlidka-v8.mp4';
  function updateMotion(event) {
    const paused = event?.currentTarget?.paused ?? video?.paused ?? true;
    motion.dataset.paused = String(paused);
    const label = paused ? 'Přehrát video na pozadí' : 'Pozastavit video na pozadí';
    motion.setAttribute('aria-label', label);
    motionText.textContent = label;
  }
  video.addEventListener('play', updateMotion);
  video.addEventListener('pause', updateMotion);
  updateMotion();
  video.addEventListener('error', () => { motion.hidden = true; });
  hero.append(video);
  motion.hidden = false;
  video.play().catch(updateMotion);
}

syncHero();
reducedMotion.addEventListener('change', syncHero);
motion.addEventListener('click', () => {
  if (video?.paused) video.play().catch(() => {});
  else video?.pause();
});

function makeFrame(src, title, className) {
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.className = 'media-frame ' + className;
  frame.allow = 'autoplay; fullscreen; picture-in-picture';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.src = src;
  return frame;
}

function makeGallery() {
  const root = document.createElement('div');
  const photo = document.createElement('img');
  const stage = document.createElement('div');
  const count = document.createElement('span');
  let index = 0;
  photo.className = 'gallery-photo';
  stage.className = 'gallery-stage';
  count.className = 'gallery-count';
  count.setAttribute('aria-live', 'polite');
  function show() {
    photo.src = '../reference-house/assets/media/gallery/' + gallery[index] + '.webp';
    photo.alt = 'Vizualizace Bungalovu 4KK, snímek ' + (index + 1);
    count.textContent = (index + 1) + ' / ' + gallery.length;
  }
  function step(direction) {
    index = (index + direction + gallery.length) % gallery.length;
    show();
  }
  stage.append(photo);
  for (const [label, arrow, direction] of [['Předchozí snímek', '‹', -1], ['Další snímek', '›', 1]]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = direction === -1 ? 'gallery-arrow gallery-prev' : 'gallery-arrow gallery-next';
    button.setAttribute('aria-label', label);
    button.textContent = arrow;
    button.addEventListener('click', () => step(direction));
    stage.append(button);
  }
  function handleKey(event) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }
  dialog.addEventListener('keydown', handleKey);
  dialog.addEventListener('close', () => dialog.removeEventListener('keydown', handleKey), { once: true });
  root.append(stage, count);
  show();
  return root;
}

tourFallback.href = tourUrl;
for (const trigger of document.querySelectorAll('[data-popup]')) {
  trigger.addEventListener('click', () => {
    const kind = trigger.dataset.popup;
    tourFallback.hidden = kind !== 'tour';
    if (kind === 'tour') {
      dialogTitle.textContent = '3D prohlídka – Bungalov 4KK';
      dialogBody.replaceChildren(makeFrame(tourUrl, dialogTitle.textContent, 'tour-frame'));
    } else if (kind === 'gallery') {
      dialogTitle.textContent = 'Galerie – Bungalov 4KK';
      dialogBody.replaceChildren(makeGallery());
    } else if (kind === 'image') {
      const preview = trigger.querySelector('img');
      const photo = document.createElement('img');
      photo.className = 'dialog-photo';
      photo.src = preview.currentSrc || preview.src;
      photo.alt = preview.alt;
      dialogTitle.textContent = trigger.dataset.title;
      dialogBody.replaceChildren(photo);
    } else {
      dialogTitle.textContent = 'Prezentační video CONIS';
      dialogBody.replaceChildren(makeFrame('https://fast.wistia.net/embed/iframe/' + mediaId + '?autoPlay=true', dialogTitle.textContent, 'video-frame'));
    }
    resumeHero = Boolean(video && !video.paused);
    video?.pause();
    // A paused video can still retain its decoder while WebGL is running.
    if (kind === 'tour' && touchTour.matches && video) {
      suspendedHero = { element: video, src: video.src, time: video.currentTime };
      video.removeAttribute('src');
      video.load();
    }
    dialog.showModal();
  });
}
dialog.addEventListener('close', () => {
  dialogBody.replaceChildren();
  if (suspendedHero) {
    if (video === suspendedHero.element) {
      video.src = suspendedHero.src;
      video.currentTime = suspendedHero.time;
    }
    suspendedHero = undefined;
  }
  if (resumeHero) video?.play().catch(() => {});
});
