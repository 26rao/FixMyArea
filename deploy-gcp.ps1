Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "   FixMyArea Google Cloud Run Deployer       " -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

# 1. Login
Write-Host "`n[1/3] Please log in to your Google Cloud Account..." -ForegroundColor Yellow
& "$env:SystemDrive\google-cloud-sdk\bin\gcloud.cmd" auth login

# 2. Build
Write-Host "`n[2/3] Building production bundle..." -ForegroundColor Yellow
npm run build

# 3. Deploy
$projectId = "glassy-hue-482309-f8"
Write-Host "`n[3/3] Deploying container to Google Cloud Run (Project: $projectId)..." -ForegroundColor Yellow

& "$env:SystemDrive\google-cloud-sdk\bin\gcloud.cmd" run deploy fixmyarea `
  --source . `
  --project $projectId `
  --region us-central1 `
  --allow-unauthenticated `
  --set-env-vars="NODE_ENV=production"

Write-Host "`nDeployment completed!" -ForegroundColor Green
