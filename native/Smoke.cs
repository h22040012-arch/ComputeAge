using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

internal static class Smoke
{
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Log = Path.Combine(Root, "result.txt");
    static GameWindow window;

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        int result = 1;
        File.WriteAllText(Log, "Startup " + args[0] + "\r\n");
        using (window = new GameWindow(Path.Combine(Root, "game"), Path.Combine(Root, "profile")))
        {
            window.ShowInTaskbar = false;
            window.Opacity = 0;
            window.View.CoreWebView2InitializationCompleted += (sender, e) => {
                if (!e.IsSuccess)
                {
                    File.AppendAllText(Log, e.InitializationException.ToString());
                    window.Close();
                    return;
                }
                window.View.CoreWebView2.WebMessageReceived += async (s, message) => {
                    string payload = message.TryGetWebMessageAsString();
                    if (payload == "quit") return;
                    try
                    {
                        File.AppendAllText(Log, payload + "\r\n");
                        Check(payload == "https://compute-age.example asset-ok " + args[0] + " true", "Local origin, assets, storage and audio");
                        await TestWindow();
                        result = 0;
                        await window.View.ExecuteScriptAsync("window.chrome.webview.postMessage('quit')");
                    }
                    catch (Exception ex)
                    {
                        if (result != 0) File.AppendAllText(Log, ex.ToString());
                        if (!window.IsDisposed) window.Close();
                    }
                };
            };
            Application.Run(window);
        }
        return result;
    }

    static void Check(bool condition, string title)
    {
        if (!condition) throw new Exception(title + " failed");
        File.AppendAllText(Log, title + " passed\r\n");
    }

    delegate bool ChildCallback(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")]
    static extern bool EnumChildWindows(IntPtr hwnd, ChildCallback callback, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassName(IntPtr hwnd, StringBuilder className, int length);
    [DllImport("user32.dll")]
    static extern bool PostMessage(IntPtr hwnd, int message, IntPtr key, IntPtr data);

    static async Task PressF11()
    {
        // Send the test key exclusively to this test window's embedded renderer.
        IntPtr renderer = IntPtr.Zero;
        EnumChildWindows(window.View.Handle, delegate(IntPtr child, IntPtr unused) {
            var className = new StringBuilder(256);
            GetClassName(child, className, className.Capacity);
            if (className.ToString() == "Chrome_WidgetWin_1") renderer = child;
            return true;
        }, IntPtr.Zero);
        Check(renderer != IntPtr.Zero, "Embedded browser");
        var f11 = new IntPtr((int)Keys.F11);
        PostMessage(renderer, 0x100, f11, new IntPtr(0x00570001));
        PostMessage(renderer, 0x101, f11, new IntPtr(unchecked((int)0xc0570001)));
        await Task.Delay(300);
    }

    static async Task TestWindow()
    {
        await Task.Delay(100);
        Check(window.ClientSize.Width * 9 == window.ClientSize.Height * 16, "16:9 client area");
        var original = window.Bounds;
        await PressF11();
        Check(window.Fullscreen && window.Bounds == Screen.FromControl(window).Bounds, "F11 in embedded browser");
        await PressF11();
        Check(window.Bounds == original, "Restoring original size");
        window.WindowState = FormWindowState.Maximized;
        window.SetFullscreen(true);
        window.SetFullscreen(false);
        Check(window.WindowState == FormWindowState.Maximized, "Restoring maximized size");
    }
}


