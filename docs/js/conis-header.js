const navigation = document.querySelector('.conis-nav');
const toggles = [...navigation.querySelectorAll('.conis-nav-toggle')];

function setExpanded(toggle, expanded) {
  toggle.setAttribute('aria-expanded', expanded);
  document.getElementById(toggle.getAttribute('aria-controls')).hidden = !expanded;
}

function closeMenus() {
  toggles.forEach(toggle => setExpanded(toggle, false));
}

for (const toggle of toggles) {
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'false';
    closeMenus();
    if (open) setExpanded(toggle, true);
  });
}

navigation.addEventListener('click', event => {
  const section = event.target.closest('.conis-nav-panel a');
  if (section) closeMenus();
});

document.addEventListener('click', event => {
  if (!navigation.contains(event.target)) closeMenus();
});

navigation.addEventListener('focusout', event => {
  if (!navigation.contains(event.relatedTarget)) closeMenus();
});

navigation.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const open = toggles.find(toggle => toggle.getAttribute('aria-expanded') === 'true');
  if (!open) return;
  closeMenus();
  open.focus();
});
