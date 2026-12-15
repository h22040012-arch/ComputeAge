# 算力纪元 · Compute Age

一款以 AI 数据中心运营为题材的经营与工程实训游戏。接管 10,240 张 GPU 的训练集群，调度作业，处理故障，也可以经营自己的云算力公司。

**[下载 Windows x64 版 0.3](https://github.com/h22040012-arch/ComputeAge/raw/refs/heads/main/releases/0.3/ComputeAge-0.3-Windows-x64.zip)**　·　[工程实践手册](GUIDE.md)　·　[快速上手](README.txt)　·　[开发与发行说明](docs/0.1-development.md)

![工程实训](docs/images/field-0.3.png)

## 开始游戏

下载 Windows 压缩包，完整解压后运行 `ComputeAge-03/ComputeAge.exe`。适用于 Windows 10 / 11 x64，依赖 .NET Framework 4.6.2+ 和 Edge WebView2 Runtime。体验版未签名。桌面程序与浏览器版分开保存进度，0.1 的存档也会保留。

| 入口 | 可以做什么 |
| --- | --- |
| B 公司经营 | 在算力出租与按量推理间分配自有设备，招聘工程师，查看现金流 |
| G 显卡商店 | 筛选和比较 50 款 GPU，按容量试算部署可行性 |
| K 工程实训 | 练习选卡、训练显存、多机启动、通信排障和接口验收 |
| T 作业工作台 | 编辑脚本、预检资源，练习 Slurm 排队和故障恢复 |
| L 模型工程 | 训练分类模型、启动本机推理服务、导入 PyTorch 记录、运行小型 Transformer |
| M 集群监控 | 检查利用率、通信和功率，安排迁移与维修 |

托管集群与商业收益使用模拟数据。分类训练和推理使用本机 CPU。微型 Transformer 附有真实权重、训练记录、检查点恢复脚本和复现说明。首次打开游戏可以跟随工程师林澈完成派单，也可以随时关闭提示。

![模型工程实验室](docs/images/transformer.png)

## 版本归档

| 版本 | 可执行程序 | 源码 | 截图 |
| --- | --- | --- | --- |
| 0.3 | [Windows x64](releases/0.3/ComputeAge-0.3-Windows-x64.zip) | [源码包](releases/0.3/ComputeAge-0.3-Source.zip) | [实训](docs/images/field-0.3.png) · [商店](docs/images/shop-0.3.png) |
| 0.2 | [Windows x64](releases/0.2/ComputeAge-0.2-Windows-x64.zip) | [源码包](releases/0.2/ComputeAge-0.2-Source.zip) | [机房](docs/images/cluster.png) · [显卡商店](docs/images/shop.png) · [训练](docs/images/transformer.png) |
| 0.1 | [Windows x64](releases/0.1/ComputeAge-Windows-x64.zip) | [源码包](releases/0.1/ComputeAge-Source.zip) | [机房](docs/images/cluster-0.1.png) · [实验室](docs/images/lab-0.1.png) |

[下载包 SHA-256 校验值](releases/SHA256SUMS.txt)　·　[WebView2 许可](docs/WebView2-LICENSE.txt)　·　[第三方通知](docs/WebView2-NOTICE.txt)　·　[数据与模型说明](game/studio.md)

## 换电脑继续开发

首次在另一台电脑上使用 Git 获取完整工程和提交历史。

```sh
git clone https://github.com/h22040012-arch/ComputeAge.git
cd ComputeAge
git status --short --branch
git log -3 --oneline
```

已有本地仓库时，先进入该目录检查 `git status`。工作区干净且位于 `main` 时，执行 `git pull --ff-only origin main` 获取最新进度。打开 `game/index.html` 即可预览。`releases/` 里的压缩包保留的是对应版本发布时的内容。

换机前先测试、提交并推送当前改动。可用 `git rev-parse HEAD` 和 `git ls-remote origin refs/heads/main` 核对两边的提交号。若两台电脑都已提交，先用 `git fetch origin` 和 `git log --left-right --oneline HEAD...origin/main` 查看差异，合并并验证后再推送。游戏存档、依赖环境和未提交的本地改动不会通过 Git 自动转移。

## 源码与构建

完整玩法、参数、运行样例、第三方来源与美术记录见本目录 `GUIDE.md`。不需要构建工具即可直接用新版 Chrome 或 Edge 打开 `game/index.html`。Win32 桌面端提供全屏、文件保存和本机分类推理服务。

### 目录

- `game/sim.js` 调度数值与队列。`terminal.js` 解析有限的 Slurm 模板。`screens.js` 使用同一份估算结果说明显存与通信。
- `game/main.js`、`map.js`、`screens.js`、`review.js` 管理场景、班次和存档。`academy.js` 包含工程案例与林澈的引导。
- `game/company.js` 负责硬件、计价、采购交付、账本与雇员。硬件参数和经营系数分别查阅 `GUIDE.md`。
- `game/studio.js` 同时提供模型工程 UI、Node.js 训练与独立 HTTP 服务。`game/lab.js` 为神经网络入门实验。
- `game/decoder.js` 实现权重校验、日志解析和增量解码，`decoder-ui.js` 提供交互，`lm-builtin.js` 内嵌 `engineering/lm/decoder.json` 供离线读取。
- `engineering` 附真实训练脚本与制品。`native` 为桌面端源码。`tests` 含模拟器、训练、HTTP 契约、浏览器交互及跨实现测试。

### 快速接续

拉取后运行 `node tools/dev.cjs --status`，一次查看当前进度和模块位置。修改后用 `node tools/dev.cjs --plan` 查看将运行哪些测试，用 `node tools/dev.cjs` 执行。范围包含已暂存、未暂存和未跟踪的源文件。未知模块默认全测，纯文档无需游戏回归。工具不会执行 Git 写操作。

版本发布前运行 `node tools/dev.cjs --all`。审核并暂存项目文件后，在 Git 工作目录执行 `.\tools\package.ps1 -OutDir .\release\build`。脚本从桌面程序集版本取版本号，运行启动器检查，从已跟踪的工程文件生成 Windows 与源码压缩包，逐文件验证 SHA-256。输出目录中已有同名文件时停止。源码包省略旧归档和网页展示截图。桌面服务、存档恢复的额外检查见下方。

### 构建 Windows 版

在源码根目录运行 PowerShell。首次构建从 NuGet 获取固定版本的 WebView2 SDK，详见 `native/README.md`。使用新的空输出目录。

```powershell
.\native\build.ps1 -Test
New-Item -ItemType Directory release
Copy-Item native/dist/* release/
Copy-Item game,engineering -Destination release -Recurse
Copy-Item README.txt,GUIDE.md -Destination release
.\release\ComputeAge.exe
```

`native/realcheck/run.ps1` 在构建完成后可选执行。它直接调用 `native/dist` 的程序和 DLL，并复制 `game` 到新的独立测试目录。它会在测试存档启动程序两次，导出样例、检查临时本地 HTTP 端口、关闭服务、验证存档与小模型输出，结果保存在生成的 run- 开头的目录。测试用文件选择器把文件直接写到该目录。游戏正常运行的导出动作会弹出保存对话框。

### 运行测试

使用 Node.js 24 测试。前两项没有额外依赖。后五项用 Playwright 和已安装的 Chrome，在源码副本中可以用 npm 安装测试依赖。

```powershell
node tests/sim-test.js
node tests/studio-test.js
npm install --no-save playwright
node tests/company-test.js
node tests/terminal-test.js
node tests/v2test.js
node tests/field-test.js
node tests/decoder-test.js
```

激活独立 Python 环境后可用 `python engineering/run_cpu.py` 进行本机 DDP 验证。训练小型 Transformer 及恢复步骤见手册。用新制品替换游戏中的默认示例前，请一并更新测试、手册及示例数据，核对序列长度、层数、参数名与词表。
