# Jalankan dengan Windows PowerShell 5.1 dari folder proyek.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$source = Join-Path $PSScriptRoot 'narration.txt'
$output = Join-Path $PSScriptRoot 'narration.wav'
if (-not (Test-Path $source)) { throw "File narration.txt tidak ditemukan." }
$text = Get-Content -Raw -Encoding UTF8 $source
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voices = $synth.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo }
$indo = $voices | Where-Object { $_.Culture.Name -match '^id(-|$)' -or $_.Name -match 'Indones|Indonesia' } | Select-Object -First 1
if ($indo) {
  $synth.SelectVoice($indo.Name)
  Write-Host "Menggunakan suara: $($indo.Name)"
} else {
  Write-Warning "Suara Indonesia tidak ditemukan. Memakai suara Windows bawaan; pelafalan mungkin kurang alami."
  Write-Host "Suara terpasang:"
  $voices | ForEach-Object { Write-Host " - $($_.Name) [$($_.Culture.Name)]" }
}
$synth.Rate = 0
$synth.Volume = 100
$synth.SetOutputToWaveFile($output)
$synth.Speak($text)
$synth.Dispose()
Write-Host "Audio gratis berhasil dibuat: $output"
