const API = 'https://ulaw-computing.github.io/home/module_resources/web-technologies/greenway/api.json';
const $ = s => document.querySelector(s);
const root = document.documentElement;

// Text size preference
const sizeBtn = $('#textSize');
const setLarge = on => { root.classList.toggle('large', on); sizeBtn.setAttribute('aria-pressed', on); };
try { setLarge(localStorage.getItem('large') === '1'); } catch {}
sizeBtn.addEventListener('click', () => {
  const on = !root.classList.contains('large');
  setLarge(on);
  try { localStorage.setItem('large', on ? '1' : '0'); } catch {}
});

// Scroll reveal and counters
if ('IntersectionObserver' in window) {
  root.classList.add('js');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = new IntersectionObserver(entries => entries.forEach(({ target, isIntersecting }) => {
    if (!isIntersecting) return;
    io.unobserve(target);
    target.classList.add('show');
    const end = Number(target.dataset.count);
    if (!end || calm) return;
    let start;
    requestAnimationFrame(function step(t) {
      start ??= t;
      const p = Math.min((t - start) / 1200, 1);
      target.textContent = Math.round(end * p).toLocaleString('en-GB');
      if (p < 1) requestAnimationFrame(step);
    });
  }));
  document.querySelectorAll('.reveal,[data-count]').forEach(el => io.observe(el));
}

// Events from the API
const list = $('#events');
const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
const niceDate = d => new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const make = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text, className: cls || '' });
let events = [];

function picture(e) {
  const img = Object.assign(document.createElement('img'), {
    src: `images/event-${e.id}.jpg`, alt: `Illustration for ${e.title}`, width: 600, height: 400
  });
  img.addEventListener('error', () => { img.src = 'images/park.jpg'; }, { once: true });
  // Portrait / infographic images (e.g. the Bird Survey wheel) are shown whole instead of cropped
  const flag = () => img.classList.toggle('portrait', img.naturalHeight > img.naturalWidth * 0.8);
  img.addEventListener('load', flag);
  if (img.complete && img.naturalWidth) flag();
  return img;
}

function card(e) {
  const el = make('article', '', 'card');
  const img = picture(e);
  const sync = () => el.classList.toggle('feature', img.classList.contains('portrait'));
  img.addEventListener('load', sync);
  if (img.complete && img.naturalWidth) sync();

  const d = new Date(e.date + 'T12:00');
  const badge = make('div', '', 'date-badge');
  badge.append(make('strong', d.toLocaleDateString('en-GB', { day: 'numeric' })),
    make('span', d.toLocaleDateString('en-GB', { month: 'short' })));
  badge.setAttribute('aria-hidden', 'true');

  const b = make('button', 'View details', 'btn');
  b.type = 'button';
  b.setAttribute('aria-label', 'View details: ' + e.title);
  b.addEventListener('click', () => openEvent(e));

  const chips = make('div', '', 'chips');
  chips.append(make('span', `${e.duration_hours} hrs`), make('span', `${e.spaces_available} spaces left`));
  if (e.family_friendly) chips.append(make('span', 'Family friendly'));

  const body = make('div', '', 'card-body');
  body.append(make('span', e.category, 'tag'));
  if (e.date < today) body.append(make('span', 'Past event', 'tag'));
  body.append(make('h3', e.title), make('p', niceDate(e.date), 'when'), chips,
    make('p', e.description, 'excerpt'), b);
  el.append(img, badge, body);
  return el;
}

function openEvent(e) {
  let modal = $('#modal');
  if (!modal) { location.href = 'events.html#event-' + e.id; return; }
  $('#mTitle').textContent = e.title;
  const past = e.date < today;
  const link = make('a', past ? 'Ask about future dates' : 'Register interest', 'btn');
  link.href = 'contact.html?event=' + encodeURIComponent(e.title);
  const phone = make('a', 'Or call 01632 960123');
  phone.href = 'tel:01632960123';
  $('#mBody').replaceChildren(
    picture(e),
    make('p', `${niceDate(e.date)} · ${e.duration_hours} hours · ${e.spaces_available} spaces`),
    make('p', e.description),
    make('p', e.family_friendly ? 'Family friendly. Under-16s must be with an adult.' : 'Not listed as family friendly. Under-16s must be with an adult.'),
    link, make('p', ''), phone);
  modal.showModal();
}

function render() {
  let items = [...events];
  const limit = Number(list.dataset.limit);
  if ($('#q')) {
    const q = $('#q').value.trim().toLowerCase(), cat = $('#cat').value, sort = $('#sort').value;
    items = items.filter(e => (e.title + ' ' + e.description).toLowerCase().includes(q)
      && (!cat || e.category === cat)
      && (!$('#family').checked || e.family_friendly)
      && (!$('#upcoming').checked || e.date >= today));
    items.sort((a, b) => sort === 'spaces' ? b.spaces_available - a.spaces_available
      : sort === 'short' ? a.duration_hours - b.duration_hours
      : (a.date < today) - (b.date < today) || a.date.localeCompare(b.date));
    $('#count').textContent = `${items.length} event${items.length === 1 ? '' : 's'} shown`;
  }
  if (limit) items = items.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit);
  list.replaceChildren(...items.map(card));
  if (!items.length) list.append(make('p', 'No matching events. Call 01632 960123 to ask about future dates.'));
}

async function loadEvents() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error(res.status);
    events = await res.json();
    if ($('#cat')) [...new Set(events.map(e => e.category))].forEach(c => $('#cat').add(new Option(c, c)));
    render();
    const hit = events.find(e => location.hash === '#event-' + e.id);
    if (hit) openEvent(hit);
  } catch {
    const retry = make('button', 'Try again', 'btn');
    retry.addEventListener('click', loadEvents);
    list.replaceChildren(make('p', 'Events could not load. You can call us on 01632 960123.'), retry);
  }
}
if (list) {
  ['q', 'cat', 'sort', 'family', 'upcoming'].forEach(id => $('#' + id)?.addEventListener('input', render));
  loadEvents();
}

// Contact form validation
const form = $('#contact');
if (form) {
  const fields = [...form.querySelectorAll('input,textarea')];
  const event = new URLSearchParams(location.search).get('event');
  if (event) $('#message').value = `I am interested in: ${event}`;
  const check = f => {
    const msg = !f.value.trim() ? 'Please fill in this field.'
      : f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value) ? 'Enter an email like name@example.com.' : '';
    f.setAttribute('aria-invalid', Boolean(msg));
    $(`#${f.id}-err`).textContent = msg;
    return !msg;
  };
  fields.forEach(f => f.addEventListener('blur', () => f.value && check(f)));
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    const bad = fields.filter(f => !check(f));
    if (bad.length) { bad[0].focus(); return; }
    const body = `${$('#message').value}\n\nName: ${$('#name').value}\nReply to: ${$('#email').value}`;
    location.href = `mailto:hello@greenway-community-trust.example?subject=Website enquiry&body=${encodeURIComponent(body)}`;
    $('#formStatus').textContent = 'Your email draft is ready. Press send in your email app, or call us if nothing opened.';
  });
}
