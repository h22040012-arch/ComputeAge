using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

// Opt-in laboratory endpoint. No external host binding, filesystem or shell commands.
// The exact trained model remains in the WebView. Each validated route is handled
// by the same inference function as the in-memory test in studio.js.
internal sealed class Inference : IDisposable
{
    readonly Form owner;
    readonly CoreWebView2 web;
    readonly ConcurrentDictionary<int,TaskCompletionSource<string>> pending =
        new ConcurrentDictionary<int,TaskCompletionSource<string>>();
    readonly SemaphoreSlim slots = new SemaphoreSlim(8,8);
    volatile TcpListener listener;
    static readonly UTF8Encoding utf = new UTF8Encoding(false,true);
    int number;
    const int limit = 256 * 1024;
    const string root = "/v2/models/classifier";
    public Inference(Form form, CoreWebView2 view) { owner=form; web=view; }
    public void Dispose()
    {
        var old=listener;
        listener=null;
        if(old!=null)old.Stop();
        foreach(var kv in pending)kv.Value.TrySetCanceled();
    }
    public void Receive(string msg)
    {
        if(msg=="ml.start")
        {
            Dispose();
            try
            {
                var tcp=new TcpListener(IPAddress.Loopback,0);
                tcp.ExclusiveAddressUse=true;
                tcp.Start(8);
                listener=tcp;
                int port=((IPEndPoint)tcp.LocalEndpoint).Port;
                web.PostWebMessageAsString("ml.ready|"+port);
                Listen(tcp,port);
            }
            catch { Dispose();web.PostWebMessageAsString("ml.error|无法启动本地端口。仍可执行内存推理。"); }
        }
        else if(msg=="ml.stop"){Dispose();}
        else if(msg.StartsWith("ml.result|",StringComparison.Ordinal))
        {
            string[] a=msg.Split(new char[]{'|'},4);
            int key;
            TaskCompletionSource<string> reply;
            if(a.Length==4 && Int32.TryParse(a[1],out key) && pending.TryGetValue(key,out reply))
                reply.TrySetResult(a[2]+"|"+a[3]);
        }
        else if(msg.StartsWith("ml.try|",StringComparison.Ordinal)&&listener!=null)
        {
            // Performs a real on-machine POST without giving page code a general HTTP client.
            Test(listener,msg.Substring(7));
        }
    }
    async void Test(TcpListener tcp,string body)
    {
        try
        {
            int port=((IPEndPoint)tcp.LocalEndpoint).Port;
            var query=(HttpWebRequest)WebRequest.Create("http://127.0.0.1:"+port+root+"/infer");
            query.Method="POST";
            query.ContentType="application/json";query.Proxy=null;
            query.AllowAutoRedirect=false;
            query.ServicePoint.Expect100Continue=false;
            byte[] bytes=utf.GetBytes(body);
            if(bytes.Length>limit)throw new InvalidDataException();
            query.ContentLength=bytes.Length;
            using(var io=await query.GetRequestStreamAsync())await io.WriteAsync(bytes,0,bytes.Length);
            WebResponse response;
            try {response=await query.GetResponseAsync();}
            catch(WebException e){if(e.Response==null)throw;response=e.Response;}
            using(response)
            using(var reader=new StreamReader(response.GetResponseStream(),utf))
            {
                var text=await reader.ReadToEndAsync();
                if(listener==tcp)web.PostWebMessageAsString("ml.test|"+(int)((HttpWebResponse)response).StatusCode+"|"+text);
            }
        }
        catch { if(listener==tcp && !owner.IsDisposed)web.PostWebMessageAsString("ml.test|503|{\"error\":\"本机请求未完成，请重新启动服务。\"}"); }
    }
    async void Listen(TcpListener tcp,int port)
    {
        while(listener==tcp)
        {
            try
            {
                var client=await tcp.AcceptTcpClientAsync().ConfigureAwait(false);
                if(listener!=tcp||!slots.Wait(0)){client.Close();continue;}
                Run(client,tcp,port);
            }
            catch(Exception)
            {
                if(listener!=tcp)return;
            }
            await Task.Delay(5).ConfigureAwait(false);
        }
    }
    async void Run(TcpClient client,TcpListener tcp,int port)
    {
        try
        {
            using(client)
            using(var timeout=new System.Threading.Timer(delegate(object _) {client.Close();},null,12000,Timeout.Infinite))
            using(var stream=client.GetStream())
            {
                string response;
                try { response=await Read(stream,tcp,port).ConfigureAwait(false); }
                catch { response="400|{\"error\":\"Malformed HTTP request\"}"; }
                int split=response.IndexOf('|');
                string code=response.Substring(0,split);
                string status=code=="200"?"OK":code=="404"?"Not Found":code=="413"?"Content Too Large":
                    code=="415"?"Unsupported Media Type":code=="403"?"Forbidden":code=="503"?"Service Unavailable":"Bad Request";
                byte[] json=utf.GetBytes(response.Substring(split+1));
                string header="HTTP/1.1 "+code+" "+status+"\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: "+json.Length+
                    "\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
                byte[] line=Encoding.ASCII.GetBytes(header);
                await stream.WriteAsync(line,0,line.Length).ConfigureAwait(false);
                await stream.WriteAsync(json,0,json.Length).ConfigureAwait(false);
            }
        }
        catch { /* Timeout or a disconnected local client. */ }
        finally {slots.Release();}
    }
    async Task<string> Read(NetworkStream io,TcpListener tcp,int port)
    {
        const string bad="400|{\"error\":\"Invalid request\"}";
        const string unavailable="503|{\"error\":\"Model not ready\"}";
        byte[] buf=new byte[8192];
        int length=0,cut=-1;
        while(length<buf.Length)
        {
            int n=await io.ReadAsync(buf,length,buf.Length-length).ConfigureAwait(false);
            if(n==0)return bad;
            var start=Math.Max(0,length-3);length+=n;
            for(int i=start;i<=length-4;i++)if(buf[i]==13&&buf[i+1]==10&&buf[i+2]==13&&buf[i+3]==10){cut=i;break;}
            if(cut>=0)break;
        }
        if(cut<0)return bad;
        string[] lines=Encoding.ASCII.GetString(buf,0,cut).Split(new string[]{"\r\n"},StringSplitOptions.None);
        string[] first=lines[0].Split(' ');
        if(first.Length!=3||first[2]!="HTTP/1.1")return bad;
        var headers=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
        for(int i=1;i<lines.Length;i++)
        {
            int p=lines[i].IndexOf(':');
            if(p<=0)return bad;
            headers.Add(lines[i].Substring(0,p).Trim(),lines[i].Substring(p+1).Trim());
        }
        if(!headers.ContainsKey("Host")||(headers["Host"]!="127.0.0.1:"+port&&headers["Host"]!="localhost:"+port)
            ||headers.ContainsKey("Origin")||headers.ContainsKey("Transfer-Encoding"))
            return "403|{\"error\":\"Local HTTP client required\"}";
        string method=first[0],path=first[1];
        if(!((method=="GET"&&(path=="/v2"||path=="/v2/health/live"||path=="/v2/health/ready"||path==root||path==root+"/ready"))
           ||(method=="POST"&&path==root+"/infer")))return "404|{\"error\":\"Unknown route\"}";
        string text="";
        if(method=="POST")
        {
            if(!headers.ContainsKey("Content-Type")||headers["Content-Type"].Split(';')[0].Trim().ToLowerInvariant()!="application/json")
                return "415|{\"error\":\"Expected application/json\"}";
            int size;
            if(!headers.ContainsKey("Content-Length")||!Int32.TryParse(headers["Content-Length"],out size)||size<0)return bad;
            if(size>limit)return "413|{\"error\":\"Maximum body size is 256 KiB\"}";
            if(headers.ContainsKey("Expect")&&headers["Expect"].ToLowerInvariant()=="100-continue")
            {
                var ack=Encoding.ASCII.GetBytes("HTTP/1.1 100 Continue\r\n\r\n");
                await io.WriteAsync(ack,0,ack.Length).ConfigureAwait(false);
            }
            var body=new byte[size];
            int read=length-cut-4;
            if(read>size)return bad;
            Buffer.BlockCopy(buf,cut+4,body,0,read);
            while(read<size)
            {
                int n=await io.ReadAsync(body,read,size-read).ConfigureAwait(false);
                if(n==0)return bad;
                read+=n;
            }
            text=utf.GetString(body);
        }
        if(listener!=tcp)return unavailable;
        int id=Interlocked.Increment(ref number);
        var promise=new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        pending[id]=promise;
        try
        {
            owner.BeginInvoke(new Action(delegate {
                if(listener!=tcp||owner.IsDisposed)return;
                try{web.PostWebMessageAsString("ml.request|"+id+"|"+path+"|"+text);}
                catch{promise.TrySetCanceled();}
            }));
            if(await Task.WhenAny(promise.Task,Task.Delay(5000)).ConfigureAwait(false)!=promise.Task||promise.Task.IsCanceled)return unavailable;
            return await promise.Task.ConfigureAwait(false);
        }
        finally {TaskCompletionSource<string> tmp;pending.TryRemove(id,out tmp);}
    }
}

