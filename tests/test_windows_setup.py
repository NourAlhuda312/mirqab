"""Regression checks for Windows PowerShell's interpreter discovery."""
import os
from pathlib import Path
import shutil
import subprocess
import sys
import pytest

POWERSHELL = Path(os.environ.get('WINDIR', 'C:/Windows')) / 'System32/WindowsPowerShell/v1.0/powershell.exe'
pytestmark = pytest.mark.skipif(sys.platform != 'win32' or not POWERSHELL.is_file(), reason='Windows PowerShell 5.1 test')
ROOT = Path(__file__).resolve().parents[1]

def invoke(script, *arguments):
    return subprocess.run([str(POWERSHELL), '-NoProfile', '-NonInteractive', '-File', str(script), *arguments], capture_output=True, text=True, timeout=30)

def test_windows_powershell_reuses_ready_environment():
    result = invoke(ROOT / 'scripts/setup_windows.ps1', '-SkipInstall')
    assert result.returncode == 0, result.stdout + result.stderr
    assert 'Ready: Python 3.12' in result.stdout

def test_missing_explicit_interpreter_has_clear_error_and_no_environment(tmp_path):
    scripts = tmp_path / 'scripts'; scripts.mkdir()
    script = scripts / 'setup_windows.ps1'
    shutil.copyfile(ROOT / 'scripts/setup_windows.ps1', script)
    result = invoke(script, '-PythonExe', str(tmp_path / 'missing-python.exe'), '-SkipInstall')
    assert result.returncode != 0
    assert 'not a working Python 3.12 executable' in result.stdout + result.stderr
    assert 'NativeCommandError' not in result.stdout + result.stderr
    assert not (tmp_path / '.venv312').exists()


def test_broken_environment_is_preserved_without_repair(tmp_path):
    scripts = tmp_path / 'scripts'; scripts.mkdir()
    script = scripts / 'setup_windows.ps1'
    shutil.copyfile(ROOT / 'scripts/setup_windows.ps1', script)
    old = tmp_path / '.venv312'; old.mkdir()
    marker = old / 'pyvenv.cfg'
    marker.write_text('home = missing-base\n', encoding='utf-8')
    result = invoke(script, '-SkipInstall')
    assert result.returncode != 0
    assert '-Repair' in result.stdout + result.stderr
    assert marker.read_text(encoding='utf-8') == 'home = missing-base\n'
    assert not list(tmp_path.glob('.venv312.backup-*'))


def test_repair_preflights_replacement_before_moving_environment(tmp_path):
    scripts = tmp_path / 'scripts'; scripts.mkdir()
    script = scripts / 'setup_windows.ps1'
    shutil.copyfile(ROOT / 'scripts/setup_windows.ps1', script)
    old = tmp_path / '.venv312'; old.mkdir()
    marker = old / 'pyvenv.cfg'
    marker.write_text('home = missing-base\n', encoding='utf-8')
    result = invoke(script, '-Repair', '-PythonExe', str(tmp_path / 'missing-python.exe'), '-SkipInstall')
    assert result.returncode != 0
    assert 'No environment was changed' in result.stdout + result.stderr
    assert marker.is_file()
    assert not list(tmp_path.glob('.venv312.backup-*'))


def test_repair_creates_independent_environment_and_preserves_old_copy(tmp_path):
    scripts = tmp_path / 'scripts'; scripts.mkdir()
    script = scripts / 'setup_windows.ps1'
    shutil.copyfile(ROOT / 'scripts/setup_windows.ps1', script)
    old = tmp_path / '.venv312'; old.mkdir()
    marker = old / 'pyvenv.cfg'
    marker.write_text('home = missing-base\n', encoding='utf-8')
    result = invoke(script, '-Repair', '-PythonExe', sys._base_executable, '-SkipInstall')
    assert result.returncode == 0, result.stdout + result.stderr
    backups = list(tmp_path.glob('.venv312.backup-*'))
    assert len(backups) == 1
    assert (backups[0] / 'pyvenv.cfg').read_text(encoding='utf-8') == 'home = missing-base\n'
    new_python = old / 'Scripts/python.exe'
    probe = subprocess.run([str(new_python), '-I', '-c', 'import sys; print(sys.base_prefix); assert sys.version_info[:2] == (3, 12)'], capture_output=True, text=True, timeout=15)
    assert probe.returncode == 0, probe.stdout + probe.stderr
    assert 'CodexPrimaryRuntime' not in probe.stdout
    assert 'CodexPrimaryRuntime' not in (old / 'pyvenv.cfg').read_text(encoding='utf-8')
