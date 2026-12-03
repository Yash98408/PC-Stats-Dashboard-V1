$ErrorActionPreference='Stop'
$cfg=Invoke-RestMethod 'http://127.0.0.1:5000/api/capture-local'
$exe=Join-Path $PSScriptRoot 'tools/PresentMon.exe'
if((Get-FileHash $exe).Hash.ToLowerInvariant() -ne 'b2a706bc6ad475749e3b7e3409263aa1e6906d45bdcf993f6dbc0f660188f1af'){throw 'Unexpected PresentMon binary'}
if($cfg.pipe -notmatch '^\\\\\.\\pipe\\PCStats-[a-f0-9]{24}\.csv$'){throw 'Unexpected capture pipe'}
Start-Process -FilePath $exe -Verb RunAs -WindowStyle Hidden -ArgumentList '--v1_metrics','--stop_existing_session','--no_console_stats','--session_name','PCStatsGaming','--output_file',$cfg.pipe,'--timed','14400','--terminate_after_timed'

