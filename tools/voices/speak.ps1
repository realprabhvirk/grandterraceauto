# Speaks the lines with the voices built into Windows (offline) into raw .wav files.  powershell -File tools\voices\speak.ps1 <jobs.json>
param([string]$Jobs)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $t.Wait(); $t.Result }
$s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
foreach ($j in (Get-Content $Jobs -Raw -Encoding UTF8 | ConvertFrom-Json)) {
  $s.Voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$($j.win)*" } | Select-Object -First 1
  $r = Wait-Op ($s.SynthesizeSsmlToStreamAsync($j.ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
  $d = New-Object Windows.Storage.Streams.DataReader($r.GetInputStreamAt(0)); $null = Wait-Op ($d.LoadAsync([uint32]$r.Size)) ([uint32])
  $b = New-Object byte[] $r.Size; $d.ReadBytes($b); [IO.File]::WriteAllBytes($j.out, $b)
}
