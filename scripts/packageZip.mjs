/**
 * Packages the built Chrome extension (`dist/`) into `releases/ghost-tab-extension.zip`
 * with `manifest.json` at the archive root so users can unzip and Load unpacked directly.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, 'dist');
const RELEASES_DIR = path.join(ROOT, 'releases');
const ZIP_PATH = path.join(RELEASES_DIR, 'ghost-tab-extension.zip');

if (!fs.existsSync(path.join(DIST_DIR, 'manifest.json'))) {
  throw new Error('dist/manifest.json missing — run npm run build before packaging zip.');
}

fs.mkdirSync(RELEASES_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) {
  fs.unlinkSync(ZIP_PATH);
}

const pyScript = `
import os, zipfile
dist_dir = r'${DIST_DIR.replace(/\\/g, '\\\\')}'
zip_path = r'${ZIP_PATH.replace(/\\/g, '\\\\')}'
with zipfile.ZipFile(zip_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for root, _, files in os.walk(dist_dir):
        for fn in sorted(files):
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, dist_dir).replace(os.sep, '/')
            zf.write(full, rel)
print('Packaged:', zip_path)
`;

execFileSync('python', ['-c', pyScript], { stdio: 'inherit' });
const stat = fs.statSync(ZIP_PATH);
console.log(`ZIP size: ${(stat.size / 1024).toFixed(1)} KB`);
