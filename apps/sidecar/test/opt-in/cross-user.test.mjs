import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// IPC-06, GOV-14: a caller running as another OS user. Opt-in, so npm test never loads it: CI's
// Linux and macOS cells create a second local user, name it in JEVRIS_TEST_OTHER_USER
// (passwordless sudo) and run this file; apps/sidecar/scripts/threat-model-suite.mjs runs it too.
// On Windows the user is a second local account, and JEVRIS_TEST_OTHER_PASSWORD holds its
// password (environment only, never argv): the probe is a process started with that logon.
// Run by hand: JEVRIS_TEST_OTHER_USER=<user> node scripts/test.mjs --no-build apps/sidecar/test/opt-in/cross-user.test.mjs

const { startDaemon } = await import('../../dist/index.js');
const { runtimeFiles } = await import('../../dist/protocol.js');

const windows = process.platform === 'win32';
const otherUser = process.env.JEVRIS_TEST_OTHER_USER ?? '';
const otherPassword = process.env.JEVRIS_TEST_OTHER_PASSWORD ?? '';
delete process.env.JEVRIS_TEST_OTHER_PASSWORD;

/**
 * Windows: runs `script` with node as the other account and returns its stdout. The logon is
 * .NET's (CreateProcessWithLogonW); the script goes through stdin, because that call caps the
 * command line at 1024 characters and the other account cannot resolve a path under this profile.
 */
async function runAsOtherWindowsUser(script) {
  const { spawnSync } = await import('node:child_process');
  const launcher = `
    $ErrorActionPreference = 'Stop'
    # Progress records fill stderr as CLIXML and bury the reason a launch failed.
    $ProgressPreference = 'SilentlyContinue'
    trap { [Console]::Error.WriteLine("launcher: " + $_.Exception.Message); exit 1 }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $env:JEVRIS_PROBE_NODE
    $psi.Arguments = '-'
    $psi.UseShellExecute = $false
    $psi.LoadUserProfile = $true
    $psi.RedirectStandardInput = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.WorkingDirectory = $env:SystemRoot
    $psi.Domain = $env:COMPUTERNAME
    $psi.UserName = $env:JEVRIS_PROBE_USER
    $psi.Password = ConvertTo-SecureString $env:JEVRIS_PROBE_PASSWORD -AsPlainText -Force
    foreach ($name in 'JEVRIS_PROBE_PASSWORD', 'NODE_OPTIONS') { $psi.EnvironmentVariables.Remove($name) }
    $source = [Console]::In.ReadToEnd()
    $p = [System.Diagnostics.Process]::Start($psi)
    $p.StandardInput.Write($source)
    $p.StandardInput.Close()
    $err = $p.StandardError.ReadToEndAsync()
    $out = $p.StandardOutput.ReadToEnd()
    if (-not $p.WaitForExit(30000)) { $p.Kill(); throw 'the probe did not finish' }
    [Console]::Out.Write($out)
    [Console]::Error.Write($err.Result)
    exit $p.ExitCode
  `;
  const env = { ...process.env, JEVRIS_PROBE_NODE: process.execPath, JEVRIS_PROBE_USER: otherUser, JEVRIS_PROBE_PASSWORD: otherPassword };
  const shell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  const ran = spawnSync(shell, ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(launcher, 'utf16le').toString('base64')], { input: script, env, encoding: 'utf8', timeout: 60_000 });
  assert.equal(ran.status, 0, ran.stderr);
  return ran.stdout;
}

function tempHome() {
  return realpathSync(mkdtempSync(join(tmpdir(), 'jvx-')));
}

test('a caller running as another OS user can neither connect to the sidecar nor read its keys or endpoint (IPC-06, GOV-14)', async () => {
  assert.ok(otherUser.length > 0, 'set JEVRIS_TEST_OTHER_USER to a second local user (POSIX: one this user can sudo to without a password)');
  if (windows) assert.ok(otherPassword.length > 0, 'set JEVRIS_TEST_OTHER_PASSWORD to the password of the second local user (IPC-07)');
  const { spawnSync } = await import('node:child_process');
  const home = tempHome();
  const started = await startDaemon({ home, packageOps: false, idleMs: 0, store: false, log: () => undefined });
  assert.equal(started.ok, true, started.ok ? '' : started.message);
  try {
    const files = runtimeFiles({ home });
    const endpoint = JSON.parse(readFileSync(files.endpoint, 'utf8')).endpoint;
    // Windows: the pipe starts with the default DACL and is narrowed just after listen.
    for (let waited = 0; started.daemon.pipeAcl === 'pending' && waited < 30_000; waited += 100) await new Promise((done) => setTimeout(done, 100));
    assert.equal(started.daemon.pipeAcl, windows ? 'owner-only' : 'not-applicable');
    // Windows control: a file everyone may read, under the same temp folder. The other account
    // must read it, so a refusal below comes from the ACLs and not from a probe that reached nothing.
    const control = join(home, 'control');
    if (windows) {
      writeFileSync(control, 'control');
      const granted = spawnSync('icacls.exe', [control, '/grant', '*S-1-1-0:R', '/q'], { encoding: 'utf8' });
      assert.equal(granted.status, 0, granted.stdout);
    }
    const probe = `
      const fs = require('node:fs');
      const net = require('node:net');
      const out = { user: require('node:os').userInfo().username };
      try { fs.readFileSync(${JSON.stringify(control)}); out.control = 'read'; } catch (e) { out.control = e.code; }
      for (const [name, path] of Object.entries(${JSON.stringify({ key: files.key('cli'), hook: files.key('hook'), mcp: files.key('mcp'), endpoint: files.endpoint })})) {
        try { fs.readFileSync(path); out[name] = 'read'; } catch (e) { out[name] = e.code; }
      }
      const socket = net.connect(${JSON.stringify(endpoint)});
      socket.on('connect', () => { out.connect = 'connected'; socket.destroy(); console.log(JSON.stringify(out)); });
      socket.on('error', (e) => { out.connect = e.code; console.log(JSON.stringify(out)); });
    `;
    let stdout;
    if (windows) {
      stdout = await runAsOtherWindowsUser(probe);
    } else {
      const ran = spawnSync('sudo', ['-n', '-u', otherUser, process.execPath, '-e', probe], { encoding: 'utf8', timeout: 30_000, cwd: '/' });
      assert.equal(ran.status, 0, ran.stderr);
      stdout = ran.stdout;
    }
    const seen = JSON.parse(stdout.trim());
    assert.equal(seen.user.toLowerCase(), otherUser.toLowerCase(), 'the probe did not run as the other user');
    for (const name of ['key', 'hook', 'mcp', 'endpoint']) assert.notEqual(seen[name], 'read', `another user read the ${name} file`);
    assert.notEqual(seen.connect, 'connected', 'another user connected to the sidecar socket');
    if (windows) {
      assert.equal(seen.control, 'read', 'the other user could not read the control file, so the refusals prove nothing');
      // Refused, not merely missing.
      for (const name of ['key', 'hook', 'mcp', 'endpoint', 'connect']) assert.ok(['EPERM', 'EACCES'].includes(seen[name]), `${name}: ${seen[name]}`);
    }
  } finally {
    await started.daemon.stop('test');
    rmSync(home, { recursive: true, force: true });
  }
});
