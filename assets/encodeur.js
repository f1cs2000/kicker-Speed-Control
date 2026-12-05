const demo = document.querySelector('.max-rpm-demo');

if (demo) {
  initializeMaxRpmDemo(demo);
}

async function initializeMaxRpmDemo(demo) {
  const canvas = demo.querySelector('canvas');
  const screen = canvas.getContext('2d');
  if (!screen) return;

  const snapshot = demo.querySelector('[data-lcd-snapshot]');
  const glyphs = demo.querySelector('[data-lcd-glyphs]');
  try {
    await Promise.all([snapshot.decode(), glyphs.decode()]);
  } catch {
    return;
  }

  const stage = demo.querySelector('.max-rpm-stage');
  const button = demo.querySelector('[data-playback]');
  const steps = [...demo.querySelectorAll('[data-step]')];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const startingAngle = 45.5;
  const maximumAngle = 90;
  const detents = [480, 830, 1180, 1530];
  const angleAfterTurn = startingAngle + detents.length * 0.5;
  const holdAt = 2300;
  const releaseAt = 5350;
  const duration = 7450;
  const glyphWidth = 22;
  const glyphHeight = 28;
  let elapsed = 0;
  let lastFrame = 0;
  let frameId = null;
  let lastAngle = null;
  let lastPhase = '';

  function drawScreen(angle) {
    const displayedAngle = angle.toFixed(1);
    if (displayedAngle === lastAngle) return;
    lastAngle = displayedAngle;

    screen.drawImage(snapshot, 0, 0, canvas.width, canvas.height);
    screen.fillStyle = '#000';
    screen.fillRect(10, 27, 98, glyphHeight);
    let column = 10;
    for (const char of displayedAngle) {
      const glyph = char === '.' ? 10 : Number(char);
      const advance = char === '.' ? 10 : glyphWidth;
      screen.drawImage(glyphs, glyph * glyphWidth, 0, advance, glyphHeight, column, 27, advance, glyphHeight);
      column += advance;
    }

    screen.fillRect(11, 105, 138, 12);
    screen.fillStyle = '#00ffff';
    screen.fillRect(11, 105, Math.round(138 * angle / maximumAngle), 12);
  }

  function moveAngle(from, to, time, travelTime) {
    if (motion.matches) return to;
    const fraction = Math.min(time / travelTime, 1);
    const smooth = fraction * fraction * (3 - 2 * fraction);
    return from + (to - from) * smooth;
  }

  function render(time) {
    let phase = 'turn';
    const clicks = detents.filter((mark) => time >= mark).length;
    let angle = startingAngle + clicks * 0.5;
    if (time >= releaseAt) {
      phase = 'release';
      angle = moveAngle(maximumAngle, startingAngle, time - releaseAt, 740);
    } else if (time >= holdAt) {
      phase = 'hold';
      angle = moveAngle(angleAfterTurn, maximumAngle, time - holdAt, 2100);
    }
    if (phase !== lastPhase) {
      lastPhase = phase;
      stage.dataset.phase = phase;
      for (const step of steps) {
        if (step.dataset.step === phase) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
      }
    }
    stage.style.setProperty('--cue-rotation', (motion.matches ? 0 : clicks * 12) + 'deg');
    drawScreen(angle);
  }

  function tick(now) {
    if (lastFrame) elapsed = Math.min(elapsed + now - lastFrame, duration);
    lastFrame = now;
    render(elapsed);
    if (elapsed < duration) {
      frameId = requestAnimationFrame(tick);
      return;
    }
    frameId = null;
    button.textContent = button.dataset.replay;
  }

  button.addEventListener('click', () => {
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
      button.textContent = button.dataset.resume;
      return;
    }
    if (elapsed >= duration) elapsed = 0;
    lastFrame = 0;
    button.textContent = button.dataset.pause;
    frameId = requestAnimationFrame(tick);
  });
  drawScreen(startingAngle);
  canvas.hidden = false;
  button.hidden = false;
  demo.querySelector('[data-slow-motion]').hidden = false;
}
