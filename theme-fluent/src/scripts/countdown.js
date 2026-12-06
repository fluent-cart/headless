/**
 * A promotion's countdown: updates each minute and removes the section at
 * `data-ends-at`. The build leaves it out when the end has already passed.
 */
export function startCountdown(section, now = () => Date.now()) {
  if (!section || section.tfStarted) {
    return;
  }
  section.tfStarted = true;
  const end = Date.parse(section.getAttribute('data-ends-at') || '');
  const cells = ['days', 'hours', 'minutes'].map((unit) => section.querySelector(`[data-unit="${unit}"]`));
  const tick = () => {
    const left = end - now();
    if (!(left > 0)) {
      clearInterval(section.tfTimer);
      section.remove();
      return;
    }
    const values = [Math.floor(left / 864e5), Math.floor(left / 36e5) % 24, Math.floor(left / 6e4) % 60];
    cells.forEach((cell, index) => {
      if (cell) {
        cell.textContent = String(values[index]).padStart(2, '0');
      }
    });
  };
  tick();
  section.tfTimer = setInterval(tick, 60000);
}
