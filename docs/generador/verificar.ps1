# Convierte un .docx/.pptx a PDF con Microsoft Office y renderiza páginas a PNG (WinRT) para revisión visual.
# Uso: powershell -File verificar.ps1 -Archivo ..\01_Especificacion_Arquitectura.docx -Salida C:\tmp\rev -Paginas 1,2,5
param([string]$Archivo, [string]$Salida, [int[]]$Paginas = @(1, 2, 3))
$ErrorActionPreference = 'Stop'
$Archivo = (Resolve-Path $Archivo).Path
New-Item -ItemType Directory -Force $Salida | Out-Null
$pdf = Join-Path $Salida ([IO.Path]::GetFileNameWithoutExtension($Archivo) + '.pdf')

if ($Archivo -like '*.docx') {
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  try {
    $d = $word.Documents.Open($Archivo, $false, $true, $false)
    $d.TablesOfContents | ForEach-Object { $_.Update() }
    $d.ExportAsFixedFormat($pdf, 17)
    $d.Close($false)
  } finally { $word.Quit() }
} else {
  $pp = New-Object -ComObject PowerPoint.Application
  $pp.DisplayAlerts = 1
  try {
    $p = $pp.Presentations.Open($Archivo, $true, $false, $false)
    $p.SaveAs($pdf, 32)
    $p.Close()
  } finally { $pp.Quit() }
}

Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.InMemoryRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Await($op, [Type]$t) { $task = $asTask.MakeGenericMethod($t).Invoke($null, @($op)); $task.Wait(); $task.Result }
$asTaskAction = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function AwaitAction($op) { $asTaskAction.Invoke($null, @($op)).Wait() }

$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($pdf)) ([Windows.Storage.StorageFile])
$doc = Await ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
Write-Output "PAGINAS=$($doc.PageCount)"
foreach ($n in $Paginas) {
  if ($n -gt $doc.PageCount) { continue }
  $page = $doc.GetPage($n - 1)
  $stream = New-Object Windows.Storage.Streams.InMemoryRandomAccessStream
  $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opt.DestinationWidth = 900
  AwaitAction ($page.RenderToStreamAsync($stream, $opt))
  $out = Join-Path $Salida ("pag-{0:D2}.png" -f $n)
  $net = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
  $fs = [IO.File]::Create($out); $net.CopyTo($fs); $fs.Close()
  Write-Output $out
}
