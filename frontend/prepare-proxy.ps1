param([Parameter(Mandatory=$true)][string]$NginxHome)
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path $PSScriptRoot
$proxyRoot = Join-Path $repoRoot 'backend/deploy'
$mimeTypes = Join-Path (Resolve-Path -LiteralPath $NginxHome).Path 'conf/mime.types'
if (!(Test-Path -LiteralPath $mimeTypes)) { throw 'NginxHome must contain conf/mime.types.' }
if (!(Test-Path -LiteralPath (Join-Path $repoRoot 'frontend/dist/index.html'))) { throw 'Build the frontend first.' }
foreach ($folder in @('logs','temp/client_body_temp','temp/proxy_temp','temp/fastcgi_temp','temp/uwsgi_temp','temp/scgi_temp')) {
    New-Item -ItemType Directory -Force (Join-Path $proxyRoot $folder) | Out-Null
}
$config = Get-Content (Join-Path $PSScriptRoot 'nginx.conf') -Raw
$config = $config.Replace('include mime.types;', 'include "' + $mimeTypes.Replace('\','/') + '";')
$config = $config.Replace('root ../../frontend/dist;', 'root "' + (Join-Path $PSScriptRoot 'dist').Replace('\','/') + '";')
$config | Set-Content (Join-Path $proxyRoot 'gui.generated.conf') -Encoding utf8
& (Join-Path $NginxHome 'nginx.exe') -p ($proxyRoot.Replace('\','/') + '/') -c gui.generated.conf -t
if ($LASTEXITCODE -ne 0) { throw 'Nginx validation failed; no server was started.' }
Write-Output 'GUI proxy configuration validated. Start it using the README instructions.'
