Add-Type @"
  using System;
  using System.Runtime.InteropServices;
  using System.Drawing;
  public class Win32 {
    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
      public int Left;
      public int Top;
      public int Right;
      public int Bottom;
    }
  }
"@

$proc = Get-Process lnc4tl -ErrorAction SilentlyContinue | Select-Object -First 1
if ($proc -and $proc.MainWindowHandle -ne 0) {
  [Win32]::ShowWindow($proc.MainWindowHandle, 9) # SW_RESTORE
  [Win32]::SetForegroundWindow($proc.MainWindowHandle)
  Start-Sleep -Milliseconds 600

  $rect = New-Object Win32+RECT
  [Win32]::GetWindowRect($proc.MainWindowHandle, [ref]$rect)
  $w = $rect.Right - $rect.Left
  $h = $rect.Bottom - $rect.Top

  if ($w -gt 50 -and $h -gt 50) {
    Add-Type -AssemblyName System.Drawing
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($rect.Left, $rect.Top, 0, 0, (New-Object System.Drawing.Size($w, $h)))
    $bmp.Save('C:\Users\thanh\.gemini\antigravity\brain\523edf52-e676-4f3e-aec1-72f36bbc948a\lnc4tl_window.png', [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    Write-Host "Captured window: $w x $h"
  } else {
    Write-Host "Window dimensions too small: $w x $h"
  }
} else {
  Write-Host "No process or window handle found"
}
