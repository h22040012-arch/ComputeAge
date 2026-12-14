using System;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Real
{
    static readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    static int result = 1;
    static string pass;
    static Form form;
    static void Log(string value)
    {
        File.AppendAllText(Path.Combine(root,"pass" + pass + ".log"), value + Environment.NewLine);
    }
    static void Abort(Exception error)
    {
        Log("ERROR: "+error.ToString());
        result = 1;
        if (form != null && !form.IsDisposed) form.BeginInvoke(new Action(form.Close));
    }

    [STAThread]
    static int Main(string[] args)
    {
        pass = args[0];
        try
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.ThreadException += (sender, e) => Abort(e.Exception);
            var shell = Assembly.LoadFrom(Path.Combine(root, "ComputeAge.exe"));
            var type = shell.GetType("GameWindow", true);
            object[] folders = { Path.Combine(root, "game"), Path.Combine(root, "profile") };
            using (form = (Form)Activator.CreateInstance(type, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public,
                                                        null, folders, null))
            {
                form.ShowInTaskbar = false;
                type.GetField("ChoosePath", BindingFlags.Instance|BindingFlags.NonPublic).SetValue(form,new Func<string,string>(name=>Path.Combine(root,name)));
                form.Opacity = 0;
                if (File.Exists(Path.Combine(root, "small"))) form.Size = new System.Drawing.Size(880, 530);
                var web = (WebView2)form.Controls[0];
                web.CoreWebView2InitializationCompleted += (sender, e) => {
                    if (!e.IsSuccess) { Abort(e.InitializationException); return; }
                    var core = web.CoreWebView2;
                    core.IsMuted = true;
                    core.NavigationStarting += (s,ev) => { Log("NAV "+ev.Uri.Substring(0,Math.Min(ev.Uri.Length,75))); };
                    core.DownloadStarting += (s,ev) => {
                        ev.ResultFilePath=Path.Combine(root, Path.GetFileName(ev.ResultFilePath));
                        ev.Handled=true;
                        Log("Download " + ev.ResultFilePath);
                    };
                    core.WebMessageReceived += async (s, msg) => {
                        try
                        {
                            string payload = msg.TryGetWebMessageAsString();
                            if(payload.StartsWith("ml.")||payload.StartsWith("export|"))return;
                            Log(payload);
                            if(payload.StartsWith("PROBE|")){
                                int port=int.Parse(payload.Substring(6));
                                var baseUrl="http://127.0.0.1:"+port;
                                using(var client=new System.Net.WebClient()){
                                  client.Proxy=null;
                                  await client.DownloadStringTaskAsync(baseUrl+"/v2/health/ready");
                                  string meta=await client.DownloadStringTaskAsync(baseUrl+"/v2/models/classifier");
                                  if(!meta.Contains("classifier"))throw new Exception("Metadata is missing");
                                  client.Headers["Content-Type"]="application/json";
                                  string response=await client.UploadStringTaskAsync(baseUrl+"/v2/models/classifier/infer","{\"inputs\":[{\"name\":\"features\",\"shape\":[1,4],\"datatype\":\"FP64\",\"data\":[5.1,3.5,1.4,0.2]}]}");
                                  if(!response.Contains("Iris-setosa"))throw new Exception("Wrong prediction");
                                  Log(response);
                                  core.PostWebMessageAsString("PROBED");
                                }
                            }
                            if(payload.StartsWith("STOPPED|")){
                                int port=int.Parse(payload.Substring(8));
                                using(var client=new System.Net.Sockets.TcpClient()){
                                   try{await client.ConnectAsync("127.0.0.1",port);}
                                   catch(System.Net.Sockets.SocketException){}
                                   if(client.Connected)throw new Exception("Native service still running");
                                   core.PostWebMessageAsString("CLOSED");
                                }
                            }
                            if(payload=="FILES"){
                               foreach(string name in new string[]{"model.json","metrics.jsonl","train.py"}){
                                  if(!File.Exists(Path.Combine(root,name)))throw new Exception("Missing download "+name);
                               }
                               core.PostWebMessageAsString("SAVED");
                            }
                            if (payload.StartsWith("FAIL")) { Abort(new Exception(payload)); return; }
                            if (payload == "DONE") { result = 0; return; }
                            if (payload=="home" || payload=="deployed" || payload=="lab" || payload=="restored" || payload=="term" || payload=="review")
                            {
                                using (var f = File.Create(Path.Combine(root, payload + ".png")))
                                    await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
                                core.PostWebMessageAsString("captured");
                            }
                            if (payload=="small" || payload=="fullscreen" || payload=="unfullscreen")
                            {
                                if (payload=="small") form.Size = new System.Drawing.Size(880, 530);
                                else type.GetMethod("SetFullscreen",BindingFlags.NonPublic | BindingFlags.Instance).Invoke(form,new object[]{payload=="fullscreen"});
                                await System.Threading.Tasks.Task.Delay(350);
                                core.PostWebMessageAsString("resized");
                            }
                        }
                        catch (Exception ex) { Abort(ex); }
                    };
                    core.NavigationCompleted += async (s, args2) => {
                        try
                        {
                            if (!args2.IsSuccess) throw new Exception("Navigation failed: " + args2.WebErrorStatus);
                            Log("WebView2 " + core.Environment.BrowserVersionString + " " + core.Source);
                            string setup = File.ReadAllText(Path.Combine(root, "probe.js"));
                            string answer = await core.ExecuteScriptAsync(setup.Replace("TEST_PASS", pass));
                            Log("Started JavaScript: " + answer);
                        }
                        catch (Exception ex) { Abort(ex); }
                    };
                };
                Application.Run(form);
            }
        }
        catch (Exception ex) { Abort(ex); }
        return result;
    }
}
