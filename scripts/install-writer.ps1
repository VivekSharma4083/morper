param([switch]$WithVision)
$ErrorActionPreference = 'Stop'
$root = Join-Path (Split-Path $PSScriptRoot -Parent) '.local\writer'
New-Item -ItemType Directory -Path $root -Force | Out-Null

function Get-MorperAsset([string]$Url, [string]$File, [string]$Expected) {
  if (Test-Path -LiteralPath $File) {
    if ((Get-FileHash -LiteralPath $File).Hash -ne $Expected) { throw "Unexpected existing file at $File. Check it before continuing." }
    return
  }
  $part = "$File.download"
  curl.exe --fail --location --silent --show-error --retry 3 --output $part $Url
  if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $part).Hash -ne $Expected) { throw "Download verification failed for $File" }
  Move-Item -LiteralPath $part -Destination $File
}

$archive = Join-Path $root 'llama.zip'
Get-MorperAsset 'https://github.com/ggml-org/llama.cpp/releases/download/b13759/llama-b13759-bin-win-cpu-x64.zip' $archive 'd19bc55b02fa0d1ed29f3b7b5330b3b710a50a1c8bc63321d8b9d47fa9530027'
if (-not (Test-Path -LiteralPath (Join-Path $root 'runtime\llama-server.exe'))) {
  Expand-Archive -LiteralPath $archive -DestinationPath (Join-Path $root 'runtime')
}
Get-MorperAsset 'https://huggingface.co/LiquidAI/LFM2.5-1.2B-Instruct-GGUF/resolve/8ed288026e23958ad9dfa92d53ed773a8eee7125/LFM2.5-1.2B-Instruct-Q4_K_M.gguf' (Join-Path $root 'lfm.gguf') 'b1b3de114215d9507409a662a501a631095a479a419584e8a2ded6304b19b4f5'
Get-MorperAsset 'https://huggingface.co/LiquidAI/LFM2.5-350M-GGUF/resolve/657e078c94084481950a2d555a941481f715536b/LFM2.5-350M-Q4_K_M.gguf' (Join-Path $root 'discussion.gguf') '7e6f72643caafc9a68256686638c4d7916f2cec76d1df478d4c3ddcd95a6aed4'
if ($WithVision) {
  $base = 'https://huggingface.co/Qwen/Qwen3-VL-2B-Instruct-GGUF/resolve/52d6c8ffea26cc873ac5ad116f8631268d7eb503'
  Get-MorperAsset "$base/Qwen3VL-2B-Instruct-Q4_K_M.gguf" (Join-Path $root 'vision.gguf') '089d75c52f4b7ffc56ba998ffc50aae89fcafc755f9e7208aacca281dca6c2ae'
  Get-MorperAsset "$base/mmproj-Qwen3VL-2B-Instruct-Q8_0.gguf" (Join-Path $root 'vision-projector.gguf') 'f9a68fabba69c3b81e153367b2c7521030b0fa8bb0de400c9599c8e6725f9c82'
  Write-Output 'Morper local vision model is installed.'
}
Write-Output 'Morper local writer is installed. Restart the dev server if it was already running.'
