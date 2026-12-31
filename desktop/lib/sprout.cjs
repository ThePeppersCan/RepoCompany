'use strict';
const { execFile } = require('node:child_process');
const { lstat } = require('node:fs/promises');
const { win32: path } = require('node:path');
const { promisify } = require('node:util');

// A registered MSIX must start in its package context. Never run the alias,
// a development build or an arbitrary file from the user's profile directly.
const activate = String.raw`
$ErrorActionPreference = 'Stop'
$packages = @(Get-AppxPackage -Name 'RepoCompany.Sprout' -PackageTypeFilter Main)
if ($packages.Count -ne 1) { exit 1 }
$p = $packages[0]
if ($p.Name -cne 'RepoCompany.Sprout' -or $p.Architecture -ne 'X64' -or
    $p.Status -ne 'Ok' -or $p.IsDevelopmentMode -or $p.SignatureKind -notin 'Enterprise','Store' -or
    $p.PackageFamilyName -cnotmatch '^RepoCompany\.Sprout_[a-z0-9]{13}$') { exit 1 }
$manifest = (Get-AppxPackageManifest -Package $p.PackageFullName).Package
$app = @($manifest.Applications.Application)
if ($manifest.Properties.PublisherDisplayName -cne 'RepoCompany' -or $app.Count -ne 1 -or
    $app[0].Id -cne 'Sprout' -or $app[0].Executable -cne 'Sprout.exe' -or
    $app[0].EntryPoint -cne 'Windows.FullTrustApplication') { exit 1 }
$policy = Get-Content -LiteralPath (Join-Path $p.InstallLocation 'sprout-policy.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$signature = Get-AuthenticodeSignature -LiteralPath (Join-Path $p.InstallLocation 'Sprout.exe')
if ($policy.id -cne $p.Name -or $policy.publisher -cne $p.Publisher -or
    $policy.current -ne [string]$p.Version -or $signature.Status -ne 'Valid' -or
    !$signature.TimeStamperCertificate -or $signature.SignerCertificate.Subject -cne $p.Publisher) { exit 1 }
$sha = [Security.Cryptography.SHA256]::Create()
try { $pin = [BitConverter]::ToString($sha.ComputeHash($signature.SignerCertificate.RawData)).Replace('-','') }
finally { $sha.Dispose() }
if ($policy.signerSha256 -ine $pin) { exit 1 }
$apps = (New-Object -ComObject Shell.Application).Namespace('shell:AppsFolder')
$entry = $apps.ParseName($p.PackageFamilyName + '!Sprout')
if (!$entry) { exit 1 }
$entry.InvokeVerb()
[Console]::Write('opened')
`;

async function openSprout({ env = process.env, stat = lstat, run = promisify(execFile) } = {}) {
  const local = env.LOCALAPPDATA;
  if (!local || !path.isAbsolute(local)) return false;
  try {
    // Use the same two install markers as the Sprout switcher. An App
    // Execution Alias is a reparse point, so do not follow it during lookup.
    const candidates = [
      path.join(local, 'Microsoft', 'WindowsApps', 'Sprout.exe'),
      path.join(local, 'RepoCompany', 'Sprout', 'Application', 'Sprout.exe')
    ];
    const found = await Promise.all(candidates.map(file => stat(file).catch(() => null)));
    if (!found.some(Boolean)) return false;
    const system = path.join(env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0');
    const { stdout } = await run(path.join(system, 'powershell.exe'),
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', activate], {
        windowsHide: true, shell: false, timeout: 8000, maxBuffer: 16384, cwd: system,
        env: { ...env, PSModulePath: path.join(system, 'Modules') }
      });
    return stdout.trim() === 'opened';
  } catch { return false; }
}

module.exports = { openSprout };
