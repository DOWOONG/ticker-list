# 작업표시줄/바탕화면이 이상할 때 Explorer 재시작
Write-Host "Explorer 재시작 중..." -ForegroundColor Yellow
Stop-Process -Name explorer -Force -ErrorAction SilentlyContinue
Start-Sleep -Seconds 2
Start-Process explorer
Write-Host "완료." -ForegroundColor Green
