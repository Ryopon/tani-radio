# 毎朝の生成の起動スクリプト（tasks/09、docs/daily-generation.md）。Windows のタスクスケジューラから呼ぶ。
#
#   powershell -NoProfile -ExecutionPolicy Bypass -File tools\daily.ps1
#
# 1. 今日の回がもう記録にあれば何もしない（再試行の回でも二重に作らない）。
# 2. VOICEVOX のエンジンが動いていなければ、環境変数 VOICEVOX_RUN に書いた実行ファイルで起動する。
# 3. 台本づくりの AI を、権限を絞った状態で動かす（--restricted、.claude/daily-settings.json、MCP なし）。
#    AI が実行できるのは「node tools/daily.mjs …」だけ。書けるのは local/scripts/ の下だけ。
# 4. AI の報告をうのみにせず、ここで公開前のチェックをもう一度通す。
# 5. 道具を持たせない別の AI に、字幕の全文を見直させる。
# 結果は local/logs/<日付>.log に残す。終了コード 0 は合格（公開してよい）、それ以外は不合格か作らなかった日。
# 公開（R2 への配置）は、まだここに入れていない（tasks/16）。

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

& node tools/daily.mjs status
if ($LASTEXITCODE -eq 0) {
  Write-Log '今日の回はもう作ってあるので、何もしません'
  exit 0
}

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

# 台本づくりの AI
$prompt = (& node tools/daily.mjs prompt) -join "`n"
if (-not $prompt) {
  Write-Log '指示の本文を作れませんでした'
  exit 1
}
Write-Log '台本づくりの AI を起動します'
$prompt | & claude -p --restricted --strict-mcp-config --settings .claude/daily-settings.json --permission-mode dontAsk --tools 'Bash,Read,Glob,Grep,Edit,Write,WebSearch,WebFetch' | Add-Content -Path $logFile -Encoding utf8
Write-Log ("台本づくりの AI が終了コード {0} で終わりました" -f $LASTEXITCODE)

# 公開前のチェック（AI の報告とは別に、ここで確かめる）
# 出力は tools/daily.mjs がログに書く。
& node tools/daily.mjs check | Out-Null
$check = $LASTEXITCODE
if ($check -ne 0 -and $check -ne 2) {
  Write-Log '公開前のチェックに合格しませんでした。今日は公開しません'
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
  exit 1
}

Write-Log '合格しました（公開はまだ手で行います）'
exit 0
