# 算力纪元 · Windows 桌面启动器

Windows 10 或 11 的 64 位版本需要 .NET Framework 4.6.2 或更高版本及 Microsoft Edge WebView2 运行时。游戏使用本地文件，运行时无需下载资源。缺少 WebView2 时，启动器会显示错误提示。

## 编译和打包

在源码目录运行 PowerShell 命令 `./build.ps1`。脚本使用系统自带的 .NET Framework C# 编译器及 curl.exe。首次构建从官方 NuGet CDN 获取 Microsoft.Web.WebView2 1.0.2903.40 并核对 SHA-256。也可提前将 `microsoft.web.webview2.1.0.2903.40.nupkg` 放在源码目录中离线编译。

将 dist 目录中的全部六个文件与 game 文件夹放在同一级目录。保留 WebView2 的许可证与通知。目录结构如下。

```text
ComputeAge.exe
Microsoft.Web.WebView2.Core.dll
Microsoft.Web.WebView2.WinForms.dll
WebView2Loader.dll
WebView2-LICENSE.txt
WebView2-NOTICE.txt
game/
    index.html
    ...
```

## 存档与窗口

启动器将游戏目录映射为 WebView2 的本地虚拟站点 `https://compute-age.example`。浏览器配置与 localStorage 保存在 `%LOCALAPPDATA%\ComputeAge\WebView2`。更新游戏时保持虚拟站点名称与配置目录不变，便于读取既有存档。

窗口默认显示为 16∶9，可拉伸或最大化。F11 切换全屏。页面可使用标准 Fullscreen API 控制全屏，也可调用 `window.chrome?.webview?.postMessage('quit')` 退出桌面程序。

## 验证

运行 `./build.ps1 -Test` 后，脚本会在独立的 check- 开头的临时目录中启动两次测试页，验证本地资源、跨进程存档、Web Audio 离线渲染、F11 切换、窗口尺寸恢复和退出消息。测试不读取正式存档。结果写入该临时目录的 result.txt。

## 版本 0.2

Inference.cs 提供可选的本机分类器服务，固定只监听 127.0.0.1 临时端口，支持有限的 HTTP/1.1 路径。玩家开启后转发请求给页面中实际部署的分类器，离开部署页时停止。ComputeAge.cs 负责启动与限定文件名的导出对话框。不同版本复用 WebView2 配置目录，游戏存档键相互独立。完整构建和实测说明见上一级 README.md。
