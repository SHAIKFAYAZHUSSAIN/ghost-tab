/**
 * Ghost Tab — Real Chrome MV3 Extension E2E Test (Playwright)
 * Tests the built `dist/` bundle inside a real browser persistent context using
 * an offline local HTTP fixture server (zero external network required).
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function startLocalFixtureServer() {
  const pages = {
    '/python-docs': {
      title: '9. Classes — Python 3.13 Documentation',
      body: '<h1>Python Classes Tutorial</h1><p>Object oriented programming in Python.</p>'
    },
    '/python-so': {
      title: 'Understanding Python super() inheritance - Stack Overflow',
      body: '<h1>Python super()</h1><p>Classes and inheritance in Python 3.</p>'
    },
    '/os-lab': {
      title: 'CS401 POSIX Threads Deadlock Lab Assignment',
      body: '<h1>Operating Systems Lab 3</h1><p>Mutex locks and deadlock avoidance.</p>'
    },
    '/os-wiki': {
      title: 'Deadlock Synchronization Mutual Exclusion - Reference',
      body: '<h1>Deadlock</h1><p>Four Coffman conditions for deadlock.</p>'
    },
    '/weather-orphan': {
      title: 'Local Weather Forecast Today',
      body: '<h1>Sunny 22C</h1>'
    }
  };

  const server = http.createServer((req, res) => {
    const info = pages[req.url] || { title: 'Test Page', body: '<p>Fixture</p>' };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><head><title>${info.title}</title></head><body>${info.body}</body></html>`);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function run() {
  assert.ok(fs.existsSync(path.join(DIST_DIR, 'manifest.json')), 'dist/manifest.json missing — run npm run build first');

  const { server, baseUrl } = await startLocalFixtureServer();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghost-tab-e2e-'));
  let context = null;

  try {
    const useSystemChrome = fs.existsSync(CHROME_PATH);
    const launchOpts = {
      headless: false,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: useSystemChrome
        ? [
            '--enable-unsafe-extension-debugging',
            '--no-first-run',
            '--no-default-browser-check'
          ]
        : [
            `--disable-extensions-except=${DIST_DIR}`,
            `--load-extension=${DIST_DIR}`,
            '--no-first-run',
            '--no-default-browser-check'
          ]
    };

    if (useSystemChrome) {
      launchOpts.executablePath = CHROME_PATH;
    } else {
      launchOpts.channel = 'chromium';
    }

    context = await chromium.launchPersistentContext(userDataDir, launchOpts);

    let extensionId;
    if (useSystemChrome) {
      const browserSession = await context.browser().newBrowserCDPSession();
      const loaded = await browserSession.send('Extensions.loadUnpacked', { path: DIST_DIR });
      console.log('Loaded unpacked via CDP Extensions.loadUnpacked:', loaded);
      extensionId = loaded.id;
    } else {
      let [serviceWorker] = context.serviceWorkers();
      if (!serviceWorker) {
        serviceWorker = await context.waitForEvent('serviceworker', { timeout: 15000 });
      }
      const swUrl = serviceWorker.url();
      const match = swUrl.match(/chrome-extension:\/\/([^/]+)/);
      assert.ok(match, `Could not parse extensionId from ${swUrl}`);
      extensionId = match[1];
    }
    assert.ok(extensionId, 'Failed to obtain extensionId');
    console.log(`Loaded Ghost Tab extension ID: ${extensionId}`);

    // Open extension side panel first briefly to ensure service worker is awake and listening
    const wakePage = await context.newPage();
    await wakePage.goto(`chrome-extension://${extensionId}/src/sidepanel/index.html`);
    await wakePage.waitForSelector('h1:has-text("Ghost Tab")', { timeout: 10000 });
    await wakePage.close();

    // Open offline fixture tabs and simulate interleaved switching
    const py1 = await context.newPage();
    await py1.goto(`${baseUrl}/python-docs`);
    const py2 = await context.newPage();
    await py2.goto(`${baseUrl}/python-so`);

    const os1 = await context.newPage();
    await os1.goto(`${baseUrl}/os-lab`);
    const os2 = await context.newPage();
    await os2.goto(`${baseUrl}/os-wiki`);

    // Interleaved focus switches with brief dwell (>2.5s for core task edges)
    const sequence = [py1, py2, py1, py2, os1, os2, os1, os2];
    for (const p of sequence) {
      await p.bringToFront();
      await p.waitForTimeout(2600);
    }

    // Open Ghost Tab Side Panel UI directly
    const panel = await context.newPage();
    const pageErrors = [];
    panel.on('pageerror', (err) => pageErrors.push(err.message));
    panel.on('console', (msg) => {
      if (msg.type() === 'error') pageErrors.push(msg.text());
    });
    await panel.goto(`chrome-extension://${extensionId}/src/sidepanel/index.html`);
    await panel.waitForSelector('h1:has-text("Ghost Tab")', { timeout: 10000 });

    // Click refresh to ensure immediate recompute
    await panel.click('button[aria-label="Re-detect activities"]');
    await panel.waitForTimeout(800);

    // Expect Suggested Activities to render
    const sugCount = await panel.locator('.gt-suggestion-card').count();
    console.log(`Detected suggestion cards in Side Panel: ${sugCount}`);
    assert.ok(sugCount >= 1, 'Expected at least 1 suggested activity group from interleaved browsing');

    // Accept first suggestion -> navigates to Activity Details
    await panel.locator('.gt-suggestion-card button:has-text("Accept Group")').first().click();
    await panel.waitForSelector('#gt-mem-purpose', { timeout: 8000 });

    // Save Activity Memory (Purpose, Progress, Next Action, Notes)
    await panel.fill('#gt-mem-purpose', 'Finish Python OOP & classes review');
    await panel.fill('#gt-mem-progress', 'Reviewed class syntax and super()');
    await panel.fill('#gt-mem-next', 'Write inheritance unit tests');
    await panel.fill('#gt-mem-notes', 'Offline E2E verification note');
    await panel.click('button:has-text("Save Memory")');
    await panel.waitForSelector('button:has-text("Saved")', { timeout: 5000 });

    // Reload Side Panel to verify IndexedDB persistence
    await panel.reload();
    await panel.waitForSelector('.gt-activity-card', { timeout: 8000 });
    const cardText = await panel.locator('.gt-activity-card').first().innerText();
    assert.ok(cardText.includes('Finish Python OOP & classes review'), 'Saved purpose did not persist across reload');

    // Pause first activity, close one of its open tabs, and test Resume Activity deduplication
    const initialTabCount = context.pages().length;
    await panel.locator('.gt-activity-card button[aria-label^="Pause"]').first().click();
    await panel.waitForTimeout(400);

    await py2.close();
    await panel.waitForTimeout(400);

    await panel.locator('.gt-activity-card button:has-text("Resume Activity")').first().click();
    await panel.waitForSelector('.gt-toast:has-text("Resumed:")', { timeout: 8000 });
    const toastMsg = await panel.locator('.gt-toast').innerText();
    console.log(`Resume toast: ${toastMsg}`);
    assert.ok(toastMsg.includes('1 reused') && toastMsg.includes('1 restored'), `Expected 1 reused & 1 restored, got: ${toastMsg}`);
    assert.equal(context.pages().length, initialTabCount, 'Resume should restore missing tab without duplicating existing open tab');

    // Privacy test: Pause tracking, open orphan tab, verify not tracked, then wipe all data
    await panel.bringToFront();
    await panel.click('button[aria-label="Back to dashboard"]');
    await panel.click('button[aria-label="Privacy & Settings"]');
    await panel.waitForSelector('text=Privacy & Settings', { timeout: 5000 });
    await panel.click('button:has-text("Pause")');
    await panel.waitForSelector('text=Paused. No tab events are being recorded.', { timeout: 5000 });

    const orphan = await context.newPage();
    await orphan.goto(`${baseUrl}/weather-orphan`);
    await orphan.bringToFront();
    await orphan.waitForTimeout(800);

    // Return to dashboard and verify orphan tab was NOT recorded while paused
    await panel.bringToFront();
    await panel.click('button[aria-label="Back to dashboard"]');
    await panel.waitForSelector('h1:has-text("Ghost Tab")', { timeout: 5000 });
    const dashBody = await panel.locator('body').innerText();
    assert.ok(!dashBody.includes('Local Weather Forecast Today'), 'Orphan tab should not be recorded while tracking is paused');

    await panel.click('button[aria-label="Privacy & Settings"]');
    await panel.waitForSelector('text=Privacy & Settings', { timeout: 5000 });
    await panel.click('button:has-text("Delete All Stored Data")');
    await panel.click('button:has-text("Confirm Wipe")');
    await panel.waitForSelector('text=All local Ghost Tab data deleted', { timeout: 6000 });

    assert.equal(pageErrors.length, 0, `Uncaught page errors in Side Panel: ${pageErrors.join('; ')}`);
    console.log('ALL CHROME E2E CHECKS PASSED');
  } finally {
    if (context) await context.close().catch(() => {});
    server.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
