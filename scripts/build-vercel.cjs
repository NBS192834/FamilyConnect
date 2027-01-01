'use strict';

const fs = require('node:fs');
const { spawnSync } = require('node:child_process');

const branch = process.env.VERCEL_GIT_COMMIT_REF;

if (process.env.VERCEL === '1' && !branch) {
  throw new Error('VERCEL_GIT_COMMIT_REF is required to select the Angular environment.');
}

let buildScript = 'build:dev';

if (branch === 'master') {
  buildScript = 'build:prod';
} else if (branch === 'preview') {
  buildScript = 'build:staging';
}

console.log(`Building FamilyConnect for branch "${branch ?? 'local'}" using ${buildScript}`);

// Use npm's JavaScript CLI instead of npm.cmd.
// This works on Windows and Linux.
const npmCli = process.env.npm_execpath;

if (!npmCli || !fs.existsSync(npmCli)) {
  throw new Error(`Unable to locate npm CLI. npm_execpath: ${npmCli ?? 'not set'}`);
}

const result = spawnSync(process.execPath, [npmCli, 'run', buildScript], {
  stdio: 'inherit',
  windowsHide: true,
});

if (result.error) {
  console.error('Build process failed:', result.error);
  process.exit(1);
}

if (result.signal) {
  console.error(`Build process terminated by ${result.signal}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
