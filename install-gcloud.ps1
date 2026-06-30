Write-Host "=============================================" -ForegroundColor Cyan
Write-Host "   Installing Google Cloud CLI (gcloud)      " -ForegroundColor Cyan
Write-Host "=============================================" -ForegroundColor Cyan

$installerPath = "$env:TEMP\GoogleCloudSDKInstaller.exe"
Write-Host "Downloading installer from Google servers..." -ForegroundColor Yellow
(New-Object Net.WebClient).DownloadFile("https://dl.google.com/dl/cloudsdk/channels/rapid/GoogleCloudSDKInstaller.exe", $installerPath)

Write-Host "Starting silent installation. Please approve UAC prompt if it appears..." -ForegroundColor Yellow
$proc = Start-Process -FilePath $installerPath -ArgumentList "/S", "/D=$env:SystemDrive\google-cloud-sdk" -Wait -PassThru

if ($proc.ExitCode -eq 0) {
    Write-Host "`nGoogle Cloud CLI installed successfully!" -ForegroundColor Green
    Write-Host "Please restart your terminal to reload environment paths." -ForegroundColor Cyan
} else {
    Write-Host "`nInstallation was cancelled or failed." -ForegroundColor Red
}
