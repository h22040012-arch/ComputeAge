# 算力纪元 · 接续卡

- 当前 0.3.0。G 选购 50 款设备，K 进入 5 张实训工单。旧版进度只读迁移，GPU 列表只能追加，不能重排。
- 机房调度看 game/sim.js，脚本预检看 terminal.js。入口和存档在 main.js、map.js、screens.js。
- 采购与账本看 company.js，GPU 参数和显存公式在 hardware.js。带教看 academy.js、field.js 与 field.css。
- 训练及 HTTP 看 studio.js，Transformer 看 decoder.js 和 engineering/lm/train_lm.py。Windows 看 native/。
- 0.3 已验证 7 组 JS、Windows 启动及 WebView2 双次运行。万卡、计费、显存和通信为模拟或估算，Iris 在本机执行。
- 待选方向为可导入脱敏实测日志、对比估算偏差。按最新需求决定，勿直接启动。
- 日常用 node tools/dev.cjs，发布前加 --all，Windows 打包见 tools/package.ps1。版本历史查 git log。
