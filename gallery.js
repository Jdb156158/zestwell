const $ = selector => document.querySelector(selector);
const gallery = $('#gallery');
const collection = $('#collection');
const detail = $('#detail');
const search = $('input');
const canvas = $('canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const prints = [
  ['Lemons on Gingham', 'Tova Lindqvist', 2024, 'A blue bowl brims with lemons. Behind it, a sprig of green rises from a striped jug.'],
  ['Daisies in Stripes', 'Wren Calloway', 2023, 'White daisies spill over a cobalt jug against a wall of summer pink.'],
  ['Grapefruit Halves', 'Juno Basset', 2024, 'Two halves of a grapefruit catch the morning light on a checkered plate.'],
  ['Lemon Tree, Window', 'Ives Morin', 2024, 'Blue shutters open onto the bay. A small lemon tree fills the space between them.'],
  ['Blood Orange Bowl', 'Pim Halden', 2024, 'Blood oranges, cut and whole, rest in a fluted porcelain bowl against a field of blue.'],
  ['Teacup & Lemon', 'Ada Kerrow', 2023, 'A slice of lemon floats in amber tea. The little blue flowers on the cup repeat across the saucer.'],
  ['Citrus Jug', 'Nora Feldt', 2024, 'Fresh lemon branches bend over the curved handle of a striped pitcher.'],
  ['Pink Tulips', 'Soren Vale', 2023, 'A loose bouquet of pink tulips stands against a sunlit yellow wall.'],
  ['Oranges & Stripes', 'Elise Marin', 2024, 'A stack of mandarins balances above the bold blue stripes of a ceramic bowl.']
];

function artPosition(i) {
  return `${.5 + i % 3 * 49.5}% ${.5 + Math.floor(i / 3) * 49.5}%`;
}

function label(i) {
  const [title, artist, year] = prints[i];
  return `<span class="label">${artist}<i>${title}</i><small>${year} · Print</small></span>`;
}

// World distances are measured in picture heights. Each wall has its own angular spacing.
const walls = [
  { el: $('#outer'), side: 1, radius: 9.4, first: .327, step: .1766, offset: 1 },
  { el: $('#inner'), side: -1, radius: 6.4, first: .283, step: .2576, offset: 0 }
];
const { sin, cos, PI, atan2, acos, tan } = Math;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const frames = new Map();
const entrance = (w = innerWidth, h = innerHeight) => w < h ? -.058 : 0;
let walk = entrance(), destination = walk, focus = null, approach = 0, retreat = false;
let width, height, focal, pitch, centerY, camera, yaw;
let animation = 0, lastTime = 0;

function resize() {
  if (gallery.hidden) return;
  if (width && !focus && walk === entrance(width, height)) walk = destination = entrance();
  width = gallery.clientWidth;
  height = gallery.clientHeight;
  const scale = Math.min(1, 720 / width, 680 / height);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const title = $('h1');
  const stacked = getComputedStyle($('.hero')).flexDirection === 'column';
  const titleWidth = stacked ? width - 2 * $('.hero').offsetLeft : Math.min(width * .577, height * 1.06);
  title.style.marginRight = stacked ? '' : (titleWidth - title.offsetWidth) + 'px';
  title.style.transform = `scaleX(${titleWidth / title.offsetWidth})`;
  draw();
}

// Cast a ray through each canvas pixel to shade the two concentric walls and floor.
// The corridor is rotationally symmetric, so walking only moves the pictures.
function paintRoom() {
  const w = canvas.width, h = canvas.height;
  const pixels = ctx.createImageData(w, h);
  const data = pixels.data;
  const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
  const inner = camera ** 2 - 6.34 ** 2, outer = camera ** 2 - 9.46 ** 2;
  let i = 0;
  for (let y = 0; y < h; y++) {
    const dy = (y * height / h - centerY) / focal;
    const down = dy * cp + sp, forward = cp - dy * sp;
    for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) * width / w / focal;
      const a = dx * dx + forward * forward;
      const b = camera * (cy * dx + sy * forward);
      const disc = b * b - a * inner;
      const inside = b < 0 && disc > 0;
      const depth = inside ? (-b - Math.sqrt(disc)) / a : (-b + Math.sqrt(b * b - a * outer)) / a;
      const level = depth * down;
      let r, g, blue;
      if (level > 1) {
        const across = (camera ** 2 + (2 * b + a / down) / down - 6.34 ** 2) / 49.3;
        const light = 1 - (across - .61) ** 2 * 2;
        r = 239 + 8 * light; g = 211 + 15 * light; blue = 171 + 23 * light;
      } else if (level < -2.24) {
        r = 250; g = 241; blue = 222;
      } else {
        const shade = Math.max(0, level + .15) ** 2 + Math.max(0, -level - 1.5) ** 2;
        const light = inside ? 3 : 0;
        r = 252 + light - 6 * shade; g = 245 + light - 13 * shade; blue = 229 + light - 22 * shade;
      }
      data[i++] = r; data[i++] = g; data[i++] = blue; data[i++] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

function updateRoom() {
  const mobile = width < height;
  const t = approach * approach * (3 - 2 * approach);
  const baseFocal = Math.max(.527 * width, Math.min(.73 * width, .61 * height));
  focal = baseFocal + (Math.min(.94 * height, width * 1.45) - baseFocal) * t;
  centerY = height * (.5 - (mobile ? .055 : 0) - (mobile ? .052 : .118) * t);
  pitch = Math.atan(.12) * (1 - t);
  camera = 8.17;
  yaw = -.306;
  if (focus) {
    const { wall, angle } = focus;
    camera += (wall.radius - wall.side * 2.19 - camera) * t;
    const delta = (angle - walk) * (1 - t);
    const bearing = atan2(wall.radius * cos(delta) - camera, wall.radius * sin(delta));
    yaw += (bearing - yaw) * t;
  }
  for (const { el } of walls) {
    el.style.perspective = focal + 'px';
    el.style.perspectiveOrigin = `50% ${centerY}px`;
  }
  // Clip the far wall where it disappears behind the bend.
  const edge = -acos(6.34 / camera) - yaw;
  const limit = y => width / 2 + (focal * cos(pitch) - (y - centerY) * sin(pitch)) * tan(edge);
  walls[0].el.style.clipPath = edge <= -PI / 2 ? 'none' :
    `polygon(${limit(0)}px 0,100% 0,100% 100%,${limit(height)}px 100%)`;
  paintRoom();
}

function addFrame(wall, n, angle) {
  const i = ((n + wall.offset) % prints.length + prints.length) % prints.length;
  const button = document.createElement('button');
  button.className = 'frame';
  button.style.setProperty('--pos', artPosition(i));
  button.innerHTML = `<span class="art"></span>${label(i)}<span class="micro hint">Open the print</span>`;
  const frame = { wall, angle, button };
  button.onclick = () => {
    if (focus === frame && !retreat) openPrint(i, button);
    else if (!focus) {
      focus = frame;
      destination = walk;
      gallery.classList.add('focused');
      animate();
    } else stepBack();
  };
  wall.el.append(button);
  return frame;
}

function draw(roomChanged = true) {
  if (roomChanged) updateRoom();
  const t = approach * approach * (3 - 2 * approach);
  const position = focus ? walk + (focus.angle - walk) * t : walk;
  const visible = new Set();
  for (const wall of walls) {
    const { first, radius, step, side } = wall;
    const start = Math.floor((position - first) / step);
    const endAngle = side < 0 ? acos(radius / camera) : acos(6.34 / camera) + acos(6.34 / radius) + .08;
    for (let n = start - 6; n <= start + 11; n++) {
      const angle = first + n * step;
      const delta = angle - position;
      if (Math.abs(delta) > endAngle) continue;
      const x = radius * cos(delta) - camera, z = radius * sin(delta);
      const offset = x * cos(yaw) - z * sin(yaw);
      const depth = z * cos(yaw) + x * sin(yaw);
      const rotation = delta + yaw - side * PI / 2;
      if (depth < .25 || Math.abs(offset) - .38 * Math.abs(cos(rotation)) - .07 >
          (depth + .38 * Math.abs(sin(rotation)) + .12) * width / (2 * focal)) continue;
      const key = side + '/' + n;
      visible.add(key);
      if (!frames.has(key)) frames.set(key, addFrame(wall, n, angle));
      const frame = frames.get(key);
      const button = frame.button;
      button.classList.toggle('current', focus === frame && approach > .96);
      button.style.top = centerY + 'px';
      button.style.zIndex = Math.round(2000 - depth * 100);
      if (side < 0) button.style.opacity = Math.min(1, Math.max(0, (endAngle - Math.abs(delta)) * 20));
      button.style.transform = `translateZ(${focal}px) rotateX(${-pitch}rad)
        translate3d(${offset * 480}px, ${-7 * (1 - t)}px, ${-depth * 480}px) rotateY(${rotation}rad)`;
    }
  }
  for (const [key, frame] of frames) {
    if (!visible.has(key)) {
      frame.button.remove();
      frames.delete(key);
    }
  }
}

function animate() {
  if (!animation) {
    lastTime = performance.now();
    animation = requestAnimationFrame(tick);
  }
}

function tick(now) {
  const dt = reducedMotion.matches ? 2000 : Math.min(64, Math.max(1, now - lastTime));
  lastTime = now;
  walk += (destination - walk) * (1 - Math.exp(-dt / 130));
  if (Math.abs(destination - walk) < .00001) walk = destination;
  const previous = approach;
  if (focus) approach = Math.max(0, Math.min(1, approach + dt / (retreat ? -690 : 870)));
  if (retreat && approach === 0) {
    focus = null;
    retreat = false;
  }
  draw(previous !== approach);
  const moving = walk !== destination || (focus && (retreat || approach < 1));
  animation = moving ? requestAnimationFrame(tick) : 0;
}

function stepBack() {
  if (!focus) return;
  retreat = true;
  gallery.classList.remove('focused');
  animate();
}

function move(amount) {
  if (focus) return stepBack();
  destination += amount;
  animate();
}

$('#prev').onclick = () => move(-.1766);
$('#next').onclick = () => move(.1766);
gallery.addEventListener('wheel', event => {
  event.preventDefault();
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  move(Math.max(-.22, Math.min(.22, delta * (event.deltaMode ? .017 : .00075))));
}, { passive: false });

let drag;
gallery.onpointerdown = event => {
  if (!event.isPrimary || event.button || event.target.closest('.steps, #enter')) return;
  drag = { x: event.clientX, y: event.clientY, start: walk, moved: false };
};
gallery.onpointermove = event => {
  if (!drag || !event.isPrimary || !event.buttons) return;
  const dx = drag.x - event.clientX, dy = drag.y - event.clientY;
  if (!drag.moved && Math.hypot(dx, dy) < 5) return;
  drag.moved = true;
  gallery.setPointerCapture(event.pointerId);
  gallery.classList.add('dragging');
  if (focus) return stepBack();
  destination = drag.start + (Math.abs(dx) > Math.abs(dy) ? dx : dy) / Math.min(940, width * 1.15);
  animate();
};
gallery.onpointerup = gallery.onpointercancel = () => {
  gallery.classList.remove('dragging');
  drag = null;
};
gallery.onclick = event => {
  if (!event.target.closest('button')) stepBack();
};

function openPrint(i, source) {
  const [title, artist, year, text] = prints[i];
  $('#detail .art').style.setProperty('--pos', artPosition(i));
  $('#detail h2').textContent = title;
  $('#detail i').textContent = artist;
  $('#detail p').textContent = text;
  $('#detail .micro').textContent = `Citrus Season  /  0${i + 1}  ·  ${year}`;
  const from = source?.getBoundingClientRect();
  detail.showModal();
  if (from && !reducedMotion.matches) {
    const print = $('#detail .print');
    const to = print.getBoundingClientRect();
    print.animate([
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width})` },
      { transform: 'none' }
    ], { duration: 480, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
}

prints.forEach((_, i) => {
  const item = document.createElement('button');
  item.style.setProperty('--pos', artPosition(i));
  item.innerHTML = `<span class="art"></span>${label(i)}`;
  item.onclick = () => openPrint(i);
  $('#grid').append(item);
});

function listView(show) {
  gallery.hidden = show;
  collection.hidden = !show;
  $('#showGallery').setAttribute('aria-pressed', !show);
  $('#showList').setAttribute('aria-pressed', show);
  if (!show) {
    search.value = '';
    filter();
    resize();
  }
}

function filter() {
  const query = search.value.trim().toLowerCase();
  for (const button of $('#grid').children) button.hidden = !button.textContent.toLowerCase().includes(query);
  $('#empty').hidden = !!$('#grid button:not([hidden])');
}
search.oninput = () => { listView(true); filter(); };
$('#showGallery').onclick = () => listView(false);
$('#showList').onclick = $('#index').onclick = $('#enter').onclick = () => listView(true);
$('#home').onclick = () => {
  focus = null;
  retreat = false;
  walk = destination = entrance();
  approach = 0;
  gallery.classList.remove('focused');
  listView(false);
};
$('#info').onclick = () => $('#about').showModal();
for (const button of document.querySelectorAll('.close, .return')) {
  button.onclick = () => button.closest('dialog').close();
}
$('#fullscreen').hidden = !document.fullscreenEnabled;
$('#fullscreen').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

window.onkeydown = event => {
  if ($('dialog[open]')) return;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    search.focus();
    return;
  }
  if (event.key === 'Escape') {
    search.blur();
    if (gallery.hidden) listView(false);
    else stepBack();
  }
  if (event.target === search || gallery.hidden) return;
  if (['ArrowRight', 'ArrowDown'].includes(event.key)) move(.1766);
  if (['ArrowLeft', 'ArrowUp'].includes(event.key)) move(-.1766);
};
window.onresize = resize;
resize();
document.fonts.ready.then(resize);
