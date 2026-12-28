// Relator Runner: keeps the GitHub Actions runner of Relator's daily data job (deploy-prod.yml, job 2, label relator-data) alive on a
// home PC. parlamento.pt refuses data-centre networks (GitHub, Cloudflare: 403 since ~18 Dec 2026), so the download runs here.
//
// First start: paste a registration token (GitHub → relator → Settings → Actions → Runners → New self-hosted runner) and press Install:
// the app downloads GitHub's runner (checked against the SHA-256 GitHub publishes), checks Git, registers this PC and starts.
// After that: it starts with Windows, runs the runner hidden, restarts it when it stops, keeps the PC awake, and shows a tray light.
using System.Diagnostics;
using System.Drawing.Drawing2D;
using System.IO.Compression;
using System.Net.Http;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Win32;

namespace RelatorRunner;

static class Program
{
    [STAThread]
    static void Main()
    {
        using var single = new Mutex(true, @"Local\RelatorRunner", out bool first);
        if (!first) { MessageBox.Show("Relator Runner is already running (see the tray, next to the clock).", "Relator Runner"); return; }
        ApplicationConfiguration.Initialize();
        Application.Run(new TrayApp());
    }
}

static class Paths
{
    public const string Repo = "dmytrolenivenko/relator";
    public const string Label = "relator-data";
    public static readonly string Home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "RelatorRunner");
    public static readonly string Runner = Path.Combine(Home, "runner");
    public static readonly string Log = Path.Combine(Home, "app.log");
    public static bool Installed => File.Exists(Path.Combine(Runner, ".runner"));
    public static string RunnerName => "relator-" + Regex.Replace(Environment.MachineName.ToLowerInvariant(), "[^a-z0-9-]", "-");

    public static string? GitBin()
    {
        foreach (var root in new[] {
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs") })
        {
            var bin = Path.Combine(root, "Git", "bin");
            if (File.Exists(Path.Combine(bin, "bash.exe"))) return bin;
        }
        return null;
    }
}

enum State { NotInstalled, Starting, Idle, Busy, Offline, Stopped }

sealed class TrayApp : ApplicationContext
{
    readonly NotifyIcon tray = new();
    readonly ToolStripMenuItem stateItem = new("…") { Enabled = false };
    readonly ToolStripMenuItem lastJobItem = new("Last job: none yet") { Enabled = false };
    readonly ToolStripMenuItem startupItem = new("Start with Windows");
    readonly ToolStripMenuItem awakeItem = new("Keep this PC awake");
    readonly ToolStripMenuItem stopItem = new("Stop the runner");
    readonly List<string> lines = new();
    readonly System.Windows.Forms.Timer watchdog = new() { Interval = 15_000 };
    readonly Control marshal = new();
    Process? proc;
    bool stopping;
    State state = State.Stopped;

    public TrayApp()
    {
        marshal.CreateControl(); // a handle on the UI thread: runner output arrives on other threads
        Directory.CreateDirectory(Paths.Home);
        var menu = new ContextMenuStrip();
        menu.Items.Add(stateItem);
        menu.Items.Add(lastJobItem);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Status and log…", null, (_, _) => ShowStatus());
        menu.Items.Add("Test parlamento.pt", null, async (_, _) => await TestParliament(true));
        menu.Items.Add("Open the runs on GitHub", null, (_, _) => Open($"https://github.com/{Paths.Repo}/actions"));
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(startupItem);
        menu.Items.Add(awakeItem);
        menu.Items.Add(stopItem);
        menu.Items.Add("Set up again…", null, (_, _) => ShowSetup());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Quit", null, (_, _) => Quit());
        startupItem.Click += (_, _) => { Startup.Set(!Startup.IsOn); startupItem.Checked = Startup.IsOn; };
        awakeItem.Click += (_, _) => { Awake.On = !Awake.On; awakeItem.Checked = Awake.On; };
        stopItem.Click += (_, _) => { if (proc is null) StartRunner(); else StopRunner(); };
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += (_, _) => ShowStatus();
        tray.Visible = true;
        Awake.On = true;
        awakeItem.Checked = true;
        startupItem.Checked = Startup.IsOn;
        watchdog.Tick += (_, _) => { if (!stopping && proc is null && Paths.Installed) StartRunner(); };
        watchdog.Start();

        if (Paths.Installed) { if (!Startup.IsOn) Startup.Set(true); startupItem.Checked = true; StartRunner(); }
        else { SetState(State.NotInstalled); ShowSetup(); }
    }

    // ── the runner process ────────────────────────────────────────────────────────────────────────────────────────────────
    void StartRunner()
    {
        if (proc is not null || !Paths.Installed) return;
        stopping = false;
        SetState(State.Starting);
        var psi = new ProcessStartInfo("cmd.exe", "/c run.cmd")
        {
            WorkingDirectory = Paths.Runner, UseShellExecute = false, CreateNoWindow = true,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
        // The runner finds `bash` (shell: bash) on its OWN PATH, not the jobs' .path file: Git Bash goes first here too
        // (28 Dec 2026: "bash: command not found" on the first job).
        if (Paths.GitBin() is { } git)
            psi.Environment["PATH"] = $"{git};{Path.Combine(Path.GetDirectoryName(git)!, "usr", "bin")};{Environment.GetEnvironmentVariable("PATH")}";
        try
        {
            proc = Process.Start(psi)!;
            proc.EnableRaisingEvents = true;
            proc.OutputDataReceived += (_, e) => { if (e.Data is not null) OnLine(e.Data); };
            proc.ErrorDataReceived += (_, e) => { if (e.Data is not null) OnLine(e.Data); };
            proc.BeginOutputReadLine();
            proc.BeginErrorReadLine();
            proc.Exited += (_, _) => Ui(() =>
            {
                proc = null;
                OnLine($"runner stopped (exit {SafeExit()})");
                SetState(stopping ? State.Stopped : State.Offline);  // the watchdog starts it again in 15 s
            });
        }
        catch (Exception ex) { OnLine("could not start the runner: " + ex.Message); proc = null; SetState(State.Offline); }
        stopItem.Text = "Stop the runner";
    }

    int SafeExit() { try { return proc?.ExitCode ?? 0; } catch { return -1; } }

    void StopRunner()
    {
        stopping = true;
        try { proc?.Kill(entireProcessTree: true); } catch { }
        proc = null;
        SetState(State.Stopped);
        stopItem.Text = "Start the runner";
    }

    void OnLine(string line)
    {
        line = line.Trim();
        if (line.Length == 0) return;
        var stamped = $"{DateTime.Now:yyyy-MM-dd HH:mm:ss}  {line}";
        lock (lines) { lines.Add(stamped); if (lines.Count > 400) lines.RemoveRange(0, 100); }
        try { File.AppendAllText(Paths.Log, stamped + Environment.NewLine); } catch { }
        Ui(() =>
        {
            if (line.Contains("Listening for Jobs")) SetState(State.Idle);
            else if (line.Contains("Running job:")) SetState(State.Busy);
            else if (Regex.Match(line, @"Job (.+) completed with result: (\w+)") is { Success: true } m)
            {
                lastJobItem.Text = $"Last job: {m.Groups[1].Value}, {m.Groups[2].Value} ({DateTime.Now:dd-MM HH:mm})";
                SetState(State.Idle);
                if (m.Groups[2].Value != "Succeeded") tray.ShowBalloonTip(8000, "Relator: data job " + m.Groups[2].Value, m.Groups[1].Value + ". Open the runs on GitHub for the reason.", ToolTipIcon.Warning);
            }
            else if (line.Contains("connect error") || line.Contains("Connection lost")) SetState(State.Offline);
        });
    }

    void SetState(State s)
    {
        state = s;
        var (text, color) = s switch
        {
            State.Idle => ("Online: waiting for the daily job", Color.FromArgb(46, 160, 67)),
            State.Busy => ("Working: downloading Parliament's data", Color.FromArgb(31, 111, 235)),
            State.Starting => ("Starting…", Color.FromArgb(210, 153, 34)),
            State.NotInstalled => ("Not set up yet", Color.FromArgb(210, 153, 34)),
            State.Stopped => ("Stopped", Color.Gray),
            _ => ("Offline: trying again", Color.FromArgb(207, 34, 46)),
        };
        stateItem.Text = text;
        var old = tray.Icon;
        tray.Icon = Dot(color);
        old?.Dispose();
        tray.Text = ("Relator Runner: " + text).Length > 63 ? ("Relator Runner: " + text)[..63] : "Relator Runner: " + text;
    }

    static Icon Dot(Color c)
    {
        using var bmp = new Bitmap(32, 32);
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);
            using var b = new SolidBrush(c);
            g.FillEllipse(b, 3, 3, 26, 26);
            using var p = new Pen(Color.White, 2);
            g.DrawEllipse(p, 3, 3, 26, 26);
            using var f = new Font("Segoe UI", 13, FontStyle.Bold, GraphicsUnit.Pixel);
            g.DrawString("R", f, Brushes.White, 9, 6);
        }
        var h = bmp.GetHicon();
        var icon = (Icon)Icon.FromHandle(h).Clone();
        DestroyIcon(h);
        return icon;
    }
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);

    void Ui(Action a) { if (marshal.InvokeRequired) marshal.BeginInvoke(a); else a(); }

    // ── windows ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    void ShowStatus()
    {
        string text;
        lock (lines) text = string.Join(Environment.NewLine, lines.TakeLast(200));
        var f = new Form { Text = "Relator Runner", Width = 820, Height = 520, StartPosition = FormStartPosition.CenterScreen };
        var head = new Label
        {
            Dock = DockStyle.Top, Height = 64, Padding = new Padding(10), Font = new Font("Segoe UI", 10),
            Text = $"{stateItem.Text}\r\nThis PC: {Paths.RunnerName} · label {Paths.Label} · {Paths.Runner}\r\n{lastJobItem.Text}"
        };
        var box = new TextBox { Dock = DockStyle.Fill, Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Both, WordWrap = false, Font = new Font("Consolas", 9), Text = text };
        f.Controls.Add(box);
        f.Controls.Add(head);
        f.Shown += (_, _) => { box.SelectionStart = box.TextLength; box.ScrollToCaret(); };
        f.Show();
    }

    void ShowSetup()
    {
        var f = new Form { Text = "Relator Runner: set up this PC", Width = 640, Height = 360, StartPosition = FormStartPosition.CenterScreen, FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false };
        var info = new Label
        {
            Left = 16, Top = 14, Width = 600, Height = 110, Font = new Font("Segoe UI", 10),
            Text = "This PC will download Parliament's data for Relator every day (parlamento.pt blocks GitHub's servers).\r\n\r\n" +
                   "1. Open the GitHub page below and copy the token shown after --token (it lasts one hour).\r\n" +
                   "2. Paste it here and press Install. Leave the PC on; the app starts with Windows."
        };
        var link = new LinkLabel { Left = 16, Top = 128, Width = 600, Text = $"https://github.com/{Paths.Repo}/settings/actions/runners/new?arch=x64&os=win" };
        link.LinkClicked += (_, _) => Open(link.Text);
        var token = new TextBox { Left = 16, Top = 160, Width = 590, Font = new Font("Consolas", 10), PlaceholderText = "registration token" };
        var status = new Label { Left = 16, Top = 196, Width = 600, Height = 70, Font = new Font("Segoe UI", 9) };
        var go = new Button { Left = 16, Top = 272, Width = 160, Height = 32, Text = "Install" };
        go.Click += async (_, _) =>
        {
            go.Enabled = false;
            try
            {
                StopRunner();
                await Setup.Install(token.Text.Trim(), s => Ui(() => status.Text = s));
                Startup.Set(true); startupItem.Checked = true;
                stopping = false;
                StartRunner();
                var ok = await TestParliament(false);
                status.Text = "Done. This PC is registered as " + Paths.RunnerName + ". " + (ok ? "parlamento.pt answers this PC: all set." : "But parlamento.pt did NOT answer this PC: see Test parlamento.pt.");
                go.Text = "Close"; go.Enabled = true; go.Click += (_, _) => f.Close();
            }
            catch (Exception ex) { status.Text = "Failed: " + ex.Message; go.Enabled = true; }
        };
        f.Controls.AddRange(new Control[] { info, link, token, status, go });
        f.Show();
    }

    async Task<bool> TestParliament(bool show)
    {
        string msg; bool ok = false;
        try
        {
            using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };
            http.DefaultRequestHeaders.UserAgent.ParseAdd("Mozilla/5.0 (relator.pt ingest)");
            var res = await http.GetAsync("https://www.parlamento.pt/Cidadania/Paginas/DAIniciativas.aspx");
            ok = res.IsSuccessStatusCode;
            msg = ok ? $"parlamento.pt answers this PC (HTTP {(int)res.StatusCode}). The daily download will work here."
                     : $"parlamento.pt refused this PC (HTTP {(int)res.StatusCode}). The daily download will fail here too.";
        }
        catch (Exception ex) { msg = "parlamento.pt could not be reached: " + ex.Message; }
        OnLine(msg);
        if (show) MessageBox.Show(msg, "Relator Runner", MessageBoxButtons.OK, ok ? MessageBoxIcon.Information : MessageBoxIcon.Warning);
        return ok;
    }

    static void Open(string url) { try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { } }

    void Quit()
    {
        if (MessageBox.Show("Quit? While it is off, the daily Relator data job waits for this PC (another runner may take it).", "Relator Runner", MessageBoxButtons.OKCancel) != DialogResult.OK) return;
        watchdog.Stop();
        StopRunner();
        Awake.On = false;
        tray.Visible = false;
        ExitThread();
    }
}

static class Setup
{
    public static async Task Install(string token, Action<string> say)
    {
        if (token.Length < 20) throw new Exception("paste the registration token from the GitHub page first.");

        say("Checking Git (the data job runs in Git Bash)…");
        if (Paths.GitBin() is null)
        {
            say("Git is missing: installing it with winget (a Windows prompt may ask to allow it)…");
            await Run("winget", "install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements", Paths.Home);
            if (Paths.GitBin() is null) throw new Exception("Git could not be installed. Install it from https://git-scm.com and press Install again.");
        }

        using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(10) };
        http.DefaultRequestHeaders.UserAgent.ParseAdd("RelatorRunner/1.0");
        say("Finding GitHub's latest runner…");
        using var rel = JsonDocument.Parse(await http.GetStringAsync("https://api.github.com/repos/actions/runner/releases/latest"));
        var version = rel.RootElement.GetProperty("tag_name").GetString()!.TrimStart('v');
        var body = rel.RootElement.GetProperty("body").GetString() ?? "";
        var sha = Regex.Match(body, @"<!-- BEGIN SHA win-x64 -->([0-9a-f]{64})<!-- END SHA win-x64 -->").Groups[1].Value;
        if (sha.Length != 64) throw new Exception("GitHub's release notes give no SHA-256 for the Windows runner: not installing an unchecked file.");
        var name = $"actions-runner-win-x64-{version}.zip";
        say($"Downloading the runner {version}…");
        var zip = await http.GetByteArrayAsync($"https://github.com/actions/runner/releases/download/v{version}/{name}");
        if (Convert.ToHexString(SHA256.HashData(zip)).ToLowerInvariant() != sha) throw new Exception("the downloaded runner does not match GitHub's SHA-256: not installed.");

        if (Directory.Exists(Paths.Runner) && File.Exists(Path.Combine(Paths.Runner, ".runner")))
        {
            say("Removing the old registration…");
            try { await Run(Path.Combine(Paths.Runner, "config.cmd"), $"remove --token {token}", Paths.Runner); } catch { }
        }
        Directory.CreateDirectory(Paths.Runner);
        say("Unpacking…");
        using (var ms = new MemoryStream(zip)) using (var za = new ZipArchive(ms)) za.ExtractToDirectory(Paths.Runner, overwriteFiles: true);

        say("Registering this PC with GitHub…");
        await Run(Path.Combine(Paths.Runner, "config.cmd"),
            $"--unattended --url https://github.com/{Paths.Repo} --token {token} --name {Paths.RunnerName} --labels {Paths.Label} --work _work --replace",
            Paths.Runner);
        if (!Paths.Installed) throw new Exception("the runner did not register (an expired token? it lasts one hour). Copy a new one and try again.");

        // The jobs' PATH: Git Bash first (the workflow says shell: bash), then Windows' own. Git must not turn LF into CRLF.
        var git = Paths.GitBin()!;
        var path = string.Join(';', new[] { git, Path.Combine(Path.GetDirectoryName(git)!, "usr", "bin") }
            .Concat((Environment.GetEnvironmentVariable("Path", EnvironmentVariableTarget.Machine) ?? "").Split(';'))
            .Concat((Environment.GetEnvironmentVariable("Path", EnvironmentVariableTarget.User) ?? "").Split(';'))
            .Where(p => p.Length > 0).Distinct(StringComparer.OrdinalIgnoreCase));
        File.WriteAllText(Path.Combine(Paths.Runner, ".path"), path);
        File.WriteAllText(Path.Combine(Paths.Runner, ".env"), "GIT_CONFIG_COUNT=1\nGIT_CONFIG_KEY_0=core.autocrlf\nGIT_CONFIG_VALUE_0=false\n");
        say("Registered.");
    }

    static async Task Run(string file, string args, string dir)
    {
        var p = Process.Start(new ProcessStartInfo(file, args) { WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true })!;
        var output = await p.StandardOutput.ReadToEndAsync() + await p.StandardError.ReadToEndAsync();
        await p.WaitForExitAsync();
        File.AppendAllText(Paths.Log, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss}  {Path.GetFileName(file)}: exit {p.ExitCode}{Environment.NewLine}{Regex.Replace(output, @"--token \S+", "--token ***")}{Environment.NewLine}");
        if (p.ExitCode != 0) throw new Exception($"{Path.GetFileName(file)} failed (exit {p.ExitCode}); see {Paths.Log}.");
    }
}

static class Startup
{
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Run", Name = "RelatorRunner";
    public static bool IsOn => Registry.CurrentUser.OpenSubKey(Key)?.GetValue(Name) is string;
    public static void Set(bool on)
    {
        using var k = Registry.CurrentUser.OpenSubKey(Key, writable: true)!;
        if (on) k.SetValue(Name, $"\"{Environment.ProcessPath}\""); else k.DeleteValue(Name, false);
    }
}

static class Awake
{
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
    const uint Continuous = 0x80000000, System = 0x00000001;
    static bool on;
    public static bool On
    {
        get => on;
        set { on = value; SetThreadExecutionState(value ? Continuous | System : Continuous); }
    }
}
