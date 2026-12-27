'use strict';

const menu = document.querySelector('.menu');
const nav = document.querySelector('#navigation');
if (menu && nav) {
  document.documentElement.classList.add('js');
  menu.hidden = false;
  const toggle = open => {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  };
  menu.addEventListener('click', () => {
    const open = !nav.classList.contains('open');
    toggle(open);
    if (open) nav.querySelector('a').focus({preventScroll:true});
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('open')) {
      toggle(false);
      menu.focus();
    }
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggle(false);
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && !nav.contains(event.target)) toggle(false);
  });
}

const copy = document.querySelector('[data-copy]');
if (copy && navigator.clipboard) {
  copy.hidden = false;
  let timeout;
  copy.addEventListener('click', async () => {
    const status = document.getElementById('status');
    try {
      await navigator.clipboard.writeText(copy.dataset.copy);
      status.textContent = 'Email address copied';
    } catch {
      status.textContent = 'Select the email address to copy it.';
    }
    clearTimeout(timeout);
    timeout = setTimeout(() => status.textContent = '', 2600);
  });
}

const printCV = document.querySelector('#print-cv');
if (printCV) {
  printCV.hidden = false;
  printCV.addEventListener('click', () => window.print());
}
