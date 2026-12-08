const { test, expect } = require('@playwright/test');

const PHONE = new Set(['iphone', 'iphone-landscape', 'ipad']);

function query(project) {
  const mobile = PHONE.has(project) ? '1' : '0';
  return `/?mobile=${mobile}&q=low&nosw&noovw&webgl=1&nocampus&nolb`;
}

/** Boot the static game and dismiss the loader once the title card is up. */
async function boot(page, project) {
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.goto(query(project));
  await page.waitForFunction(() => {
    const s = document.getElementById('gpLdS');
    return window.GP && document.querySelector('#att.on') && s && /Ready/.test(s.textContent);
  }, null, { timeout: 90000 });
  // Tap the ready loader immediately, before its own 3s auto-dismiss. The tap must not start the mission.
  if (await page.locator('#gpLd').count()) {
    await page.locator('#gpLd').click({ force: true, position: { x: 30, y: 40 }, timeout: 8000 }).catch(() => {});
  }
  await page.waitForTimeout(250);
  const mode = await page.evaluate(() => window.GP.state().mode);
  if (mode !== 'attract') throw new Error('dismissing the loader started the mission (' + mode + ')');
  await page.waitForFunction(() => !document.getElementById('gpLd'), null, { timeout: 5000 }).catch(() => {});
  return errors;
}

async function startMission(page) {
  await page.evaluate(() => {
    const att = document.getElementById('att');
    att.dispatchEvent(new PointerEvent('pointerdown', {
      bubbles: true, cancelable: true, pointerType: 'mouse', clientX: 30, clientY: 30, pointerId: 1,
    }));
  });
  await page.waitForFunction(() => {
    const m = window.GP.state().mode;
    return m === 'brief' || m === 'play';
  });
  await page.evaluate(() => {
    if (window.GP.state().mode === 'brief') {
      document.getElementById('brief').dispatchEvent(new PointerEvent('pointerdown', {
        bubbles: true, cancelable: true, pointerType: 'mouse', clientX: 40, clientY: 40, pointerId: 1,
      }));
    }
  });
  await page.waitForFunction(() => window.GP.state().mode === 'play');
}

async function scanOne(page) {
  const id = await page.evaluate(() => {
    const p = window.GP.PROBS.find((x) => !x.thermal && !x.done);
    return p && p.id;
  });
  expect(id).toBeTruthy();
  await page.evaluate((pid) => window.GP.teleport(pid, 8), id);
  await page.waitForFunction(() => {
    const s = window.GP.state();
    return s.target && s.target.ok && !s.paused;
  });
  const before = await page.evaluate(() => window.GP.state());
  await page.evaluate(() => document.getElementById('scanBtn').click());
  await page.waitForFunction(() => window.GP15.hold === true);
  return before;
}

test.describe('player flow', () => {
  test('title card boots without console errors and primary controls fit', async ({ page }, info) => {
    const errors = await boot(page, info.project.name);
    const noise = errors.filter((e) => !/WebGL|GPU|context lost|GL_/i.test(e));
    expect(noise, noise.join('\n')).toEqual([]);

    const audit = await page.evaluate(() => {
      const view = document.querySelector('#gp').getBoundingClientRect();
      const nodes = [...document.querySelectorAll('#gp button, #att .big, #gp9pick, #attTop, #exploreBtn, #qBtn, #fsBtn, #mute')]
        .filter((el) => {
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 2 && r.height > 2;
        });
      const boxes = nodes.map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id || el.className.toString().slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height };
      });
      const overlaps = [];
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i], b = boxes[j];
          // TAP TO FLY is a full-bleed line; its box crosses the corner controls without covering their glyphs.
          if (a.id === 'big' || b.id === 'big' || a.id === 'hand' || b.id === 'hand') continue;
          const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          if (w > 8 && h > 8) overlaps.push([a.id, b.id, Math.round(w), Math.round(h)]);
        }
      }
      // The title pulse scales the full-bleed line a few pixels past the edges. Ignore that.
      const off = boxes.filter((b) => b.id !== 'big' && (b.x < -1 || b.y < -1 || b.x + b.w > view.width + 2 || b.y + b.h > view.height + 2))
        .map((b) => b.id);
      const small = boxes
        .filter((b) => /Btn|pick|explore|mute|fs/i.test(b.id) && (b.w < 44 || b.h < 44))
        .map((b) => `${b.id} ${Math.round(b.w)}x${Math.round(b.h)}`);
      return { overlaps, off, small, view: { w: view.width, h: view.height } };
    });
    expect(audit.overlaps, JSON.stringify(audit)).toEqual([]);
    expect(audit.off, JSON.stringify(audit)).toEqual([]);
    // The quality chip and camera button stay compact on purpose in some layouts; full-screen, mute, tour and explore should clear 44px.
    const tiny = audit.small.filter((s) => !/^qBtn|^camBtn/.test(s));
    expect(tiny, JSON.stringify(audit.small)).toEqual([]);
  });

  test('Enter starts from the title card, scan freezes input, Continue resumes the timer', async ({ page }, info) => {
    await boot(page, info.project.name);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => {
      const m = window.GP.state().mode;
      return m === 'brief' || m === 'play';
    });
    await page.evaluate(() => {
      if (window.GP.state().mode === 'brief') {
        document.getElementById('brief').dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true, cancelable: true, pointerType: 'mouse', clientX: 40, clientY: 40, pointerId: 1,
        }));
      }
    });
    await page.waitForFunction(() => window.GP.state().mode === 'play');

    const defaults = await page.evaluate(() => ({ max: window.GP15.MAX, ready: window.GP15.READY }));
    expect(defaults).toEqual({ max: 3000, ready: 1000 });
    await page.evaluate(() => { window.GP15.MAX = 8000; window.GP15.READY = 200; });

    const before = await scanOne(page);
    const frozen = await page.evaluate(() => window.GP.state());
    expect(frozen.paused).toBe(true);
    expect(frozen.found).toContain(before.target.id);
    await page.waitForTimeout(280);
    const still = await page.evaluate(() => window.GP.state());
    expect(still.time).toBeCloseTo(frozen.time, 1);
    expect(still.found.length).toBe(frozen.found.length);
    expect(still.paused).toBe(true);

    await page.keyboard.press('Space');
    await page.keyboard.press('KeyT');
    await page.keyboard.press('KeyC');
    const afterKeys = await page.evaluate(() => window.GP.state());
    expect(afterKeys.found.length).toBe(frozen.found.length);
    expect(afterKeys.score).toBe(frozen.score);
    expect(afterKeys.thermal).toBe(0);
    expect(afterKeys.paused).toBe(true);

    const cont = page.locator('#gp15c');
    await expect(cont).toBeEnabled();
    const box = await cont.boundingBox();
    const view = page.viewportSize();
    expect(box).toBeTruthy();
    expect(box.y).toBeGreaterThanOrEqual(-2);
    expect(box.y + box.height).toBeLessThanOrEqual(view.height + 2);
    const minH = await cont.evaluate((el) => parseFloat(getComputedStyle(el).minHeight));
    expect(minH).toBeGreaterThanOrEqual(44);

    await cont.click();
    await page.waitForFunction(() => window.GP15.hold === false);
    const resumed = await page.evaluate(() => window.GP.state().time);
    await page.waitForTimeout(400);
    const later = await page.evaluate(() => window.GP.state().time);
    expect(later).toBeLessThan(resumed - 0.15);
  });

  test('a hidden tab does not spend the reading pause', async ({ page }, info) => {
    await boot(page, info.project.name);
    await startMission(page);
    await page.evaluate(() => {
      window.GP15.MAX = 5000;
      window.GP15.READY = 400;
      window.GP15.begin('scan');
      window.GP15.forceHide = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForTimeout(1200);
    const hiddenInfo = await page.evaluate(() => window.GP15.info());
    expect(hiddenInfo.hold).toBe(true);
    expect(hiddenInfo.el).toBeLessThan(500);
    await page.evaluate(() => {
      window.GP15.forceHide = false;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.waitForFunction(() => window.GP15.info().ready === true);
    await page.evaluate(() => document.getElementById('gp15c').click());
    await page.waitForFunction(() => !window.GP15.hold);
    const part = await page.evaluate(() => window.GP15.dpart());
    expect(part.pc).toBe(1);
    expect(part.pz).toBeGreaterThan(400);
    expect(part.pz).toBeLessThan(2500);
  });

  test('rotating during the pause keeps Continue on screen', async ({ page }, info) => {
    await boot(page, info.project.name);
    await startMission(page);
    await page.evaluate(() => { window.GP15.MAX = 8000; window.GP15.begin('scan'); });
    await page.waitForFunction(() => window.GP15.hold);
    const size = page.viewportSize();
    await page.setViewportSize({ width: size.height, height: size.width });
    await page.waitForTimeout(400);
    const box = await page.locator('#gp15').boundingBox();
    const next = page.viewportSize();
    expect(box.y).toBeGreaterThanOrEqual(-1);
    expect(box.y + box.height).toBeLessThanOrEqual(next.height + 1);
    expect(box.x).toBeGreaterThanOrEqual(-1);
    expect(box.x + box.width).toBeLessThanOrEqual(next.width + 1);
  });

  test('explore page scrolls and the scroll lock clears on the way back', async ({ page }, info) => {
    await boot(page, info.project.name);
    await page.locator('#exploreBtn').click();
    await page.waitForFunction(() => document.documentElement.classList.contains('gpx') && document.body.classList.contains('explore'));
    const overflow = await page.evaluate(() => getComputedStyle(document.documentElement).overflowY);
    expect(overflow).toBe('auto');
    const scrolled = await page.evaluate(() => {
      const sc = document.scrollingElement;
      sc.style.setProperty('scroll-behavior', 'auto', 'important');
      sc.scrollTop = 800;
      return sc.scrollTop;
    });
    expect(scrolled).toBeGreaterThan(40);
    await page.locator('#playFab').click();
    await page.waitForFunction(() => !document.documentElement.classList.contains('gpx') && !document.body.classList.contains('explore'));
    await page.waitForFunction(() => {
      const m = window.GP.state().mode;
      return m === 'brief' || m === 'play';
    });
  });

  test('end screen accepts keyboard initials and Fly again clears the pause', async ({ page }, info) => {
    await boot(page, info.project.name);
    await startMission(page);
    await page.evaluate(() => { window.GP15.MAX = 600; window.GP15.READY = 150; });
    await scanOne(page);
    await page.waitForFunction(() => !window.GP15.hold, null, { timeout: 5000 });
    const paused = await page.evaluate(() => window.GP15.dpart());
    expect(paused.pc).toBe(1);
    await page.evaluate(() => {
      const x = window.GP.dcX();
      window.GP.goTo(x - 50, 24, 0, 0);
    });
    await page.waitForFunction(() => window.GP.state().mode === 'end');
    await page.waitForSelector('.gp11ini');
    await page.keyboard.press('KeyA');
    await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyC');
    await expect(page.locator('.gp11ini')).toContainText('A');
    await expect(page.locator('.gp11ini')).toContainText('B');
    await expect(page.locator('.gp11ini')).toContainText('C');
    const save = page.locator('.gp11kb button.save');
    await expect(save).toBeEnabled();
    const saveBox = await save.boundingBox();
    expect(saveBox.height).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => !document.querySelector('.gp11kb'));
    await expect(page.locator('.gp11rk')).toContainText("You're");

    const again = page.locator('#againBtn');
    await again.click();
    await page.waitForFunction(() => {
      const m = window.GP.state().mode;
      return m === 'brief' || m === 'play';
    });
    const cleared = await page.evaluate(() => window.GP15.dpart());
    expect(cleared).toEqual({ pc: 0, pz: 0 });
  });

  test('blocked initials are rejected and Escape closes Top Pilots', async ({ page }, info) => {
    await boot(page, info.project.name);
    await page.locator('#attTop').click();
    await expect(page.locator('#gp11modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#gp11modal')).toBeHidden();

    await startMission(page);
    await page.evaluate(() => {
      const x = window.GP.dcX();
      window.GP.goTo(x - 50, 24, 0, 0);
    });
    await page.waitForFunction(() => window.GP.state().mode === 'end');
    await page.waitForSelector('.gp11ini');
    await page.keyboard.press('KeyA');
    await page.keyboard.press('KeyS');
    await page.keyboard.press('KeyS');
    await page.keyboard.press('Enter');
    await expect(page.locator('.gp11msg')).toContainText('different letters');
    await expect(page.locator('.gp11kb')).toBeVisible();
  });

  test('reduced motion turns off the title-card pulse', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boot(page, info.project.name);
    const name = await page.evaluate(() => getComputedStyle(document.querySelector('#att .big')).animationName);
    expect(name).toBe('none');
  });

  test('backgrounding suspends game audio', async ({ page }, info) => {
    await boot(page, info.project.name);
    await startMission(page);
    const heard = await page.evaluate(() => {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ac = new Ctx();
      window.__gpAC = ac;
      return ac.state;
    });
    if (heard === 'suspended') await page.evaluate(() => window.__gpAC.resume()).catch(() => {});
    // The unlock wrapper suspends every context it created while the document is hidden.
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
    }).catch(() => {});
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => window.__gpAC.state);
    // Headless WebKit may already be suspended; a running context must not keep playing in the background.
    if (heard === 'running') expect(after).toBe('suspended');
  });
});
