const navigation = document.querySelector('.conis-nav');
const toggle = navigation.querySelector('.conis-nav-toggle');
const panel = document.getElementById(toggle.getAttribute('aria-controls'));

function setExpanded(expanded) {
  toggle.setAttribute('aria-expanded', expanded);
  panel.hidden = !expanded;
}

toggle.addEventListener('click', () => setExpanded(panel.hidden));

panel.addEventListener('click', event => {
  if (event.target.closest('a')) {
    toggle.focus({ preventScroll: true });
    setExpanded(false);
  }
});

document.addEventListener('click', event => {
  if (!navigation.contains(event.target)) setExpanded(false);
});

navigation.addEventListener('focusout', event => {
  if (!navigation.contains(event.relatedTarget)) setExpanded(false);
});

navigation.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || panel.hidden) return;
  setExpanded(false);
  toggle.focus();
});
