# 算力纪元 0.3 · 工程实践手册

Windows x64 工程体验版　·　2026 年 12 月 15 日

## 先完成一次交付

解压完整目录并运行 `ComputeAge.exe`。游戏开局暂停。点击林澈的提示可执行对应操作，点 × 关闭所有向导，在机房左下角可重新开启。向导按当前资源、作业状态和页面提供预设提示。它不会把数据发给在线助手。

1. 选择「极光 70B」，对比 32 卡和 1,280 卡。打开「高级设置 → 核算显存、步时与通信」查看每项代入值。分散放置增加了同步时间。切回紧凑放置后再提交。
2. 点 `sbatch`，核对节点数量和每机进程，做一次预检，再正式提交。关闭窗口后按空格推进时钟。打开「集群监控」确认分配、带宽和交付时间。遇到告警先查区里有哪些作业，再决定是否保存和迁移。
3. 按 B 进入公司，分配自有的 8 张卡。推进 1 天，用账本复算卡时费与推理收入。调整定价后再看出租率与净额。按 G 可以采购设备。公司日期与托管机房的班次时钟分别推进。
4. 按 L 训练一个分类器，导出模型并部署，在原始输入中改动花瓣长度再请求一次。试着故意把张量的形状改错，观察错误信息。第 04 页提供微型 Transformer 实验。
5. 打开「案例库」。看表格和时间线，先写下判断，再回答三道题。答错会有定位提示，答题进度会保存。完成后可以重练。

| 入口 | 实际运行内容 | 边界 |
| --- | --- | --- |
| 机房、作业工作台 | 10,240 卡资源分配、数值估算、队列状态转换、模板校验 | 本机没有启动 Slurm、NCCL 或 405B 训练。日志标明模拟，未编造收敛曲线 |
| 模型工程 01–03 | 本机 CPU 上的分类训练、实际评估、制品校验、内存部署、版本回滚与 HTTP 推理 | 自研 softmax 回归，接口遵循 KServe V2 的 JSON 子集 |
| 模型工程 04 | 用真实 PyTorch 输出的权重逐字符计算，读取真实日志并比较验证损失 | 示例语料为合成的短工单。重新训练在附带的独立 Python 脚本中进行 |
| `engineering/train.py` | 两进程梯度同步、线性回归、MSE 归约 | 已实测单机 CPU。双机 GPU 需外部集群，未实测 |
| 公司与商店 | 根据设备、价格、人员与需求逐日结算 | 模拟客户及星澜 32B 与本机实验独立，无真实交易，不发放云额度 |

**快捷键**　B 公司　G 商店　T 作业　L 模型　M 监控　J 事件　H 手册　空格暂停或继续　1 / 2 / 3 调速　F11 全屏　Esc 返回或设置。弹窗开启时托管时钟自动暂停。默认来单和故障也会暂停。

**存档**　Windows 版用 `%LOCALAPPDATA%\ComputeAge\WebView2` 下的本地存储，0.3 使用 `computeAge.v3.0`。同一存储空间首次读取时会尝试迁移 `computeAge.v2.0`，旧进度保留，两版后续各自保存。0.1 的存档保持独立。班次重开保留公司与实训进度。浏览器文件版和桌面版使用不同存储。若需在其他设备使用模型，请主动导出制品。

## 从实际案例还原判断过程

### 训练规模扩了一倍，总吞吐怎样变化

[Meta《The Llama 3 Herd of Models》表 4](https://arxiv.org/pdf/2407.21783#page=10) 列出的 405B 配置中，8,192 卡每卡 430 TFLOP/s，16,384 卡每卡 400 TFLOP/s，序列长度均为 8,192。新配置总吞吐约为原来的 1.86 倍。序列扩到 131,072 时，TP、CP、PP、DP 分别为 8、16、16、8。玩家可以从四个维度复核总进程数。论文使用的 MFU 与游戏的扩展效率分母不同。

### 所有人都在等集合通信，先排查谁

[论文第 13 至 14 页](https://arxiv.org/pdf/2407.21783#page=13) 记录了 54 天窗口内 466 次作业中断，其中 419 次属意外中断。慢进程也可能让大量 GPU 看似卡在通信上。练习中的 4 个 rank 是教学构造，时钟已对齐，不能当成原始追踪。核对进程组、集合序号、数据量和到达顺序，再用数据加载、存储和 GPU 时间线解释偏差。真实追踪可参阅 [PyTorch Flight Recorder](https://docs.pytorch.org/tutorials/unstable/flight_recorder_tutorial.html)。

### Xid 94 与恢复点

[NVIDIA Xid 目录](https://docs.nvidia.com/deploy/xid-errors/latest/analyzing-xid-catalog.html) 对 Xid 94 的说明将影响限定在发生错误的应用。实训假设固定成员作业的一个进程退出，训练程序随之失败。此时只能从完成提交并校验过的检查点恢复。练习中的编号、时间和恢复记录为合成材料。游戏主机房按区离线的事件是另一种故障情境。

### API 成本

案例按 [Together AI 的计价方式](https://www.together.ai/pricing) 区分输入与输出 token。每小时 3,000 个请求分别带来 600 万输入与 150 万输出 token，游戏费率下收入 4.20 美元。扣掉案例单列的增量成本 0.32 美元，贡献为 3.88 美元。出租若能满载，3.99 美元的卡时收入更有利。改变出租率会改变结论。

## 集群调度模型

这里模拟的是一个训练班次。每单只覆盖一段训练，交付 405B 订单表示完成指定的 token 数。游戏不会连接真实集群，也不会在本机训练这些大模型。场景、订单、性能系数和积分均为游戏设定，不能用于采购或容量承诺。

### 从第一单看调度

首关选择「极光 70B」，使用 1,280 卡、紧凑部署和 15 分钟检查点。单卡约需 56.91 GB，预计 38 分钟完成，距离截止还有 34 分钟余量。试着改为 32 卡，显存需求升至 82.5 GB，超过单卡上限。换成分散部署，比较跨区同步怎样改变预计耗时。

| 班次 | 时长 | 交付目标 | 初始积分 | 电价（CR/kWh） | 故障次数 |
|---|---:|---:|---:|---:|---:|
| 首班接管 | 300 分钟 | 11 单中完成 9 单 | 12,000 | 0.60 | 1 |
| 并发高峰 | 330 分钟 | 13 单中完成 11 单 | 9,000 | 1.00 | 2 |
| 极限交付 | 360 分钟 | 15 单中完成 14 单 | 6,000 | 1.50 | 3 |

到截止分钟刚好完成也能拿到全额报酬。所有逾期订单，包括未派发的订单，扣除报酬的 25%。过程中可暂时透支。按时交付数达标且余额非负时立即通关。剩余订单已无法补足目标、订单耗尽或班次结束仍未达标时判负。

### 资源与显存

全场 8 个区，每区 160 节点，每节点 8 卡，共 10,240 卡。按整节点分配。参考 [NVIDIA DGX H100 用户指南](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html)，每节点共有 640 GB 显存，单卡上限 80 GB，集群网卡标称速率最高 400 Gb/s。游戏的区划和网络争用是简化设定。

设模型为 N 十亿参数，使用 G 张卡，模型并行度为 M，数据并行副本数为 D = G/M。按 [Megatron Core 分布式优化器的 BF16 参数、FP32 梯度配置](https://docs.nvidia.com/megatron/dist-optimizer)，单卡显存估算为 **工作区 + (6 + 12/D) × N/M GB**。工作区合并激活值、临时缓冲区和预留空间。模型并行度固定，增加数据并行副本只能分摊其中部分状态。

| 模型 | 14B | 34B | 70B | 110B | 180B | 405B |
|---|---:|---:|---:|---:|---:|---:|
| 模型并行度 | 8 | 8 | 16 | 16 | 32 | 64 |
| 工作区（GB） | 29 | 31 | 30 | 28 | 26 | 28 |
| 每步全局 token 数（百万） | 1 | 2 | 2 | 3 | 4 | 6 |

### 时间、故障与能耗

- **训练计算量**采用 [Kaplan 等人论文第 2.1 节](https://arxiv.org/pdf/2001.08361#page=7) 的稠密模型近似，每个训练 token 约需 6 × 参数量次浮点运算。各类订单统一用此近似，忽略长上下文额外开销和蒸馏教师推理。单卡持续算力假设为 425 TFLOP/s。
- **通信**按 [NCCL 的 AllReduce 带宽公式](https://github.com/NVIDIA/nccl-tests/blob/master/doc/PERFORMANCE.md#allreduce)，每步每卡传输量近似为 4 × N/M × 2(D−1)/D GB。有效带宽从 40 GB/s 起算，跨区越多、同区其余作业占卡越多，带宽越低。假设 68% 通信时间与计算重叠。紧凑部署尽量少跨区，分散部署将节点轮流放入各个可用区。
- **效率和预计耗时**按当前排布计算。效率等于计算时间占计算与未重叠通信总时间的比例，再扣除保存进度的开销。它衡量的是相对于单卡持续算力的扩展效率。其他作业加入、完成或暂停后，剩余时间会重算。空位不足时，预览给出资源释放后的理想估计。
- **检查点**每次保存假设耗时 18 + 0.11 × N 秒，平均摊到整个间隔。间隔越短，保存开销越大。故障前 7 分钟发出预警，故障时受影响的整项作业退回最近保存点并释放所有卡。主动暂停会立即保存，可换区或换卡数重派。关闭周期保存后，故障将丢失本次启动以来的进度。跨配置恢复参考 [PyTorch 分布式检查点](https://docs.pytorch.org/docs/stable/distributed.checkpoint.html)。维修恢复设备后仍需手动重派暂停的作业。
- **电费**按每分钟的设施功率累计。每张在线卡分摊 180 W 空闲功耗，运行中额外增加 480 + 370 × 效率 W，均含主机分摊。总功率再乘 1.20 计入设施开销。作业预览显示增量功率。每分钟用电量为设施功率（MW）除以 60，得到 MWh。总电费为累计 MWh × 1,000 × 本关电价。

可复现的过关方法是每 5 个模拟分钟检查一次设备和队列，看到故障立即维修。按截止时间从早到晚处理等待和暂停作业，用紧凑部署及 15 分钟检查点，先选能留出至少 9 分钟余量的最小卡数。如果余量不足，改用仍能准时交付的最大可用档位。暂时无法按时完成的订单留到下一轮重估。

## 集群作业工作台

### 在模拟集群上走一遍交付

1. 第一班选择 J104，先看预计交付、单卡显存和空闲节点。每个节点配 8 张卡，160 节点对应 1,280 个进程。工单选择器里的“未提交”还没有 Slurm JobId。
2. 打开脚本编辑，在“排错练习”选择“进程超配”。每机已有 8 张 GPU，把 `--nproc-per-node=16` 改为 `--nproc-per-node=8`。练习还包括重复启动、会合地址、线程数和指令顺序等故障。点击红色诊断可选中出错行。
3. 预检会切到命令行并执行 `sbatch --test-only J104.sbatch`。在命令行点“填入 sbatch”再按回车才会提交。也可以在脚本模式直接点“提交作业”。每次正式提交或恢复会获得新的数字作业号，排队转运行保留原号。
4. 用 `squeue` 查询队列。资源不足会出现 `PD (Resources)`，关闭工作台推进时间，系统按 JobId 从小到大重试，能放下的作业可先运行，没有为排在前面的大单预留资源。也可以 `scancel 10004` 撤回等待。命令示例中的 10004 请替换为当前 JobId。运行中请到主界面保存进度并暂停。
5. 用 `scontrol show job 10004` 核对分配，`tail -n 10 slurm-10004.out` 查看模拟事件。推进几分钟后再打开，核对进度、检查点、吞吐估算和累计 GPU 分钟。用 `sacct -X` 查看各工单最近一次申请。工单失败或设备故障后，查看状态与已保存进度再决策。

### 把 DDP 验证放到真实环境

工作台只解释有限模板，没有对系统 Shell、文件、调度器或训练进程的执行权限。可分别导出或复制 `train.py` 和“双机示例” `smoke.sbatch`。工单脚本按游戏所选规模申请，可能要求数百节点。先做 CPU 验证，再用小规模、已获分配的资源验证，避免意外占用大量配额。

**本机 CPU**。在支持 Gloo 且 torchrun 可正常初始化的 PyTorch 2.x 环境中进入 `train.py` 所在目录运行

```bash
torchrun --standalone --nproc-per-node=2 train.py --cpu
```

**双机 GPU**。示例假定 Linux、Bash、Slurm、支持 `--gpus-per-node` 的资源配置、可从两台计算节点访问的共享提交目录和一致的 PyTorch 2.x 环境。需在各节点的 PATH 中提供 `torchrun`，并确保 CUDA、驱动与 NCCL 可用。样例默认每机 8 张可见 NVIDIA GPU、32 个 CPU 和一个运行 15 分钟的调度时限。对照站点规则修改分区、计费项目、QoS、节点配额和环境加载命令。检查计算节点之间的主机名解析、NCCL 通信网络及首节点会合端口 29500。复制为文本时保存为 UTF-8 无 BOM、LF 换行。

```bash
sinfo -s
bash -n smoke.sbatch
sbatch --test-only smoke.sbatch
## 确认项目、规模与配额后再执行
sbatch smoke.sbatch
```

程序以 LOCAL_RANK 选择设备，验证 all_reduce 参与数，用各进程不同的合成样本训练线性模型 10 步。第 1、5、10 步的 MSE 由运行时跨进程归约产生，只有实际运行才有这些数值。小规模验证不能证明大语言模型的吞吐、显存、收敛或容灾效果。生产训练还需要实际模型、数据管线、切分策略、持久化检查点和恢复逻辑。

### 规则与参考

- [NERSC 的多节点启动案例](https://docs.nersc.gov/machinelearning/launchers/#torchrun)及 [NVIDIA DGX Cloud 的 Slurm 示例](https://docs.nvidia.com/dgx-cloud/slurm/latest/cluster-user-guide.html)展示了每节点一个启动任务的模式。本例使用预配置的共享 Python 环境。站点专属的容器、账户和镜像配置需按实机设置。
- [sbatch](https://slurm.schedmd.com/sbatch.html) 在首条可执行语句后停止解析资源声明。作业号表示已接收，资源可能稍后才分配。实际 `--test-only` 用于检查请求与估计调度时间，不能验证 Python 程序。游戏另做模板一致性检查，包括工单档位、GPU 进程数、时限覆盖交付窗口和线程预算。这些是练习约束。
- [srun](https://slurm.schedmd.com/srun.html) 在每个节点各启动一个 [torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html)。每个启动器派生 8 个训练进程。所有节点共享 c10d 会合地址和作业标识。训练程序使用 [PyTorch DistributedDataParallel](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html) 同步梯度。
- [sinfo](https://slurm.schedmd.com/sinfo.html)、[squeue](https://slurm.schedmd.com/squeue.html)、[scontrol](https://slurm.schedmd.com/scontrol.html)、[sacct](https://slurm.schedmd.com/sacct.html) 和 [作业状态](https://slurm.schedmd.com/job_state_codes.html) 仅模拟常用子集。游戏按计算区汇总节点，队列在可分配时重试，未复现真实优先级、预留和计费策略。暂停映射为撤销并保存工单进度，节点故障映射为 NODE_FAIL。单卡显存、吞吐、带宽、工期和功耗来自本局工单模型。放置策略与检查点周期只影响本局，未导出为 Slurm 参数。

## 本机实测与环境差异

进入 `engineering` 目录，使用支持 Gloo 的 PyTorch 环境。此处两个进程各自处理 64 条合成样本，通过集体通信同步梯度和指标。脚本会启动本机子进程和分布式通信端口。它独立于桌面端分类器的 HTTP 服务。

```powershell
python run_cpu.py
```

在本次 Windows x64、Python 3.12、PyTorch 2.7.1+cpu 测试中，两个进程加入同一通信组。以下数值来自实际运行，省去了主机名和连接日志。

```text
step=1 global_batch=128 mse=0.318162
step=5 global_batch=128 mse=0.219992
step=10 global_batch=128 mse=0.0461991
DDP smoke test passed, world_size=2
```

实测期间出现过连接候选地址失败的警告，随后两进程均正常参与归约并完成。此环境直接使用 `torchrun` 的会合步骤报缺少 libuv，另外一份 2.8.0+cpu 构建在初始化 Gloo 时失败。类似问题见 [PyTorch issue 150381](https://github.com/pytorch/pytorch/issues/150381)。因此提供 `run_cpu.py`，它通过 `torch.multiprocessing.spawn` 设置两进程环境并调用同一份 `train.py`。其他环境的可用后端、系统接口和运行结果可能不同。CPU 脚本与真实 GPU 作业的入口均在 `engineering` 中，双机脚本不会由游戏自动提交。

## 微型 Transformer 的训练、恢复和推理

按 L →「04 Transformer 实训」。无需 Python 即可检查内置记录和生成文本。默认提示词 `job=8024 state=PD next=`。将状态改成 R、CG、F 或 CD。点击生成的某个字符查看当时概率最高的三个候选。图上可以拖动步号，检查 `loss`、`val_loss`、`grad_norm`、`lr`、每秒有效 token 和单步 JSON。滑块只选中日志中的训练步，推理始终使用右侧标明的权重。

这次实测用的是 34,944 参数的字符级自回归模型。2 层、4 头、隐藏维 32、上下文 40。每行的首 token 为 BOS，末尾为换行，填充位置不计损失。训练用 200 种作业编号与 5 种状态组合的 1,000 个短句，验证用互不重叠的 16 种作业编号与同样 5 种状态组合的 80 个短句。数据由脚本生成，输出只用于观察序列建模。它能记住格式和关联词，不能据此判断真实集群故障。

| 内容 | 可复核的实现 |
| --- | --- |
| 注意力 | [PyTorch 缩放点积注意力](https://docs.pytorch.org/docs/2.12/generated/torch.nn.functional.scaled_dot_product_attention.html) 使用 `is_causal=True` 限制可见位置，游戏内逐字符推理缓存每层的历史 K 和 V |
| 优化 | [AdamW](https://docs.pytorch.org/docs/2.12/generated/torch.optim.AdamW.html)，累计两批各 8 条，按有效 token 加权，预热 12 步后余弦衰减。记录[裁剪前梯度范数](https://docs.pytorch.org/docs/2.12/generated/torch.nn.utils.clip_grad_norm_.html)，最大范数设为 1 |
| 恢复 | 参照 [PyTorch 检查点教程](https://docs.pytorch.org/tutorials/beginner/saving_loading_models.html#saving-loading-a-general-checkpoint-for-inference-and-or-resuming-training)，同时保存权重、优化器、全局步号、随机状态和历史。学习率从绝对步号重建。先写临时文件，再原子替换输出目录中的 checkpoint.pt |
| 产物 | `train.txt`、`validation.txt`、`train.jsonl`、`decoder.json`。示例分发可读制品与实际训练记录，本地重新训练还会生成 `checkpoint.pt`。游戏只读 JSON/JSONL，不直接执行 Python 或加载 PT 文件 |

### 复现两种训练路径

在装有 PyTorch 的独立环境中进入 `engineering/lm`。脚本默认只使用 CPU，不访问网络。每次运行请指定新目录。如要更改学习率或种子，使用 `--lr` 和 `--seed`，恢复时必须匹配。仅从自己生成或信任的检查点恢复。

```powershell
python train_lm.py --out part1 --stop-at 120
python train_lm.py --out part2 --resume part1/checkpoint.pt
python train_lm.py --out full

$recovered = Get-Content -Raw part2/decoder.json | ConvertFrom-Json
$continuous = Get-Content -Raw full/decoder.json | ConvertFrom-Json
$recovered.sha256 -eq $continuous.sha256
```

在游戏里点「导入权重或日志」，选择 `part2/decoder.json` 或 `full/decoder.json` 比较推理。仅选择 `train.jsonl` 时会进入只读日志视图。记录中的吞吐率只计当前机器上的训练步时间，排除验证和文件写入。

本次实测在第 120 步保存后恢复至 240 步，与连续训练 240 步所得的权重字节一致。权重 SHA-256 为 `9de589cf4de2fb14c8d2e5e3290ef26d05075f65ef74c11799ef2e087bf99f95`。摘要按模型参数顺序对小端 FP32 字节计算。记录中含实际计时和恢复事件，完整 JSON 文件会不同。不同硬件、库版本和浮点实现可能得到不同结果。

**值得复盘的地方**　内置记录在第 140 步的验证交叉熵最低，约为 0.5715。最后一步的训练损失约为 0.2499，验证损失回升至 0.5998。导出的是最后一步，用来验证恢复是否一致。如果目标是选择验证表现更好的权重，可以用 `python train_lm.py --out step140 --stop-at 140` 重训，并用未参与选型的新样本评估。五条内置提示的游戏端贪心解码与 PyTorch 输出相同，首字符概率最大绝对偏差小于 0.000001。

## 模型工程实验室

本实验在当前机器的 CPU 上完成训练与推理。浏览器直接运行 `studio.js`，使用双精度数值运算，无需联网或安装依赖。Windows 桌面版可直接启动本机 HTTP 推理服务，独立运行也可以选择 Node.js。第 04 页的 Transformer 单独使用自己的权重与训练记录。

[KServe 的 Iris 教程](https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn)展示了从 scikit-learn 的 SVC、joblib 制品到 Kubernetes InferenceService 的完整例子。这里借鉴训练、保存、加载、检查就绪状态、按张量请求推理的流程，使用自己实现的多类逻辑回归、公开的 Iris 数据和 JSON 权重。这里的文件只能交给随附脚本或理解该格式的程序加载。没有创建 Kubernetes、GPU 任务或云端服务。

### 首次运行

1. 在「数据与配置」保留内置 Iris，点击「校验数据」。四个特征分别是萼片长度、萼片宽度、花瓣长度、花瓣宽度，单位均为厘米。末列 `species` 是类别。模型根据原始测量值预测类别。
2. 点击「开始训练」。默认训练 120 轮，每轮 6 个梯度更新。看验证集交叉熵最低的轮次，再看保留测试集混淆矩阵。横向读一行能看出对应真实类别被分别预测成什么。
3. 用「训练与评估」保存 `model.json`、`config.json` 及 `metrics.jsonl`。单独导入模型可恢复参数和推理能力，逐轮日志请留在原文件。可在「数据与配置」导出原始 `data.csv`。
4. 进入「部署与推理」并点击「校验并部署到内存」。程序校验摘要、维度、数值和类别，再用训练特征均值自检。点击「执行推理」。刚训练完的模型以一条测试样本作输入示例，重新导入的模型以训练特征均值为例。将 `data` 改为 `[6.5, 3.0, 5.8, 2.2]`，观察类别及概率变化。
5. 改变学习率或随机种子，再训练一次。新权重先进入候选区，已加载的模型仍然响应原请求。点击「校验并切换版本」后可用「回滚」切回前一个内存版本。「卸载」会释放这两个服务版本，候选模型仍可重新加载。

默认运行实测为训练 90 条、验证 30 条、测试 30 条。第 120 轮被选中，测试准确率 28/30，Macro-F1 约 0.9333，交叉熵约 0.1654。两个误判分别来自 versicolor 和 virginica。小样本结果受划分影响很大，反复根据测试表现选超参数会高估泛化能力。

### 自己的数据与配置

CSV 使用 UTF-8，逗号分隔，一行一条记录。首行列名须唯一。前 1–32 列是有限数值，绝对值至多 10¹²，末列是分类标签。支持含逗号的双引号单行字段和双写引号，去除字段首尾空白，忽略空行。列名和标签长度 1–64 个字符。至少两个类别，最多 12 个类别，每类至少三组不同的特征。缺失值和完全相同特征对应不同标签的情况需先核对。上限为 2 MiB、10,000 行数据，样本数 × 类别数 × 特征数 × 轮数不得超过 1.5 亿。

| config.json 字段 | 默认值 | 作用 |
| --- | ---: | --- |
| `learning_rate` | 0.12 | 固定学习率，0.000001–2 |
| `batch_size` | 16 | 每批 1–10,000 条，尾批按实际条数计算 |
| `epochs` | 120 | 遍历训练集 1–1,000 次 |
| `l2` | 0.001 | 对权重的 L2 系数，0–1，偏置不惩罚 |
| `seed` | 42 | 无符号 32 位整数，控制划分和每轮顺序 |
| `validation_fraction` | 0.2 | 全量样本中验证集的目标比例，0.05–0.35 |

- 每类按特征向量分组，重复记录始终一起划分。先留约 20% 给测试集，再留验证集，剩余为训练集。目标条数按类四舍五入，每份至少保留一组，重复记录可能改变比例。对同一用户的多条异质记录或时间序列，还需另行设计按主体分组或按时间切分的方案。
- 仅训练集拟合均值与总体标准差，零方差列使用 1 作除数。所有集合与上线请求采用同一变换。参考 [StandardScaler](https://scikit-learn.org/stable/modules/generated/sklearn.preprocessing.StandardScaler.html) 和 [数据泄漏防范](https://scikit-learn.org/stable/common_pitfalls.html)。
- 权重与偏置从零开始。每轮打乱训练集，按小批量 SGD 更新，目标为平均交叉熵加 `l2 × ||W||² / 2`。每轮末用当前权重计算完整训练集和验证集的无惩罚项平均交叉熵。选择验证交叉熵最低的首个轮次，再评估测试集。参考 [多类逻辑回归](https://scikit-learn.org/stable/modules/linear_model.html#multinomial-case) 与 [Macro-F1](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.f1_score.html)。
- `metrics.jsonl` 每行一个 JSON，首行 `run` 记录输入摘要、类别次序和配置。`counts` 每行对应一个类别，列顺序是训练、验证、测试。其后每行 `epoch` 给出累计更新步数和实测指标，末行 `test` 包含选定轮次、模型摘要和混淆矩阵。
- `model.json` 使用 `compute-age.softmax.v1` 格式。按 `features` 读入原始向量，`z = (x - mean) / scale`，`p = softmax(weights × z + bias)`。权重每行对应 `classes` 的一个类别。最高概率并列时取排在前面的类别。概率未做额外校准。
- 数据摘要取 UTF-8 文本去 BOM、统一 LF 换行、去尾部空白后追加一个 LF 的 SHA-256。制品摘要取 `JSON.stringify(model)` 的 UTF-8 字节，校验意外改动，不提供签名认证。服务版本取前 16 个十六进制字符。相同运行环境中可据数据、配置和脚本复现。不同 JavaScript 引擎的数学函数会有浮点末位差异，分别重训可能产生不同摘要。核对部署时应使用同一份制品。

### 实际启动 HTTP 服务

#### Windows 桌面端

使用游戏内分类模型时，无需安装 Node.js。完成「校验并部署到内存」后，点击「启动本机 HTTP 服务」。就绪后会显示实际端口。先点「发送 HTTP 请求」，再展开 curl 示例，从另一终端复核。将请求中含四个数值的形状改为 [1, 3]，应收到 400 响应。还原示例后应得到 200 和类别、概率。只点「执行推理」走内存路径。

启动器只监听回环地址 127.0.0.1 和系统分配的临时端口。离开部署页、卸载或退出将停止监听。此服务未设置身份验证，其他本机程序在运行期间也能请求推理，仅限本机练习。支持固定的健康、模型信息和推理路径，接收 application/json。带 Origin 的浏览器跨站请求会被拒绝。需要显式指定模型版本的 URL 时请用下方 Node.js 方式。

#### 独立进程

Node.js 18 或更高版本，无需 npm 包。以下命令在包含 `studio.js` 的目录执行。若已从浏览器下载部署页的 `model.json` 和 `request.json`，将两者放在该目录，终端一执行以下命令。

```powershell
node studio.js serve model.json 8080
```

终端二检查服务是否就绪、查看契约并推理。

```powershell
curl.exe -i http://127.0.0.1:8080/v2/health/ready
curl.exe http://127.0.0.1:8080/v2/models/classifier
curl.exe -H "Content-Type: application/json" --data-binary "@request.json" http://127.0.0.1:8080/v2/models/classifier/infer
```

只在 `127.0.0.1` 监听。端口占用时统一修改上述端口。按 Ctrl+C 停止，切换制品后重新启动。浏览器中的内存调用与回滚不会改变这个进程。服务用于单机验证，没有身份认证、TLS、限流、跨进程调度或生产级监控。请勿对外暴露。

也可纯命令行训练。默认输出目录 `run` 必须尚不存在。自定义参数按数据、配置、新目录顺序提供，前两项可分别用 `-` 采用内置值。

```powershell
node studio.js train
node studio.js serve run/model.json 8080
```

请求时使用 `"@run/request.json"`。如有自定义数据，可单独运行 `node studio.js train data.csv config.json run-02`。命令行仅对内置 Iris 使用测试样本生成示例，其他输入默认采用训练集均值。在源码根目录运行 `node tests/studio-test.js` 可检查分组、复现、制品完整性、推理和本地 HTTP 契约。

#### 请求与响应

接口使用 [Open Inference Protocol / KServe V2](https://kserve.github.io/website/docs/concepts/architecture/data-plane/v2-protocol) 的 HTTP JSON 子集。`GET /v2` 给出服务信息，`GET /v2/health/live` 和 `GET /v2/health/ready` 进行探测。模型元数据位于 `GET /v2/models/classifier`，在该路径后追加 `/ready` 可检查模型，追加 `/infer` 可用 POST 推理。在 Node.js 独立服务中，模型名之后可插入 `/versions/{model_version}` 指定当前制品版本。

```json
{
  "id": "batch-01",
  "inputs": [{
    "name": "features",
    "shape": [2, 4],
    "datatype": "FP64",
    "data": [5.1, 3.5, 1.4, 0.2, 6.5, 3.0, 5.8, 2.2]
  }]
}
```

单一输入张量按行展平，1–128 行，列数与 `features` 一致。请求体上限 256 KiB。`outputs` 默认同时返回 `probabilities`（FP64，形状为批大小 × 类别数）和 `labels`（BYTES，形状为批大小 × 1）。如仅需要标签，可在顶层加入 `"outputs":[{"name":"labels"}]`。请求错误会返回带 `error` 字段的 JSON。不支持 gRPC、二进制张量和流式推理。

### 数据授权与隐私

Fisher, R. A. (1936). [Iris](https://doi.org/10.24432/C56C76). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取自 [UCI 数据页](https://archive.ics.uci.edu/dataset/53/iris) 的 [原始压缩包](https://archive.ics.uci.edu/static/public/53/iris.zip) 中的 `bezdekIris.data`，150 条测量记录，添加英文表头并整理末尾空行。原文件 SHA-256 为 `0fed2a99db77ec533a62dc66894d3ec6df3b58b6a8f3cf4a6b47e4086b7f97dc`。再分发内置数据时保留上述署名、来源、许可及改动说明。

浏览器计算不上传输入。关闭实验室后，同一页面仍保留数据草稿、模型和最近的请求。刷新页面可清除这些内存状态。「本机保存候选」会主动把模型写入当前浏览器的本地存储，再次点击可清除。不同浏览器对本地文件的存储行为可能不同，重要制品请导出。模型包含特征名、标签、数据统计和参数，日志包含摘要和标签，样本文件与请求可能包含原始记录。请只使用获得授权的数据。

## 公司经营与硬件资料

### 第一笔收入

公司开局有 238,000 美元和一台自有 DGX H100。5 张卡出租，3 张卡供应自研模型「星澜 32B」。在总览点击「推进 1 天」，打开财务账本第一笔经营结算，就能核对收入、电费和机位费。也可以一次推进 7 天或 30 天，结算仍然逐日进行。离线和停留在界面上都不会自动扣钱。受托运营的万卡机房与公司分开记账。受托任务第 1、2、3 关首次通关分别发放 12,000、22,000、36,000 美元实训奖金。

- 想快速扩容，可以直接买第二台 H100。也可以按初始分配经营约半年，攒下足够购买 B200 的现金。商店按所选单卡或八卡节点交付，确认下单立即付款，不能撤单。D1 买入、交期 2 天的设备，D3 开始接单。新卡按照订单选择自动分配，之后可重新调整。
- 两项业务使用同一批卡。通过单卡容量筛选的型号可以将滑块向右拖，拨给 AI。云租分型号接单，实际卡时按客户需求和可租时数的较小值结算。AI 服务汇总各型号产能，按实际处理的请求分别收输入和输出费用。
- 需求随日周期、累计业务收入和价格变化。引流价、标准价、高价分别取基价的 80%、100%、125%，对应需求系数 1.65、1、0.5。高价有时会让机器闲置。先看页面上的预计净额，再推进日期。
- 工程师入职立即支付两天日薪的入职费，往后每天另付日薪。招聘页的「日净额变化」已经扣除日薪，未含一次性入职费。解聘要再次确认，效果和工资立即停止。若现金为负，亏损日会暂停。可先缩减工资，改为全部出租并选择引流价，待现金恢复后再投资。
- 账本保存最近 80 笔和累计总额，曲线保留最近 30 个已结算日。现金等于创立资金加累计经营净额和奖金，减去硬件采购和入职费。经营净额按现金收支计算，未模拟折旧、税款、利息、坏账和设备残值。

### 50 款设备与选卡练习

按 G 搜型号、架构和显存。固定一款后选另一款，比较每卡采购成本和满租毛回本时间。后者忽略空置、能耗与运维。选型参考 [Steam 显卡调查](https://store.steampowered.com/hwsurvey/videocard?l=english) 和 [Runpod 云端设备](https://www.runpod.io/pricing)，覆盖 31 款桌面、5 款工作站和 14 款数据中心产品。两类样本不能合并成全球销量排名。每款只选一个显存与功率版本，型号和来源保存在 `game/hardware.js`。商店中可展开「规格来源与计价口径」。普通节点在标称卡功率以外另假设主机消耗 130 W 或 1,650 W，DGX 采用整机数据。

星澜 32B 以 Qwen2.5-32B 的结构估算单卡容量，每次请求按 2,500 tokens 规划。没有通过的设备仍可出租。按「显存试算」切换模型，不会改变公司的线上配置。FP16 权重每参数 2 字节，KV 每 token 占 2 × 层数 × KV 头数 × 头维度 × 2 字节。按标称十进制 GB 的 90% 计算，另预留 2 GiB，每条序列向上凑齐 16 tokens。实际可用容量、并发、算子支持和授权需逐机验证。软件生态标签仅指常见工具链。

### 按 K 进入工程实训

林澈按当前输入给出诊断。手动验收通过后记录结果，脚本、请求和临时模型不写入进度。关闭向导仍可独立练习，展开步骤可查看解法。

1. 从 [vLLM 缓存不足工单](https://github.com/vllm-project/vllm/issues/7195) 学会区分权重放不下、单条序列过长和并发超限。用 [Qwen2.5 7B 配置](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct/blob/main/config.json) 另做容量推演。
2. 参考 [PyTorch 显存剖析](https://docs.pytorch.org/tutorials/intermediate/optimizer_step_in_backward_tutorial.html)，检查 Adam 更新峰值。4.8 GB 仅为张量小计，其他阶段曲线为教学合成数据。
3. 按 [torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html) 的多机约定修复进程数和会合地址。这里使用有限模板静态检查。
4. 根据 [Flight Recorder 示例](https://docs.pytorch.org/tutorials/unstable/flight_recorder_tutorial.html) 逐列排查四个进程的规约序列。显示预期调用，不会在本机触发通信超时。
5. 训练 Iris 分类器，修复 [KServe V2](https://kserve.github.io/website/docs/concepts/architecture/data-plane/v2-protocol) 子集请求，验证两条预测。工单使用本机内存调用，测试 HTTP 可按 L 进入部署页。

### 厂商标称配置

资料核对日期为 2026 年 12 月 14 日。下表按 NVIDIA DGX 系统用户手册的配置及整机功率上限列示。点击型号可查看对应原文。商店配图只作机房氛围示意。

| 八卡整机 | 单卡显存 | 总显存 | 整机功率上限 | 处理器及主存 | 集群网卡 |
| --- | ---: | ---: | ---: | --- | --- |
| [NVIDIA DGX H100](https://docs.nvidia.com/dgx/dgxh100-user-guide/introduction-to-dgxh100.html) | 80 GB | 640 GB | 10.2 kW | 双 Xeon 8480C，2 TB | 8 × 400 Gb/s |
| [NVIDIA DGX B200](https://docs.nvidia.com/dgx/dgxb200-user-guide/introduction-to-dgxb200.html) | 180 GB | 1,440 GB | 14.3 kW | 双 Xeon 8570，2 TB | 8 × 400 Gb/s |
| [NVIDIA DGX B300](https://docs.nvidia.com/dgx/dgxb300-user-guide/introduction-to-dgxb300.html) | 288 GB | 2,304 GB | 15 kW | 双 Xeon 6776P，2 TB | 8 × 800 Gb/s |

B300 的用户手册在功能摘要中列出 8 × 288 GB，在供电参数表中列出 15 kW 系统上限，另列 14.5 kW 功耗。[B300 产品页](https://www.nvidia.com/en-us/data-center/dgx-b300/) 采用 2.1 TB 和约 14 kW 的口径。本作按手册建模。功率上限不等于日常运行功率。其他型号还可参阅 [B200 产品页](https://www.nvidia.com/en-us/data-center/dgx-b200/)。

### 公开计价参考与模拟假设

- [Together AI 价格表](https://www.together.ai/pricing) 的 GPU Clusters 表按卡时计费。核对时 HGX H100、B200、B300 的按需价格分别为 3.99、9.29、11.49 美元每卡时。游戏借用这三个数字作为同型号 GPU 的云租基价。现实中主机、地区和合同条款会影响价格。例如 [Lambda 价格表](https://lambda.com/pricing) 的八卡 HGX H100 和 B200 实例在核对时分别列为 4.59 和 7.69 美元每卡时。
- AI 业务借鉴 [Together AI 推理服务](https://www.together.ai/pricing) 分开计收输入和输出 tokens 的方式。星澜 32B 为游戏中的虚构模型。标准价为每百万输入 0.40 美元，每百万输出 1.20 美元，每次请求模拟 2,000 输入和 500 输出 tokens。H100、B200、B300 单卡每小时分别模拟处理 3,800、8,200、11,600 次请求，推理可用时间为 96%。这些吞吐量、费率和工程师效果是平衡参数，没有引用或声称进行硬件实测。
- 三款 DGX 采购价分别为 22 万、36 万、49 万美元，交期 2、4、6 天，最多 1,250 个机位，均为游戏设定。DGX 的机位与带宽每天每台 38 美元，电价每 kWh 0.12 美元。模拟整机平均功率等于手册上限乘以（0.18 加 0.72 乘以实际负载率）。日用电量等于平均功率乘以 24 小时再乘机房 PUE，默认 1.35。工资、需求波动和费用均供游戏使用，未接入实时报价、交易或真实云服务。

## 工程体验版范围与美术记录

Windows 版本为未签名的独立体验版，使用本机 WebView2。未接入 Steamworks、云存档或成就，未向商店上传。桌面版可离线加载资源。公开销售前需完成实际目标机型的性能和兼容性测试、素材授权与商标展示审核、第三方许可检查和商店流程。保留 WebView2 的 LICENSE 与 NOTICE。文中硬件名称用于说明参考的设备规格。机房、设备图和人物是原创场景示意，没有厂商代言关系。

### 美术素材

游戏中的三张原始图像由内置图像生成工具制作，随 Windows 版和源码版一起提供。按钮、机柜高亮、连线、告警、图表和文字由游戏代码实时绘制。下列路径相对于解压后的游戏根目录。保留英文制作提示供美术迭代。

#### 机房场景　`game/hall.png`

```text
Use case: stylized-concept. Asset type: immersive in-game map background for a premium realistic industrial management game. Make a 3:2 landscape image. NO TEXT OR UI.
A stunning meticulously detailed photorealistic 3D render, high oblique aerial view looking down into a large cutaway underground AI supercomputing data hall, seen in slightly rotated almost frontal axonometric perspective from above, ultra polished AAA strategy game with raytraced lighting. Architecture fills the entire frame and extends beyond the crop. The principal subject, clearly separated in the center, is EXACTLY EIGHT chunky rectangular server islands (FOUR columns across each of TWO rows in depth, exactly four in the back row and four in the foreground row). A generous open central horizontal walkway separates the two rows. All 8 identical islands are clearly individually countable, roughly square from above, arranged in a tight symmetrical rectangular grid across the middle 78% of frame with lit walkways separating them. Each island consists of 3 parallel banks of many tall black rectangular racks with hundreds of intricate tiny blinking mint and ice-blue and amber status lights on the front grilles, thick overhead bundles of cables and industrial stainless coolant tubes, perforated light gray roofs, beautiful dense technical detail. Thin light strips frame islands on the floor. Wisps of cool atmospheric haze and gorgeous localized glints. Strong sense of scale from a few tiny technicians wearing yellow protective jackets on the access aisles. Dramatic light and shadow with strong silvery highlights, smooth polished dark gunmetal floor panels reflecting the light, yellow lane markings, black and yellow hazard stripes. Surrounding this is a complex enclosed industrial facility with steel beams, pipes, gratings, intricate service modules, HVAC and warm practical orange work lights visible around the moody darker edges. Accents of rich safety yellow paint on catwalk railings and occasional engineering equipment. Dark carbon and blue-gray steel, beautiful cinematic cyan-white and warm contrasting light, professional art direction, tactile realistic materials. High camera angle about 52 degrees down, very little perspective distortion, long rows almost horizontal, with just a slight diagonal tilt to add depth, no sky, no horizon. All 8 islands fully visible. No graphic overlays, no green glows on floor, no labels, numbers, words, captions, logos, watermarks or borders.
```

#### 成年工程师林澈　`game/mei.png`

```text
Use case: stylized-concept. Original character asset for a high-end Chinese industrial strategy sim game help guide. Transparent background isolated cutout. Portrait 4:5 composition from waist up, including full top of head, sunlit shoulders and hands, centered. A charming friendly adult Chinese female GPU datacenter engineer aged 27, high quality refined semi-realistic anime game key art with exquisitely painted details in hair and eyes, adult proportions, expressive warm smile, sparkling dark hazel eyes, face looking invitingly at viewer. Glossy deep chestnut-black hair up in a high messy ponytail to the left of image, wispy bangs, a pair of small mint hairpins, professional black headset with soft teal LEDs and microphone. She wears practical charcoal technical utility jacket with bright safety orange hood lining, chevron patches, light neutral high collar undershirt, mint badge on lanyard. One hand holds small professional gray tablet low, other hand raised with index finger pointing invitingly toward upper right as if explaining a fascinating detail to a trainee. Large closeup face for legibility in small UI. Cool teal rim light and warm golden softbox key, sophisticated hand-painted gradients and crisp line work. Avoid exaggerated proportions, rounded badge frames, external glows, letters or logos or text. No background at all, transparent alpha.
```

#### 商店设备示意　`game/rack.png`

```text
Use case: product-mockup. Wide landscape 3:2 photorealistic product hero artwork for a premium industrial strategy game's server hardware store. A complete fictional high-density enterprise accelerated AI computing rackmount server, rugged black 10U rectangular chassis with a sophisticated microperforated matte grille, copper heatsinks barely visible inside through the grille, tiny green status lights, dark gray front rack ears handles. Powerful boxy silhouette. Entire device in 3/4 view from slightly above, on carbon gray workbench, teal edge light from the left, amber rim light at far rear. Dark datacenter server racks and blurred lights in background. Highly detailed precision manufactured materials, polished restrained cinematic industrial photography, clear premium product catalog lighting. Place whole server on RIGHT side of composition with leading empty shadow space on the left for game UI, no human figures, no brands, no words, no readable text, no graphics or logos.
```
