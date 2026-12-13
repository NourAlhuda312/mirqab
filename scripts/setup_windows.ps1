param(
    [string]$PythonExe = '',
    [switch]$SkipInstall,
    [switch]$Repair
)

$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$venvPath = Join-Path $projectRoot '.venv312'
$venvPython = Join-Path $venvPath 'Scripts\python.exe'

function Find-Python312 {
    param([string]$Executable, [switch]$Launcher)
    # Probe in a child process so native stderr is safe in Windows PowerShell 5.1.
    # Resolve the base interpreter rather than chaining another virtual environment.
    $probe = New-Object System.Diagnostics.Process
    $probe.StartInfo.FileName = $Executable
    $probe.StartInfo.UseShellExecute = $false
    $probe.StartInfo.CreateNoWindow = $true
    $probe.StartInfo.RedirectStandardOutput = $true
    $probe.StartInfo.RedirectStandardError = $true
    $probe.StartInfo.Arguments = '-I -c "import os, sys; base = os.path.realpath(sys._base_executable); sys.exit(1) if sys.version_info[:2] != (3, 12) or ''codexprimaryruntime'' in base.lower() else print(base)"'
    if ($Launcher) { $probe.StartInfo.Arguments = '-3.12 ' + $probe.StartInfo.Arguments }
    try {
        [void]$probe.Start()
        $outputTask = $probe.StandardOutput.ReadToEndAsync()
        $errorTask = $probe.StandardError.ReadToEndAsync()
        if (-not $probe.WaitForExit(10000)) {
            $probe.Kill()
            $probe.WaitForExit()
            return $null
        }
        $output = $outputTask.GetAwaiter().GetResult().Trim()
        [void]$errorTask.GetAwaiter().GetResult()
        if ($probe.ExitCode -eq 0 -and $output -and (Test-Path -LiteralPath $output -PathType Leaf)) { return $output }
        return $null
    }
    catch { return $null }
    finally { $probe.Dispose() }
}

$selectedPython = $null
if ($PythonExe) {
    $selectedPython = Find-Python312 -Executable $PythonExe
    if (-not $selectedPython) {
        throw 'The supplied -PythonExe is not a working Python 3.12 executable with an independent base. No environment was changed.'
    }
}

$existingReady = $false
if (Test-Path -LiteralPath $venvPython -PathType Leaf) {
    $existingReady = [bool](Find-Python312 -Executable $venvPython)
}
$needCreate = -not $existingReady -or $Repair
if ($needCreate -and (Test-Path -LiteralPath $venvPath) -and -not $Repair) {
    throw 'The existing .venv312 is broken, incomplete, or tied to an application runtime. Rerun with -Repair and an independent Python 3.12 installation. It has not been changed.'
}

if ($needCreate) {
    if (-not $selectedPython) {
        $launcherCommand = Get-Command py -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($launcherCommand) { $selectedPython = Find-Python312 -Executable $launcherCommand.Source -Launcher }
        $candidates = @()
        foreach ($commandName in @('python3.12', 'python')) {
            $pythonCommand = Get-Command $commandName -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($pythonCommand) { $candidates += $pythonCommand.Source }
        }
        if ($env:LOCALAPPDATA) { $candidates += Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe' }
        if ($env:ProgramFiles) { $candidates += Join-Path $env:ProgramFiles 'Python312\python.exe' }
        if ($env:SystemDrive) { $candidates += Join-Path $env:SystemDrive 'Python312\python.exe' }
        # Optional independent local installation beside the project, never a sibling venv.
        $candidates += Join-Path (Split-Path -Parent $projectRoot) 'Python312\python.exe'
        foreach ($candidate in ($candidates | Select-Object -Unique)) {
            if ($selectedPython) { break }
            if (Test-Path -LiteralPath $candidate -PathType Leaf) { $selectedPython = Find-Python312 -Executable $candidate }
        }
    }
    if (-not $selectedPython) {
        throw 'Independent Python 3.12 was not found. Install Python 3.12 or pass -PythonExe with its full path. No environment was changed. Python 3.14 will not be used.'
    }

    # Only move the environment after a replacement interpreter passes preflight.
    if (Test-Path -LiteralPath $venvPath) {
        $existing = Get-Item -LiteralPath $venvPath -Force
        if ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing to move a linked environment. Inspect the link first.' }
        $resolvedVenv = (Resolve-Path -LiteralPath $venvPath).Path
        $suffix = (Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N').Substring(0,8)
        $backupPath = Join-Path $projectRoot ('.venv312.backup-' + $suffix)
        if ((Split-Path -Parent $resolvedVenv) -ne $projectRoot -or (Split-Path -Parent ([IO.Path]::GetFullPath($backupPath))) -ne $projectRoot) { throw 'Environment paths must stay inside this project.' }
        Move-Item -LiteralPath $resolvedVenv -Destination $backupPath
        Write-Host "Preserved old environment: $backupPath"
    }
    Write-Host "Using independent Python 3.12: $selectedPython"
    & $selectedPython -m venv $venvPath
    if ($LASTEXITCODE -ne 0) { throw 'Could not create .venv312. The previous environment remains in its backup folder.' }
    if (-not (Find-Python312 -Executable $venvPython)) { throw 'The new .venv312 did not pass the independent Python 3.12 check.' }
}

if (-not $SkipInstall) {
    & $venvPython -m pip install --no-cache-dir --only-binary=:all: -r (Join-Path $projectRoot 'requirements-dev.txt')
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Stop before running tests or the server.' }
}
Write-Host 'Ready: Python 3.12 in .venv312.'
Write-Host 'Activation is optional. Run: .\.venv312\Scripts\python -m uvicorn backend.app.main:app --reload'
