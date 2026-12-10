(() => {
 const dialog = document.querySelector('.image-dialog');
 if (!dialog || typeof dialog.showModal !== 'function') return;
 const image = dialog.querySelector('.image-full');
 const caption = dialog.querySelector('.image-caption');
 let opener;
 document.querySelectorAll('[data-lightbox]').forEach(link => link.addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault(); opener = link;
  image.src = link.href; image.alt = link.querySelector('img').alt; caption.textContent = image.alt;
  dialog.showModal(); document.documentElement.classList.add('image-preview-open');
 }));
 dialog.querySelector('.image-close').addEventListener('click', () => dialog.close());
 dialog.addEventListener('click', event => {
  const box = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
 });
 dialog.addEventListener('close', () => { document.documentElement.classList.remove('image-preview-open'); image.removeAttribute('src'); opener?.focus({preventScroll:true}); });
})();
