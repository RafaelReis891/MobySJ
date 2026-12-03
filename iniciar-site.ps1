param(
    [int]$Port = 5500
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not (Test-Path -LiteralPath (Join-Path $PSScriptRoot 'index.html'))) {
    throw "index.html não foi encontrado em $PSScriptRoot"
}

$launcher = Get-Command py -ErrorAction SilentlyContinue
if ($launcher) {
    & $launcher.Source -m http.server $Port
    if ($LASTEXITCODE -eq 0) {
        exit 0
    }
}

$launcher = Get-Command python -ErrorAction SilentlyContinue
if ($launcher) {
    & $launcher.Source -m http.server $Port
    exit $LASTEXITCODE
}

throw 'Python não foi encontrado. Instale Python ou disponibilize os comandos py/python no PATH.'
