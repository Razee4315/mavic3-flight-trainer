// The first photo is the only one needed at startup.
const cover = document.querySelector('#cover-photo');
const directory = new URL('.', cover.src);
const copy = document.querySelector('.flight-copy');
const title = copy.querySelector('h1');
const description = copy.querySelector('p');
const slides = [
  ['mavic', title.innerHTML, description.textContent],
  ['controller', 'Get to know<br>the RC-N1.', 'Watch the virtual sticks and switches respond as you practice with a keyboard, gamepad, or touch.'],
  ['pilot', 'Fly at your<br>own pace.', 'Practice turns, change the wind, and frame a shot from the air in free flight.']
];
let current = 0;
function changeSlide(delta) {
  current = (current + delta + slides.length) % slides.length;
  const [photo, text, detail] = slides[current];
  cover.src = new URL(photo + '.webp', directory);
  title.innerHTML = text;
  description.textContent = detail;
  const start = copy.querySelector('a');
  start.href = 'app/?fly=' + (current === 2 ? 'free' : 'coach');
  start.lastChild.textContent = current === 2 ? 'Free flight' : 'Start flying';
  document.querySelector('#slide-num').textContent = '0' + (current + 1);
  document.querySelector('.track i').style.transform = 'translateX(' + (100 * current) + '%)';
}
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
