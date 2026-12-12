param(
  [Parameter(Mandatory)]
  [string]$OutputDirectory
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

function Get-Sha256Hex([string]$Path) {
  $stream = [IO.File]::OpenRead($Path)
  $algorithm = [Security.Cryptography.SHA256]::Create()
  try {
    [BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
  } finally {
    $algorithm.Dispose()
    $stream.Dispose()
  }
}

$root = Split-Path -Parent $PSScriptRoot
$config = Get-Content -LiteralPath (Join-Path $root 'app.config.json') -Encoding UTF8 -Raw | ConvertFrom-Json
if ($config.version -notmatch '^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$') {
  throw 'Expected a stable MAJOR.MINOR.PATCH version in app.config.json.'
}

$tag = "v$($config.version)"
$prefix = "$($config.repository.name)-$tag"
$null = New-Item -ItemType Directory -Path $OutputDirectory -Force
$stage = Join-Path ([IO.Path]::GetTempPath()) ("graph-digitizer-package-" + [Guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $stage
try {
  $dist = Join-Path $root 'dist'
  foreach ($name in @('index.html', 'index.self-extract.html', 'dependency-manifest.json', 'self-extract-manifest.json')) {
    Copy-Item -LiteralPath (Join-Path $dist $name) -Destination $stage
  }
  foreach ($name in @('README.md', 'README.ja.md', 'README-FIRST.txt', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'VERIFY_OFFLINE.md', 'SECURITY.md', 'APP_SPEC.md', 'RELEASE_CHECKLIST.md', 'IMPLEMENTATION_STATUS.md')) {
    Copy-Item -LiteralPath (Join-Path $root $name) -Destination $stage
  }
  foreach ($directory in @('assets', 'docs')) {
    $null = New-Item -ItemType Directory -Path (Join-Path $stage $directory)
  }
  Copy-Item -LiteralPath (Join-Path $root 'docs/licenses') -Destination (Join-Path $stage 'docs') -Recurse
  foreach ($name in @('assets/screenshot.png', 'assets/screenshot-en.png')) {
    Copy-Item -LiteralPath (Join-Path $root $name) -Destination (Join-Path $stage $name)
  }

  $readable = Join-Path $OutputDirectory "$prefix.html"
  $selfExtract = Join-Path $OutputDirectory "$prefix.self-extract.html"
  $archive = Join-Path $OutputDirectory "$prefix.zip"
  $sumFile = Join-Path $OutputDirectory 'SHA256SUMS.txt'
  $manifest = Get-Content -LiteralPath (Join-Path $stage 'dependency-manifest.json') -Encoding UTF8 -Raw | ConvertFrom-Json
  if ($manifest.app.version -ne $config.version) {
    throw 'Build the current version before packaging the release.'
  }
  $metadata = [ordered]@{
    repository = "$($config.repository.owner)/$($config.repository.name)"
    tag = $tag
    version = $config.version
    commit = (git -C $root rev-parse HEAD).Trim()
    htmlSha256 = Get-Sha256Hex (Join-Path $stage 'index.html')
  }
  $metadata | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'RELEASE.json') -Encoding utf8
  Copy-Item -LiteralPath (Join-Path $stage 'index.html') -Destination $readable
  Copy-Item -LiteralPath (Join-Path $stage 'index.self-extract.html') -Destination $selfExtract
  Compress-Archive -LiteralPath @((Get-ChildItem -LiteralPath $stage).FullName) -DestinationPath $archive -Force
  $checksums = foreach ($file in @($readable, $selfExtract, $archive)) {
    "$(Get-Sha256Hex $file)  $([IO.Path]::GetFileName($file))"
  }
  $checksums | Set-Content -LiteralPath $sumFile -Encoding ascii
} finally {
  Remove-Item -LiteralPath $stage -Recurse -Force
}
