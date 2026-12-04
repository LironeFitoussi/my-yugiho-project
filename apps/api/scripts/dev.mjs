// Dev runner: recompiles on change (tsc --watch) and restarts the API when dist changes.
// A plain Node script instead of a shell `a & b`, because pnpm runs scripts with cmd.exe on
// Windows, where `&` runs the commands one after the other and the API never starts.
import { spawn } from 'node:child_process';

const children = [
  // tsc is tsc.cmd on Windows, which spawn only finds through a shell. Arguments are fixed.
  spawn('tsc', ['-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }),
  spawn(
    process.execPath,
    [
      '--env-file-if-exists=../../.env',
      '--watch-path=dist',
      '--watch-preserve-output',
      'dist/main.js',
    ],
    { stdio: 'inherit' },
  ),
];

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill();
  process.exitCode = code;
}

for (const child of children) child.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
