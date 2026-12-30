param([Parameter(Mandatory=$true)][string]$SettingsPath)
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch {}
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public sealed class StudioWinSnap {
  public long Hwnd; public int X, Y, W, H; public bool Visible, Iconic;
}
public static class StudioWin {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint cmd);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll", EntryPoint="GetWindowLongPtr")] static extern IntPtr GetWindowLongPtr(IntPtr h, int idx);
  struct RECT { public int L, T, R, B; }
  public static void DpiAware() { try { SetProcessDPIAware(); } catch {} }
  public static StudioWinSnap Get(long hwnd) {
    IntPtr h = (IntPtr)hwnd; RECT r; StudioWinSnap s = new StudioWinSnap(); s.Hwnd = hwnd;
    if (!IsWindow(h) || !GetWindowRect(h, out r)) return null;
    s.X = r.L; s.Y = r.T; s.W = r.R - r.L; s.H = r.B - r.T; s.Visible = IsWindowVisible(h) && !IsIconic(h); s.Iconic = IsIconic(h);
    return s;
  }
  public static List<StudioWinSnap> WindowsForPid(uint wanted) {
    List<StudioWinSnap> list = new List<StudioWinSnap>();
    EnumWindows(delegate(IntPtr h, IntPtr l) {
      uint pid; GetWindowThreadProcessId(h, out pid); if (pid != wanted) return true;
      RECT r; if (!GetWindowRect(h, out r)) return true;
      int w = r.R - r.L, ht = r.B - r.T; if (w < 420 || ht < 300) return true;
      list.Add(new StudioWinSnap { Hwnd = h.ToInt64(), X = r.L, Y = r.T, W = w, H = ht, Visible = IsWindowVisible(h) && !IsIconic(h), Iconic = IsIconic(h) });
      return true;
    }, IntPtr.Zero);
    return list;
  }
  public static long Foreground() { return GetForegroundWindow().ToInt64(); }
  public static uint PidOf(long hwnd) { uint pid = 0; GetWindowThreadProcessId((IntPtr)hwnd, out pid); return pid; }
  public static string ClassOf(long hwnd) { StringBuilder sb = new StringBuilder(256); GetClassName((IntPtr)hwnd, sb, sb.Capacity); return sb.ToString(); }
  public static int[] RectOf(long hwnd) { IntPtr h = (IntPtr)hwnd; RECT r; if (!GetWindowRect(h, out r)) return new int[] { 0, 0, 0, 0 }; return new int[] { r.L, r.T, r.R - r.L, r.B - r.T }; }
  public static bool IsTopMost(long hwnd) { long ex = GetWindowLongPtr((IntPtr)hwnd, -20).ToInt64(); return (ex & 8) != 0; }
  public static void MakeTopMost(long overlayHwnd) { if (IsTopMost(overlayHwnd)) return; SetWindowPos((IntPtr)overlayHwnd, new IntPtr(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); }
  public static void PlaceDirectlyAbove(long codexHwnd, long overlayHwnd) {
    IntPtr c = (IntPtr)codexHwnd, o = (IntPtr)overlayHwnd;
    IntPtr prev = GetWindow(c, 3);
    if (prev == o) return;
    SetWindowPos(o, prev, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
  }
}
"@
[StudioWin]::DpiAware()
$UIA = [System.Windows.Automation.AutomationElement]
$docCond = New-Object System.Windows.Automation.PropertyCondition($UIA::ControlTypeProperty, [System.Windows.Automation.ControlType]::Document)
$textCond = New-Object System.Windows.Automation.PropertyCondition($UIA::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
function Send-Json($obj) {
  [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 6))
  [Console]::Out.Flush()
}
$main = @{}
$lastDiscover = [datetime]::MinValue
$lastFrame = ''
$lastText = ''
$lastTextPoll = [datetime]::MinValue
$lastSettingsCheck = [datetime]::MinValue
$textEnabled = $false
while ($true) {
  try {
    $now = Get-Date
    if (($now - $lastDiscover).TotalSeconds -gt 3 -or $main.Count -eq 0) {
      $fresh = @{}
      $procs = @(Get-Process -Name ChatGPT -ErrorAction SilentlyContinue)
      foreach ($proc in $procs) {
        foreach ($wi in [StudioWin]::WindowsForPid([uint32]$proc.Id)) {
          if (-not $wi.Visible) { continue }
          try {
            $root = $UIA::FromHandle([IntPtr]$wi.Hwnd)
            if ($null -eq $root) { continue }
            $doc = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $docCond)
            if ($null -ne $doc) {
              $allNodes = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
              if ($allNodes.Count -gt 80) { $fresh[[string]$wi.Hwnd] = @{ hwnd = [int64]$wi.Hwnd; pid = [int]$proc.Id } }
            }
          } catch {}
        }
      }
      $main = $fresh
      $lastDiscover = $now
    }
    $wins = @()
    foreach ($kv in $main.GetEnumerator()) {
      $rec = $kv.Value
      $wi = [StudioWin]::Get([int64]$rec.hwnd)
      if ($null -ne $wi -and $wi.W -gt 0) {
        $wins += [ordered]@{ hwnd = [int64]$rec.hwnd; pid = $rec.pid; x = $wi.X; y = $wi.Y; w = $wi.W; h = $wi.H; visible = $wi.Visible; iconic = $wi.Iconic }
      }
    }
    $fg = [StudioWin]::Foreground()
    $fpid = 0; $fcls = ''; $fx = 0; $fy = 0; $fw = 0; $fh = 0
    if ($fg -ne 0) {
      $fpid = [int][StudioWin]::PidOf($fg); $fcls = [StudioWin]::ClassOf($fg)
      $fr = [StudioWin]::RectOf($fg)
      if ($null -ne $fr -and $fr.Length -eq 4) { $fx = [int]$fr[0]; $fy = [int]$fr[1]; $fw = [int]$fr[2]; $fh = [int]$fr[3] }
    }
    $frame = [ordered]@{ type = 'frame'; t = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(); foregroundHwnd = [int64]$fg; foregroundPid = $fpid; foregroundClass = $fcls; foregroundX = $fx; foregroundY = $fy; foregroundW = $fw; foregroundH = $fh; windows = @($wins) }
    $js = $frame | ConvertTo-Json -Compress -Depth 5
    if ($js -ne $lastFrame) { Send-Json $frame; $lastFrame = $js }
    try {
      $zpath = Join-Path (Split-Path -Parent $SettingsPath) 'zorder.json'
      if (Test-Path -LiteralPath $zpath) {
        $ztxt = [IO.File]::ReadAllText($zpath, [Text.Encoding]::UTF8)
        if ($ztxt.Trim()) {
          $zmap = $ztxt | ConvertFrom-Json
          foreach ($prop in $zmap.PSObject.Properties) {
            $codexH = [int64]$prop.Name; $ovH = [int64]$prop.Value.overlay
            if ($codexH -le 0 -or $ovH -le 0) { continue }
            $cw = $wins | Where-Object { [int64]$_.hwnd -eq $codexH } | Select-Object -First 1
            if ($null -eq $cw -or -not $cw.visible) { continue }
            $isCodexActive = ($fg -eq [IntPtr]$codexH) -or ($fpid -eq [int]$cw.pid -and $fcls -match 'Chrome_WidgetWin')
            if ($isCodexActive) { [StudioWin]::MakeTopMost($ovH) } else { [StudioWin]::PlaceDirectlyAbove($codexH, $ovH) }
          }
        }
      }
    } catch {}

    if (($now - $lastSettingsCheck).TotalMilliseconds -gt 450) {
      $lastSettingsCheck = $now
      try {
        $cfg = Get-Content -LiteralPath $SettingsPath -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
        $textEnabled = ($cfg.reading.enabled -eq $true)
      } catch { $textEnabled = $false }
    }

    if ($textEnabled -and $wins.Count -gt 0) {
      if (($now - $lastTextPoll).TotalMilliseconds -gt 240) {
        $lastTextPoll = $now
        $target = $wins | Where-Object { $_.visible } | Sort-Object @{ Expression = { $_.w * $_.h }; Descending = $true } | Select-Object -First 1
        if ($null -ne $target) {
          try {
            $root = $UIA::FromHandle([IntPtr]$target.hwnd)
            $els = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $textCond)
            $items = @()
            foreach ($e in $els) {
              $n = $e.Current.Name
              if ([string]::IsNullOrWhiteSpace($n)) { continue }
              $b = $e.Current.BoundingRectangle
              if ($b.Height -le 0) { continue }
              if ($b.Left -gt ($target.x + 220) -and $b.Top -gt ($target.y + 40) -and $b.Top -lt ($target.y + $target.h - 40)) {
                $items += [ordered]@{ n = $n; x = [int]$b.Left; y = [int]$b.Top; w = [int]$b.Width; h = [int]$b.Height }
              }
            }
            $msg = [ordered]@{ type = 'texts'; hwnd = [int64]$target.hwnd; wx = $target.x; wy = $target.y; ww = $target.w; wh = $target.h; items = @($items) }
            $js = $msg | ConvertTo-Json -Compress -Depth 6
            if ($js -ne $lastText) { Send-Json $msg; $lastText = $js }
          } catch {}
        }
      }
    } elseif (-not $textEnabled) { $lastText = '' }
    Start-Sleep -Milliseconds 160
  } catch {
    try { Send-Json ([ordered]@{ type = 'error'; message = $_.Exception.Message }) } catch {}
    Start-Sleep -Milliseconds 500
  }
}

