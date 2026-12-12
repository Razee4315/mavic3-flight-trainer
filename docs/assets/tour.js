// The first photo is the only one needed at startup.
const cover = document.querySelector('#cover-photo');
const directory = new URL('.', cover.src);
const copy = document.querySelector('.flight-copy');
const title = copy.querySelector('h1');
const description = copy.querySelector('p');
const startLink = new URL(copy.querySelector('a').href);
const slides = [
  ['mavic', title.innerHTML, description.textContent],
  ['controller', 'Get to know<br>the RC-N1.', 'Watch the virtual sticks and switches respond as you practice with a keyboard, gamepad, or touch.'],
  ['pilot', 'Fly at your<br>own pace.', 'Practice turns, change the wind, and frame a shot from the air in free flight.']
];
const images = [cover];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const play = document.querySelector('#play-slides');
let current = 0, timer, playing = !motion.matches, inView = true;
function schedule() {
  clearTimeout(timer);
  if (playing && inView && !document.hidden) timer = setTimeout(() => changeSlide(1), 4200);
}
function setPlayback(on) {
  playing = on;
  play.hidden = false;
  play.setAttribute('aria-label', on ? 'Pause slideshow' : 'Play slideshow');
  play.querySelector('path').setAttribute('d', on ? 'M6 5h4v14H6zm8 0h4v14h-4z' : 'M6 4l13 8-13 8z');
  copy.setAttribute('aria-live', on ? 'off' : 'polite');
  schedule();
}
// Decode the next photos in advance so the outgoing image never flashes blank.
function prepare(index) {
  if (!images[index]) {
    const image = new Image();
    image.src = new URL(slides[index][0] + '.webp', directory);
    images[index] = image;
  }
  return images[index];
}
cover.decode().catch(() => {}).then(() => { prepare(1); prepare(2); });
let visible = cover;
async function changeSlide(delta) {
  current = (current + delta + slides.length) % slides.length;
  const index = current, image = prepare(index);
  schedule();
  try { await image.decode(); } catch { return; }
  if (index !== current || image === visible) return;
  const [, text, detail] = slides[index];
  const old = visible;
  visible = image;
  old.removeAttribute('id');
  image.id = 'cover-photo';
  image.alt = '';
  old.parentElement.append(image);
  if (!motion.matches) {
    const fade = image.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});
    fade.onfinish = () => { if (old !== visible) old.remove(); };
  } else old.remove();
  title.innerHTML = text;
  description.textContent = detail;
  const start = copy.querySelector('a');
  startLink.searchParams.set('fly', index === 2 ? 'free' : 'coach');
  start.href = startLink;
  start.lastChild.textContent = index === 2 ? 'Free flight' : 'Start flying';
  document.querySelector('#slide-num').textContent = '0' + (index + 1);
  document.querySelector('.track i').style.transform = 'translateX(' + (100 * index) + '%)';
}
setPlayback(playing);
play.onclick = () => setPlayback(!playing);
motion.onchange = () => setPlayback(!motion.matches);
document.addEventListener('visibilitychange',schedule);
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; schedule(); }).observe(cover.parentElement);
document.querySelector('#previous').onclick = () => changeSlide(-1);
document.querySelector('#next').onclick = () => changeSlide(1);
const previews = document.querySelectorAll('.views button');
for (const button of previews) {
  button.onclick = () => {
    for (const item of previews) item.setAttribute('aria-pressed', item === button);
    const image = document.querySelector('#tour-image');
    image.src = new URL(button.dataset.image + '.webp', directory);
    image.alt = button.textContent + ' in the simulator';
  };
}
