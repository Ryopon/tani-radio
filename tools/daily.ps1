# 毎朝の生成の起動スクリプト（tasks/09、docs/daily-generation.md）。Windows のタスクスケジューラから呼ぶ。
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\daily.ps1
#
# 1. 今日の回の記録を見る。公開済み、非公開にした、落ちた（rejected）なら何もしない。作ったが公開していない（built）なら 4 から。
# 2. VOICEVOX のエンジンが動いていなければ、環境変数 VOICEVOX_RUN に書いた実行ファイルで起動する。
#    ComfyUI（共有用の画像の物の絵）が動いていなければ、環境変数 COMFYUI_RUN に書いた起動の bat で起動する。起動できなくても止めない（物の代わりにりょぽんの顔で描く）。
# 3. 台本づくりの AI を、権限を絞った状態で動かす（--restricted、.claude/daily-settings.json、MCP なし）。
#    AI が実行できるのは「node tools/daily.mjs …」だけ。書けるのは local/scripts/ の下だけ。
# 4. AI の報告をうのみにせず、ここで公開前のチェックをもう一度通す。
# 5. 道具を持たせない別の AI に、字幕の全文を見直させる。4 か 5 で落ちたら rejected にして、その日は休止。
# 6. local/auto-publish というファイルがあれば公開する（tools/publish.mjs）。8時より前なら8時まで待つ。
#    ファイルがなければ、合格のまま公開せずに終わる（手で node tools/publish.mjs <日付>）。
# 結果は local/logs/<日付>.log に残す。終了コード 0 は合格（公開した、または公開してよい）か、もう済んでいた日。それ以外は不合格か失敗。

# ネイティブのコマンド（node、claude）の終了コードは $LASTEXITCODE で見る。標準エラーで止まらないよう Continue にする。
$ErrorActionPreference = 'Continue'
# Windows PowerShell 5.1 は、外のコマンドとのやりとりを既定で UTF-8 にしないので、日本語が崩れないようにそろえる。
$OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 日本時間の今日。AI には選ばせず、ここで決めて渡す。
$env:TANI_DATE = [System.TimeZoneInfo]::ConvertTimeBySystemTimeZoneId([DateTime]::UtcNow, 'Tokyo Standard Time').ToString('yyyy-MM-dd')
$date = $env:TANI_DATE
New-Item -ItemType Directory -Force (Join-Path $root 'local\logs') | Out-Null
$logFile = Join-Path $root "local\logs\$date.log"
function Write-Log([string]$text) {
  Add-Content -Path $logFile -Encoding utf8 -Value ("[{0}] {1}" -f (Get-Date -Format o), $text)
}

$state = (& node tools/daily.mjs state) -join ''
if ($state -eq 'published' -or $state -eq 'unpublished') {
  Write-Log "今日の回はもう公開してあるので（$state）、何もしません"
  exit 0
}
if ($state -eq 'rejected') {
  Write-Log '今日の回はチェックか見直しで落ちているので、何もしません（今日は休止）'
  exit 1
}
if ($state -ne 'none' -and $state -ne 'built') {
  Write-Log "今日の回の記録を読めませんでした（$state）"
  exit 1
}
if ($state -eq 'built') {
  Write-Log '今日の回は作ってあるので、公開前のチェックからやり直します'
}

# 12時までにできなければ、その日は休止（docs/daily-generation.md の「時刻」）。PC が昼過ぎに起きて、逃した回が動いたときも作らない。
$tokyo = [System.TimeZoneInfo]::FindSystemTimeZoneById('Tokyo Standard Time')
function Get-NowJst { [System.TimeZoneInfo]::ConvertTimeFromUtc([DateTime]::UtcNow, $tokyo) }
$cutoff = (Get-NowJst).Date.AddHours(12)
if ($state -eq 'none' -and (Get-NowJst) -ge $cutoff) {
  Write-Log '12時を過ぎたので、今日は作りません（休止）'
  exit 1
}

if ($state -eq 'none') {
# VOICEVOX
function Test-Voicevox {
  try {
    Invoke-RestMethod -Uri 'http://127.0.0.1:50021/version' -TimeoutSec 3 | Out-Null
    return $true
  } catch {
    return $false
  }
}
if (-not (Test-Voicevox)) {
  # VOICEVOX_RUN がなければ、winget で入れたときの場所（%LOCALAPPDATA%\Microsoft\WinGet\Packages\HiroshibaKazuyuki.VOICEVOX_*）を探す。
  if (-not $env:VOICEVOX_RUN) {
    $found = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages') -Directory -Filter 'HiroshibaKazuyuki.VOICEVOX_*' -ErrorAction SilentlyContinue |
      ForEach-Object { Join-Path $_.FullName 'VOICEVOX\vv-engine\run.exe' } | Where-Object { Test-Path $_ } | Select-Object -First 1
    if ($found) { $env:VOICEVOX_RUN = $found }
  }
  if ($env:VOICEVOX_RUN -and (Test-Path $env:VOICEVOX_RUN)) {
    Write-Log 'VOICEVOX を起動します'
    Start-Process -FilePath $env:VOICEVOX_RUN -WindowStyle Hidden | Out-Null
    for ($i = 0; $i -lt 60 -and -not (Test-Voicevox); $i++) { Start-Sleep -Seconds 2 }
  }
  if (-not (Test-Voicevox)) {
    Write-Log 'VOICEVOX のエンジンに接続できないので止めます（環境変数 VOICEVOX_RUN を確かめてください）'
    exit 1
  }
}

# ComfyUI（共有用の画像の物の絵。tools/og-art.mjs）。届かなくても回は作る。
$comfy = if ($env:COMFYUI_URL) { $env:COMFYUI_URL } else { 'http://127.0.0.1:8188' }
function Test-Comfy {
  try {
    Invoke-RestMethod -Uri "$comfy/system_stats" -TimeoutSec 3 | Out-Null
    return $true
  } catch {
    return $false
  }
}
if (-not (Test-Comfy)) {
  if ($env:COMFYUI_RUN -and (Test-Path $env:COMFYUI_RUN)) {
    Write-Log 'ComfyUI を起動します'
    Start-Process -FilePath $env:COMFYUI_RUN -WorkingDirectory (Split-Path -Parent $env:COMFYUI_RUN) -WindowStyle Hidden | Out-Null
    for ($i = 0; $i -lt 90 -and -not (Test-Comfy); $i++) { Start-Sleep -Seconds 2 }
  }
  if (-not (Test-Comfy)) { Write-Log 'ComfyUI に接続できないので、共有用の画像は物の代わりにりょぽんの顔で描きます（環境変数 COMFYUI_RUN を確かめてください）' }
}

# 台本づくりの AI
$prompt = (& node tools/daily.mjs prompt) -join "`n"
if (-not $prompt) {
  Write-Log '指示の本文を作れませんでした'
  exit 1
}
Write-Log '台本づくりの AI を起動します'
$prompt | & claude -p --restricted --strict-mcp-config --settings .claude/daily-settings.json --permission-mode dontAsk --tools 'Bash,Read,Glob,Grep,Edit,Write,WebSearch,WebFetch' | Add-Content -Path $logFile -Encoding utf8
Write-Log ("台本づくりの AI が終了コード {0} で終わりました" -f $LASTEXITCODE)

$state = (& node tools/daily.mjs state) -join ''
if ($state -ne 'built') {
  Write-Log "回ができていません（記録: $state）。次の再試行で作り直します"
  exit 1
}
}

# 公開前のチェック（AI の報告とは別に、ここで確かめる）
# 出力は tools/daily.mjs がログに書く。
& node tools/daily.mjs check | Out-Null
$check = $LASTEXITCODE
if ($check -ne 0 -and $check -ne 2) {
  Write-Log '公開前のチェックに合格しませんでした。今日は公開しません'
  & node tools/daily.mjs reject | Out-Null
  exit 1
}

# 最後の見直し（道具を持たせない別の AI）
$review = (& node tools/daily.mjs review-input) -join "`n"
$answer = ($review | & claude -p --restricted --strict-mcp-config --tools '' --permission-mode dontAsk) -join "`n"
Write-Log "見直しの結果: $answer"
$json = [regex]::Match($answer, '\{[\s\S]*\}').Value
try {
  $result = $json | ConvertFrom-Json
} catch {
  $result = $null
}
if (-not $result -or $result.ok -ne $true) {
  Write-Log '見直しで問題が見つかったか、結果を読めませんでした。今日は公開しません'
  & node tools/daily.mjs reject | Out-Null
  exit 1
}

# 公開
if (-not (Test-Path (Join-Path $root 'local\auto-publish'))) {
  Write-Log '合格しました。local/auto-publish がないので公開しません（手で node tools/publish.mjs で公開します）'
  exit 0
}
# 8時ごろに配信する（docs/daily-generation.md の「時刻」）。早くできたら8時まで待つ。
$nowJst = Get-NowJst
if ($nowJst -ge $cutoff) {
  Write-Log '合格しましたが、12時を過ぎたので公開しません（今日は休止。公開するなら手で node tools/publish.mjs）'
  exit 1
}
$publishAt = $nowJst.Date.AddHours(8)
if ($nowJst -lt $publishAt) {
  Write-Log ("合格しました。{0} まで待ってから公開します" -f $publishAt.ToString('HH:mm'))
  Start-Sleep -Seconds ([int][Math]::Ceiling(($publishAt - $nowJst).TotalSeconds))
}
Write-Log '公開します'
$published = (& node tools/publish.mjs $date 2>&1 | ForEach-Object { "$_" }) -join "`n"
$publishCode = $LASTEXITCODE
Write-Log $published
if ($publishCode -ne 0) {
  Write-Log ("公開に失敗しました（終了コード {0}）。次の再試行で、公開前のチェックからやり直します" -f $publishCode)
  exit 1
}
Write-Log '公開しました'
exit 0
