using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("算力纪元")]
[assembly: AssemblyProduct("Compute Age")]
[assembly: AssemblyDescription("算力纪元   ·   COMPUTE AGE")]
[assembly: AssemblyVersion("0.2.0.0")]
[assembly: AssemblyFileVersion("0.2.0.0")]

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        string game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game");
        if (!File.Exists(Path.Combine(game, "index.html")))
        {
            MessageBox.Show("找不到 game\\index.html。请完整解压游戏文件夹后再运行。", "算力纪元",
                            MessageBoxButtons.OK, MessageBoxIcon.Warning);
            return;
        }
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                      "ComputeAge", "WebView2");
        try
        {
            using (GameWindow window = new GameWindow(game, profile))
                Application.Run(window);
        }
        catch (Exception ex)
        {
            ShowError(ex);
        }
    }

    internal static void ShowError(Exception ex)
    {
        MessageBox.Show("无法启动游戏。请检查游戏目录是否完整，并确认已安装 Microsoft Edge WebView2 运行时。\r\n\r\n"
                        + ex.GetBaseException().Message, "算力纪元", MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
}

internal sealed class GameWindow : Form
{
    const string Host = "compute-age.example";
    readonly string game;
    readonly string profile;
    internal readonly WebView2 View = new WebView2();
    Rectangle previousBounds;
    FormWindowState previousState;
    internal bool Fullscreen { get; private set; }
    bool f11Down;
    // The test harness can redirect the file chooser to its own isolated folder.
    internal Func<string, string> ChoosePath;

    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);

    [DllImport("user32.dll")]
    static extern uint GetDpiForWindow(IntPtr hwnd);

    // WebView2 uses CSS pixels. On high-DPI screens the physical window can be
    // large enough to play while the CSS viewport is still too small for the HUD.
    void FitGame()
    {
        if (IsDisposed || Disposing || !View.IsHandleCreated || View.CoreWebView2 == null ||
            View.ClientSize.Width <= 0 || View.ClientSize.Height <= 0 || WindowState == FormWindowState.Minimized)
            return;
        double scale;
        try { scale = GetDpiForWindow(View.Handle) / 96.0; }
        catch (EntryPointNotFoundException) { using (var g = View.CreateGraphics()) scale = g.DpiX / 96.0; }
        double fit = Math.Min(View.ClientSize.Width / 1280.0, View.ClientSize.Height / 720.0);
        double zoom = Math.Max(0.15, Math.Min(1.0, fit / Math.Max(1, scale)));
        if (Math.Abs(View.ZoomFactor - zoom) > 0.0001) View.ZoomFactor = zoom;
    }

    internal GameWindow(string gameFolder, string userData)
    {
        game = gameFolder;
        profile = userData;
        ChoosePath = AskForPath;
        Text = "算力纪元     ·     COMPUTE AGE";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(9, 15, 18);
        AutoScaleMode = AutoScaleMode.None;
        StartPosition = FormStartPosition.CenterScreen;
        Rectangle area = Screen.FromPoint(Cursor.Position).WorkingArea;
        int unit = Math.Min((int)(area.Width * 0.92 / 16), (int)(area.Height * 0.89 / 9));
        ClientSize = new Size(unit * 16, unit * 9);
        MinimumSize = new Size(Math.Min(880, Width), Math.Min(530, Height));
        View.Dock = DockStyle.Fill;
        View.DefaultBackgroundColor = BackColor;
        View.AllowExternalDrop = false;
        View.KeyDown += OnShortcut;
        View.KeyUp += delegate(object sender, KeyEventArgs e) { if (e.KeyCode == Keys.F11) f11Down = false; };
        Deactivate += delegate { f11Down = false; };
        Controls.Add(View);
    }

    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        int dark = 1;
        DwmSetWindowAttribute(Handle, 20, ref dark, sizeof(int));
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try { await StartGame(); }
        catch (Exception ex)
        {
            if (IsDisposed || Disposing) return;
            Program.ShowError(ex);
            Close();
        }
    }

    async Task StartGame()
    {
        var environment = await CoreWebView2Environment.CreateAsync(null, profile);
        if (IsDisposed || Disposing) return;
        await View.EnsureCoreWebView2Async(environment);
        if (IsDisposed || Disposing) return;
        CoreWebView2 core = View.CoreWebView2;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.IsZoomControlEnabled = false;
        core.Settings.IsPinchZoomEnabled = false;
        core.Settings.IsSwipeNavigationEnabled = false;
        core.Settings.AreHostObjectsAllowed = false;
        core.Settings.IsPasswordAutosaveEnabled = false;
        core.Settings.IsGeneralAutofillEnabled = false;
        View.Resize += delegate { FitGame(); };
        FitGame();
        core.SetVirtualHostNameToFolderMapping(Host, game, CoreWebView2HostResourceAccessKind.DenyCors);
        var inference = new Inference(this, core);
        FormClosed += delegate { inference.Dispose(); };
        Disposed += delegate { inference.Dispose(); };
        core.NewWindowRequested += delegate(object sender, CoreWebView2NewWindowRequestedEventArgs e) { e.Handled = true; };
        core.NavigationStarting += delegate(object sender, CoreWebView2NavigationStartingEventArgs e) {
            if (!IsLocal(e.Uri)) e.Cancel = true;
            else inference.Dispose();
        };
        core.WebMessageReceived += delegate(object sender, CoreWebView2WebMessageReceivedEventArgs e) {
            if (!IsLocal(e.Source)) return;
            string message;
            try { message = e.TryGetWebMessageAsString(); } catch { return; }
            if (message == "quit") BeginInvoke(new Action(Close));
            else if (message != null && message.StartsWith("export|",StringComparison.Ordinal))
                BeginInvoke(new Action(delegate { Export(message); }));
            else if (message != null && message.StartsWith("ml.",StringComparison.Ordinal)) inference.Receive(message);
        };
        core.WindowCloseRequested += delegate { BeginInvoke(new Action(Close)); };
        core.ContainsFullScreenElementChanged += delegate {
            SetFullscreen(core.ContainsFullScreenElement);
        };
        core.NavigationCompleted += delegate { if (!IsDisposed) { FitGame(); View.Focus(); } };
        core.Navigate("https://" + Host + "/index.html");
    }

    string AskForPath(string name)
    {
        using (var d = new SaveFileDialog()) {
            string ext=Path.GetExtension(name).TrimStart('.');
            d.FileName=name;
            d.DefaultExt=ext;
            d.Filter=ext.ToUpperInvariant()+" (*."+ext+")|*."+ext;
            d.Title="导出工程文件";
            d.RestoreDirectory=true;
            d.OverwritePrompt=true;
            return d.ShowDialog(this)==DialogResult.OK?d.FileName:null;
        }
    }

    void Export(string message)
    {
        var fields=message.Split(new char[]{'|'},3);
        if (fields.Length!=3 || !System.Text.RegularExpressions.Regex.IsMatch(fields[1],
            @"\A(?:train\.py|smoke\.sbatch|J[0-9]{3}\.sbatch|data\.csv|metrics\.jsonl|(?:config|model|request|response)\.json)\z"))return;
        try {
            var path=ChoosePath(fields[1]);
            if(!String.IsNullOrEmpty(path))
                File.WriteAllText(path,fields[2].Replace("\r\n","\n"),new System.Text.UTF8Encoding(false));
        } catch(Exception ex) {
            MessageBox.Show(this,"文件导出失败。"+ex.Message,"算力纪元",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }

    static bool IsLocal(string url)
    {
        Uri uri;
        return Uri.TryCreate(url, UriKind.Absolute, out uri) && uri.Scheme == "https"
               && uri.Host == Host && uri.IsDefaultPort;
    }

    internal void OnShortcut(object sender, KeyEventArgs e)
    {
        if (e.KeyCode != Keys.F11 || e.Modifiers != Keys.None) return;
        e.Handled = e.SuppressKeyPress = true;
        if (f11Down) return;
        f11Down = true;
        // Let WebView2 finish processing the accelerator before changing window geometry.
        BeginInvoke(new Action(delegate {
            if (IsDisposed || Disposing) return;
            var core = View.CoreWebView2;
            if (core != null && core.ContainsFullScreenElement)
                core.ExecuteScriptAsync("document.exitFullscreen()");
            else
                SetFullscreen(!Fullscreen);
        }));
    }

    internal void SetFullscreen(bool enabled)
    {
        if (Fullscreen == enabled || IsDisposed || Disposing) return;
        Fullscreen = enabled;
        if (enabled)
        {
            Rectangle monitor = Screen.FromControl(this).Bounds;
            previousState = WindowState;
            previousBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = monitor;
        }
        else
        {
            WindowState = FormWindowState.Normal;
            FormBorderStyle = FormBorderStyle.Sizable;
            Bounds = previousBounds;
            WindowState = previousState;
        }
        View.Focus();
    }
}
