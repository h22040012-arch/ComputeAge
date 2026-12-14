# 模型工程实验室

本实验在当前机器的 CPU 上完成训练与推理。浏览器直接运行 `studio.js`，使用双精度数值运算，无需联网或安装依赖。Windows 桌面版可直接启动本机 HTTP 推理服务，独立运行也可以选择 Node.js。第 04 页的 Transformer 单独使用自己的权重与训练记录。

[KServe 的 Iris 教程](https://kserve.github.io/website/docs/model-serving/predictive-inference/frameworks/sklearn)展示了从 scikit-learn 的 SVC、joblib 制品到 Kubernetes InferenceService 的完整例子。这里借鉴训练、保存、加载、检查就绪状态、按张量请求推理的流程，使用自己实现的多类逻辑回归、公开的 Iris 数据和 JSON 权重。这里的文件只能交给随附脚本或理解该格式的程序加载。没有创建 Kubernetes、GPU 任务或云端服务。

## 首次运行

1. 在「数据与配置」保留内置 Iris，点击「校验数据」。四个特征分别是萼片长度、萼片宽度、花瓣长度、花瓣宽度，单位均为厘米。末列 `species` 是类别。模型根据原始测量值预测类别。
2. 点击「开始训练」。默认训练 120 轮，每轮 6 个梯度更新。看验证集交叉熵最低的轮次，再看保留测试集混淆矩阵。横向读一行能看出对应真实类别被分别预测成什么。
3. 用「训练与评估」保存 `model.json`、`config.json` 及 `metrics.jsonl`。单独导入模型可恢复参数和推理能力，逐轮日志请留在原文件。可在「数据与配置」导出原始 `data.csv`。
4. 进入「部署与推理」并点击「校验并部署到内存」。程序校验摘要、维度、数值和类别，再用训练特征均值自检。点击「执行推理」。刚训练完的模型以一条测试样本作输入示例，重新导入的模型以训练特征均值为例。将 `data` 改为 `[6.5, 3.0, 5.8, 2.2]`，观察类别及概率变化。
5. 改变学习率或随机种子，再训练一次。新权重先进入候选区，已加载的模型仍然响应原请求。点击「校验并切换版本」后可用「回滚」切回前一个内存版本。「卸载」会释放这两个服务版本，候选模型仍可重新加载。

默认运行实测为训练 90 条、验证 30 条、测试 30 条。第 120 轮被选中，测试准确率 28/30，Macro-F1 约 0.9333，交叉熵约 0.1654。两个误判分别来自 versicolor 和 virginica。小样本结果受划分影响很大，反复根据测试表现选超参数会高估泛化能力。

## 自己的数据与配置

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

## 实际启动 HTTP 服务

### Windows 桌面端

使用游戏内分类模型时，无需安装 Node.js。完成「校验并部署到内存」后，点击「启动本机 HTTP 服务」。就绪后会显示实际端口。先点「发送 HTTP 请求」，再展开 curl 示例，从另一终端复核。将请求中含四个数值的形状改为 [1, 3]，应收到 400 响应。还原示例后应得到 200 和类别、概率。只点「执行推理」走内存路径。

启动器只监听回环地址 127.0.0.1 和系统分配的临时端口。离开部署页、卸载或退出将停止监听。此服务未设置身份验证，其他本机程序在运行期间也能请求推理，仅限本机练习。支持固定的健康、模型信息和推理路径，接收 application/json。带 Origin 的浏览器跨站请求会被拒绝。需要显式指定模型版本的 URL 时请用下方 Node.js 方式。

### 独立进程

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

### 请求与响应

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

## 数据授权与隐私

Fisher, R. A. (1936). [Iris](https://doi.org/10.24432/C56C76). UCI Machine Learning Repository. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。取自 [UCI 数据页](https://archive.ics.uci.edu/dataset/53/iris) 的 [原始压缩包](https://archive.ics.uci.edu/static/public/53/iris.zip) 中的 `bezdekIris.data`，150 条测量记录，添加英文表头并整理末尾空行。原文件 SHA-256 为 `0fed2a99db77ec533a62dc66894d3ec6df3b58b6a8f3cf4a6b47e4086b7f97dc`。再分发内置数据时保留上述署名、来源、许可及改动说明。

浏览器计算不上传输入。关闭实验室后，同一页面仍保留数据草稿、模型和最近的请求。刷新页面可清除这些内存状态。「本机保存候选」会主动把模型写入当前浏览器的本地存储，再次点击可清除。不同浏览器对本地文件的存储行为可能不同，重要制品请导出。模型包含特征名、标签、数据统计和参数，日志包含摘要和标签，样本文件与请求可能包含原始记录。请只使用获得授权的数据。
