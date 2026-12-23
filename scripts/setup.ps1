#Requires -Version 5.1
[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$InstallExtension,
    [string]$Project,
    [ValidateSet('universal','xduts','sjtu')][string]$Template='universal',
    [switch]$Open
)
$ErrorActionPreference = 'Stop'
$cli = Join-Path $PSScriptRoot 'thesis.mjs'
function Test-ThesisTool([string]$Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}
function Install-ThesisTool([string]$Name, [string]$Id) {
    if (Test-ThesisTool $Name) {return}
    Write-Host "Installing $Id"
    & winget install --exact --id $Id --source winget
    if ($LASTEXITCODE -ne 0) {throw "winget failed for $Id. Check its output before retrying."}
    $env:Path = $env:Path + ';' + [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
}
if ($Install) {
    if (-not (Test-ThesisTool 'winget')) {throw 'Install Windows App Installer or install dependencies manually.'}
    Install-ThesisTool 'node' 'OpenJS.NodeJS.LTS'
    Install-ThesisTool 'git' 'Git.Git'
    Install-ThesisTool 'pandoc' 'JohnMacFarlane.Pandoc'
    Install-ThesisTool 'code' 'Microsoft.VisualStudioCode'
    if (-not ((Test-ThesisTool 'xelatex') -or (Test-ThesisTool 'pdflatex') -or (Test-ThesisTool 'tlmgr') -or (Test-ThesisTool 'miktex'))) {
        Install-ThesisTool 'xelatex' 'MiKTeX.MiKTeX'
    }
    if (Test-ThesisTool 'miktex') {
        Install-ThesisTool 'perl' 'StrawberryPerl.StrawberryPerl'
        if (-not (Test-ThesisTool 'latexmk')) {
            & miktex packages install latexmk
            if ($LASTEXITCODE -ne 0) {throw 'Please check the latexmk package in MiKTeX Console.'}
        }
    }
}
if ($Install -or $InstallExtension) {
    if (-not (Test-ThesisTool 'code')) {throw 'Open a fresh terminal after installing VS Code and run with -InstallExtension.'}
    & code --install-extension james-yu.latex-workshop
    if ($LASTEXITCODE -ne 0) {throw 'LaTeX Workshop installation failed.'}
}
if (-not (Test-ThesisTool 'node')) {throw 'Node.js 20+ is required. Run with -Install or install Node.js manually.'}
if ($Project -and -not (Test-Path -LiteralPath $Project)) {
    & node $cli init $Project --template $Template
    if ($LASTEXITCODE -ne 0) {throw 'Project initialization failed.'}
}
$target = if ($Project) {$Project} else {'.'}
& node $cli doctor $target
if ($LASTEXITCODE -ne 0) {throw 'Environment check failed.'}
if ($Open) {
    if (-not $Project) {throw 'Specify -Project to open the project in VS Code.'}
    & code --new-window (Resolve-Path -LiteralPath $Project).Path
}
