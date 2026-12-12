# v1.0.10 源码审计与离线复现

2026-12-12 · 第一阶段 · [重构与验收计划](REFACTOR-PLAN.md)

**先停止把写入返回值当成正确率。** 在两个合成容器、零个可写控件的实验中，脚本显示“正确率 100%”，调用了一次模拟提交。另一个实验中，截断的输出和推理中的暂定选项都进入了成功日志。两条路径可以叠加。建议在修复前关闭章节自动提交，勿在计分环境使用。该开关也不控制所有弹窗按钮。

## 1. 边界和复核入口

- [上游 main 固定快照](https://github.com/DaRin1403/xuexitong-autostudy/tree/12ae23c5ee07e802fa8cc3365ec3b38870d02be1) 与 Fork 初始 main 均为 `12ae23c5ee07e802fa8cc3365ec3b38870d02be1`，提交日期 2026-10-20（UTC+8）。脚本 L4 和 `version.json` L1 一致为 1.0.10。未见 Git tag。完整保留截至该基准的 14 个提交、L6 作者和 [MIT LICENSE](https://github.com/DaRin1403/xuexitong-autostudy/blob/12ae23c5ee07e802fa8cc3365ec3b38870d02be1/LICENSE) 中的 © 2025 cx-auto-study contributors。
- 通读基准的全部八个文件。唯一生产代码是 [学习通刷课助手.user.js](https://github.com/DaRin1403/xuexitong-autostudy/blob/12ae23c5ee07e802fa8cc3365ec3b38870d02be1/学习通刷课助手.user.js)，共 1739 行，下文 L 均指这个版本。其余为 README、LICENSE、version.json、docs 下的密钥指南和两篇模块说明、`tools/自检-答题记录检查.js`。该工具 L45–126 只检查文本记录格式，不能证明 API 完整、控件选中或服务端接收。没有包管理、构建、CI 或浏览器回归套件。运行时依赖用户脚本管理器、页面 DOM、同源 iframe、Video.js 和可选 UE 等页面对象。
- 历史线索可用 `git log --oneline 12ae23c` 和 `git show <短哈希>` 复查。`336ad96` 引入冷却，`6f9cf77` 引入推理尾段，`81be115` 强化提示词，`77bba8b` 强制迁移，`38e016b` 增加上报，`6acc464` 至 `12ae23c` 加强富文本回读。最后一次修复排除了部分隐藏框误报，未解决目标归属与内容一致性。
- **实测**表示在原函数上用合成输入复现。**源码**表示代码中可证的分支或缺少的校验，实际发生频率未知。**待验**表示需要特定环境或数据。**严重**涉及误提交、覆盖其他内容或敏感凭据风险，**高**涉及结果损坏、任务失控或关键不可用，**中**涉及兼容性、可观察性和维护。级别表示后果，不表示出现概率。
- 全程未请求真实模型、未读取课程、未使用计分作业、未进行攻击验证。浏览器测试使用本地合成列表。上游 PR 仅做静态对照。没有修改生产脚本、安装元数据、版本或发布源。

## 2. 可以重复的证据

在仓库根目录运行，实测 Node.js 24.22.3，无需安装依赖。测试读取本地脚本，截在路由启动之前，在内存中引出原函数。仅对可信源码运行。网络、存储、时钟调度、提交与刷新均为替身，测试进程不注入真实凭据。

```sh
node --test tests/phase1.test.cjs
node tests/panel.cjs
```

第一条运行 [10 组基准行为测试](../tests/phase1.test.cjs)，本轮 10/10 通过。**通过表示能重现旧行为**。第二条启动[本地面板](../tests/panel.cjs)，访问 `http://127.0.0.1:18761/`，结束后 Ctrl+C。只绑定回环地址，禁用密钥输入，CSP 阻止外连。测试与生产文件一起保存在审计分支，文档压缩包只含两篇报告。

| 编号 | 输入或调度 | 实际结果 |
|---|---|---|
| T1 | 正常 stop+B 对照，length+A，空正文加推理“暂时考虑 B”，过滤、中断、error 与正文并存 | 正常 B 可用，异常包也报查到 A 或 B。空 choices、纯空白、HTML 反例没有被当成功 |
| T2 | 单选 `Answer: B`，判断“不正确”“无法判断”，多选 `A,C`，填空 `甲\|\|丙` | 依次得到 A、正确、错误、A、甲与丙两个值。两项题的 H 也会先通过解析 |
| T3 | 401、超时、网络错误后换模型。单独模拟列表 403 | 第四次未发请求，列表调用直接得到错误正文 |
| T4 | 三个选项中间为空，缺题型 | 仅剩甲、丙，默认为单选 |
| T5 | 两容器，一个缺题干，一个判断题无控件。另测空操作 li | 仅请求一次，记录 100%，触发一次模拟提交。空操作 li 也返回 true |
| T6 | UE 写入无效，回读旧文，传入两空 | 只尝试第一空，仍返回 true |
| T7 | 没有旧迁移标志，原偏好 1 倍、45 分钟 | 变为 2 倍、0 分钟（无限制） |
| T8 | A 正常，忙时切 B，空闲仍 B，暂停时切 C | 调度记录 A、C。以替身记录入口，未声称 C 所有任务都执行 |
| T9 | 模拟播放器始终暂停且 play 抛错，推进 60 次轮询，再触发 ended，页面仍称未完成 | 61 次播放调用，计时器已清，监听仍在，日志称任务完成 |
| T10 | 空闲发起更新，随后进入忙态，旧清单 1.0.9 返回 | 触发一次模拟刷新。另测磁盘清单原文直接 JSON.parse 抛错 |

**U1、U2 浏览器复现**（Linux 内置浏览器，UA Chrome/159，未装入实际站点）。打开面板，点“自动获取模型列表”，两秒内切到 Kimi。等待后可见平台 kimi、模型 moonshot-v1-8k，候选仍是 deepseek-one、deepseek-two（U1）。点保存，再点“切换设置”，平台为 deepseek，输入与接口仍是 Kimi。再次拉取返回 moonshot-one、moonshot-two（U2）。此实验验证状态错配和异步写回，未测 Zen 的原生弹层或扩展权限。

## 3. 问题清单

### 3.1 从请求到可用结果

| 编号、等级、证据 | 位置 | 影响和验证 |
|---|---|---|
| A1 严重 · 实测 T1 | [channelAI L579–645](https://github.com/DaRin1403/xuexitong-autostudy/blob/12ae23c5ee07e802fa8cc3365ec3b38870d02be1/学习通刷课助手.user.js#L579-L645)、getAnswers L676–699 | 不查 finish_reason、error、拒答、工具调用；空正文取推理最后 300 个 JS 字符单元。任何能解析出非空候选的片段都可能报成功，且 done 在最终过滤前清零失败计数。HTTP 非 200 和完全空包已有部分防护。 |
| A2 高 · 源码，T1 核实请求 | channelAI L589–598、616–642，buildAIPrompt L647–655 | 全部平台固定 temperature 0.1、max_tokens 300、30 秒，未传模式或强度，未记录响应模型、用量或终止原因。简答提示却要求按题写满如 800 字。存在预算或超时风险，未证明具体一次调用被截断。 |
| A3 高 · 实测 T2 | parseAIAnswer L659–668、filterAnswers L671–674、matchAnswer L735–754 | 英文解释首字母、否定词、无法判断都可变成答案。多选只取第一段，空位压缩，未校验唯一、数量和范围。后续包含匹配可能多命中；例如“正确”也匹配“不正确”。题库广告过滤用于 AI 正文，含“微信”等普通词的正文也会被删。 |
| A4 高 · 实测 T3 | cxFetch L169–182、channelAI L576–644、列表 L498–523 | 两套请求。主调用只接受 200，区分网络和超时，但错误统一累计三次后全局冷却十分钟，切平台或修正后也继承。没有定时重放原请求。缺 onabort，GM 缺失或同步抛错会拒绝 Promise，调用处缺统一收尾。cxFetch 丢状态，fetch 降级无超时。列表把鉴权、限流、格式和不支持混作同一句提示。 |
| A5 中 · 源码 | channelTikuHai 等 L528–575、getAnswers L688–697 | 默认禁用。启用时 Promise.all 等全部再按固定顺序取值，非最快返回。首通道 code=-1 的 msg 也可能通过黑名单，成为正文。以错误消息“服务繁忙”验证过滤即可，勿外连。 |
| A6 高 · 源码 | DEFAULT_CONFIG L53–56、showConfigUI L468–469、482–490 | 默认值、保存兜底和预设重复旧模型名。模型迁移与协议差异见第 4 节。空白自定义字段可分别回落到 DeepSeek，形成模型与端点混配。 |

### 3.2 输入、写入与提交

| 编号、等级、证据 | 位置 | 影响和验证 |
|---|---|---|
| I1 高 · 实测 T4、源码 | clean/cl L155–166、extractQuizQuestion / extractWorkQuestion L704–732、extractHeuristicQuestion L1131–1145 | 选项过滤后与原 li 下标脱钩，首种选择器有部分结果就停止。题型缺失猜单选，首个闭合 span 之前的材料会丢失。启发式全局删选项文本，丢弃长选项、截题干至 300 字。图像标签以文字发送，没有视觉输入。可用含图、材料前缀、缺中间项的合成题核对 prompt。 |
| I2 高 · 源码 | glyphBits L1029–1040、decodeFont L1058–1105、workTask L1392–1400、homeworkTask L1451–1455、topLevelQuiz L1507–1535 | 同一字体比较可能自匹配，任一命中即移除所有目标标记，整体写 textContent 会移除子控件。章节只复查类名，独立作业忽略返回值，顶层路径没有同样检查。可用两个合成字符仅一个命中且含嵌套控件的容器验证。命中数不能证明语义恢复。遇到不可信文本应停下。 |
| W1 严重 · 实测 T5 | setQuizAnswer L763–824、clearCurrent L757–761、setHeuristicAnswer L1149–1195 | 判断题无匹配仍 true，选择题有 li 即可 true，可能双击控件与父项且无回读。判断题先清旧值再查目标。具体页面是否双击抵消取决于事件绑定。 |
| W2 严重 · 实测 T6、源码 | collectTextTargets L855–890、writeRich L892–914、tryUE / fillTextAnswer L917–983 | 枚举全窗口 UE，找不到局部目标时扩大至全页，可能写到其他题。以最多 6 字的长度回读判成功，旧值可通过，多框有一个成功就返回，缺值可能复用第一空。T6 证实误报，跨题覆盖风险可用两个独立模拟编辑器复核。 |
| W3 严重 · 实测 T5 | [workTask L1401–1446](https://github.com/DaRin1403/xuexitong-autostudy/blob/12ae23c5ee07e802fa8cc3365ec3b38870d02be1/学习通刷课助手.user.js#L1401-L1446)、homeworkTask L1455–1469、newChapterLoop L1563–1566 | 分母排除提取失败，分子是写入函数 true 数，没有参考答案。默认 60% 即触发，不复检查空；即使 100% 也无正确性依据。暂存分支覆盖 win.alert 且不恢复，noSubmit 未核验。返回后上层仍可能报完成。独立作业页只提示手交，但也误称回读成功。 |
| W4 严重 · 源码 | clickButtonByText L993–1005、tryPopupQuiz L1217–1242、topLevelQuiz L1524–1534、newChapterLoop L1551–1554 | 写入失败仍可能用全窗口文字匹配提交、确定等按钮，不检查可见性或是否在目标弹窗内；未受 autoSubmit 统一约束。顶层入口在 autoWork 判断前。用无答案和无关模拟按钮计数验证，不在站点试。 |
| W5 中 · 源码 | L91–125、1234、1421、1448–1469、1507–1535 | 记录的是收到的答案，包含未写成功的结果，不是评分或最终选择。独立作业和顶层路径又未统一记录。导出不能据此统计正确率。 |

### 3.3 设置、权限与数据边界

| 编号、等级、证据 | 位置 | 影响和验证 |
|---|---|---|
| C1 高 · 实测 U1/U2 | showConfigUI L423–440、462–496、498–523 | 保存 URL 和模型，未保存或推断 provider。切换不清列表，旧响应按全局 ID 写回，关闭重开也可能污染新面板。预填模型仍在；“已拉取”只表示生成了候选。 |
| C2 中 · 源码，Zen 待验 | L435–438、498–520 | 文本输入配 datalist，未提供独立选择控件，提示假定存在右侧箭头。候选依浏览器原生交互和当前输入过滤。[MDN datalist](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/datalist) 说明浏览器呈现与可访问性差异。不能认定 Firefox 不支持列表。 |
| C3 高 · 源码 | 元数据 L12–25、PROVIDERS L482–491、列表 L503–515 | 七家 AI 中仅声明 DeepSeek 的 @connect，其余可能需授权或被拒，取决于管理器。[Tampermonkey](https://www.tampermonkey.net/documentation.php?locale=en&q=connect) 检查初始与最终 URL。正则替换只适合固定尾缀，带查询串可能向原聊天路径 GET。未校验 key、data 数组、ID 类型或聊天能力，也不去重。 |
| C4 高 · 实测 T7、源码 | loadConfig / saveConfig L61–89、showConfigUI L462–477 | 无版本或字段类型校验，cxMigV105 缺失即覆盖用户设置。写入错误被吞掉，仍可打迁移标志并报保存。可令 GM_setValue 抛错后重开验证。 |
| S1 严重 · 源码 | L61–75、407–421、461–469、492–508、616–621 | 凭据随配置进 GM 存储，缺 GM 时退入站点 localStorage；打开设置把旧值写入共享 DOM，password 只遮挡显示。换平台或改地址保留同一凭据，列表和聊天均向当前地址送 Bearer，未限 HTTPS 或绑定来源。**未观察到真实泄露**。用空值和模拟请求检查目标即可。 |
| S2 高 · 源码 | log L196–210、397、showConfigUI L412–455、513、channelAI L625、681、tryPopupQuiz L1222–1230、tryUE L928 | 日志将错误体前 180 字、答案、页面片段经 innerHTML 渲染，设置属性直接插值。列表只去双引号。clean 仍保留部分 HTML，富文本接口也要按文本语义处理。存在注入与二次解析风险，实际执行受上下文影响。用普通带尖括号文本检查是否保持文本节点即可。[MDN innerHTML](https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML) |
| S3 高 · 源码 | L91–125、220–315、455–456、530–546、1620–1622、1655–1657、1715–1718 | 上报默认关，配置后路由判断前即启动。快照配置不直接含 Key，但含完整 URL、标题、frame 地址、最近 25 条日志和诊断；地址未强制回环。日志触发 force 绕过 4 秒间隔。题库默认关，打开后两路 HTTP 明文发送题干，一路附随机来源头。最多 5000 条题目可进入存储、剪贴板或页面文本框。不要采集真实样本。 |
| D1 中 · 源码 | README L84、99、138、142，docs/get-api-key.md L41、末段，docs/模块-自动答题.md L68、89、93、112，docs/模块-练题自测.md L72 | “不会上传”“最准”“正确率”“0.9 只填不交”“单次即冷却”与实际传输、证据或控制流不符。面板也无 minAccuracy 输入。L418 说明的题库优先与 L676–690 顺序相反。没有可比较的准确率基准。 |

### 3.4 视频及更新，仅列有实际后果的路径

| 编号、等级、证据 | 位置 | 影响和验证 |
|---|---|---|
| V1 高 · 实测 T9、源码 | videoTask L1278–1329 | 初始化等待有上限，进入播放后没有停滞、错误、iframe 失效或取消出口。play 同步异常被吞，异步拒绝未处理，仍打开始日志。暂停时每 2 秒可能再次播放。结束会清 interval 且 finish 防重，但未解绑 ended、未取消已在等待的弹题；复用播放器时可能重复日志或晚到操作。没有证据证明持续内存增长。 |
| V2 高 · 实测 T8、源码 | togglePause L400–405、newChapterLoop L1539–1603、chapterLoop L1631–1669、startWatch L1672–1693 | 忙时先更新 lastIframeUrl 再判 running，B 被吞。暂停只在旧循环的任务边界检查，新循环及跳转未统一检查。恢复只翻转变量，原 URL 不变时可能一直待机。日志称当前任务完成后停止，实际仍可能开始下一任务。 |
| V3 高 · 实测 T9、源码 | videoTask L1267–1275、1306–1329、L1573–1602、1630–1669 | ended 与页面完成共用出口，按整段 duration 累计并报完成。失败、跳过或未确认也能走到切章，finishedCount 不作门槛。dailyLimitReached 一旦置位，旧循环无跨日复位；“明天自动恢复”对同页不成立。实测仅证明日志和状态错配，未验证平台记账。 |
| R1 高 · 实测 T10、源码 | L2–11、startAutoUpdater L1696–1711、main L1730–1734、version.json L1 | 管理器更新与下载、README 安装、轮询均指上游 main。Fork 安装后有被上游新版本替换的风险。轮询每 5 分钟只比不等，刷新并不安装。等待网络及 3 秒后未重查忙态，作业不置 running。10 分钟节流在重载后丢失，清单不一致时可能反复刷新。磁盘清单带 UTF-8 BOM，若传输层未剥离会静默解析失败，未验证管理器是否剥离。 |

## 4. 官方协议核对

核对日期 2026-12-12。区分官方支持、旧示例和账号实测。未用真实 Key 探测，尤其不能用“查到模型 ID”证明它能完成聊天请求。

### DeepSeek

1. [更新日志](https://api-docs.deepseek.com/zh-cn/updates/) 在 2026-04-24 公告中列出 `deepseek-chat` 与 `deepseek-reasoner` 的计划停止使用日 2026-07-24。[当前模型表](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) 列出 `deepseek-flash` 与 `deepseek-v4-pro`。后者列表未列旧名，脚本默认应标记需复核。不能据此推断某个中转是否继续映射，或某个账号一定收到何种错误。
2. [对话协议](https://api-docs.deepseek.com/api/create-chat-completion/) 与 [模型列表](https://api-docs.deepseek.com/api/list-models/) 对应官方根地址下的 POST `/chat/completions` 和 GET `/models`。当前脚本从带 `/v1` 的聊天地址派生 `/v1/models`。建议显式维护两个端点，未验证兼容前缀在各网关的行为。列表可有能力与上限元数据，字段可缺省。
3. [思考模式](https://api-docs.deepseek.com/guides/thinking_mode/) 在当前官方模型默认开启、强度 high，支持 `thinking.type` 与 `reasoning_effort`。思考模式下 temperature 无效。禁止输出解释的提示词不能关闭服务端思考。`reasoning_content` 是推理，`content` 才是最终正文。
4. [旧 R1 参数变更](https://api-docs.deepseek.com/zh-cn/news/news250528/) 明确总输出含思考。[当前 Chat API](https://api-docs.deepseek.com/api/create-chat-completion/) 把 max_tokens 定义为生成 token 上限，usage 的 completion_tokens_details 下可含 reasoning_tokens。300 不等于 300 个汉字，也不保证给正文留足预算。`length` 可能由生成上限或上下文触发，不能据它单独断定是哪一种。`content_filter`、`tool_calls`、`insufficient_system_resource`、`aborted` 均非本脚本文本契约的正常完成。即使 stop 也须校验正文。
5. [错误码](https://api-docs.deepseek.com/quick_start/error_codes/) 区分 400 格式、401 鉴权、402 余额、422 参数、429 限流、500 服务异常、503 过载。脚本把这些情况放入同一冷却。连接失败或超时也不能单凭状态推断为代理问题。

### 其余六家及自定义

| 预设（L484–490） | 官方依据、当前差异和处理建议 |
|---|---|
| 硅基流动 `deepseek-ai/DeepSeek-V3` | [列表](https://docs.siliconflow.cn/docs/api/models-get) 支持 `/v1/models?sub_type=chat`；不筛选会混入非聊天类型。[聊天](https://docs.siliconflow.cn/docs/api/chat-completions-post) 有按模型适用的 enable_thinking。[变更记录](https://docs.siliconflow.cn/docs/release-notes/overview) 有 V3 版本更新，不能将 Pro 或 V3.1 公告套在该 ID 上。旧名可用性待验。 |
| MiniMax `MiniMax-Text-01` | [国内 OpenAI 兼容说明](https://platform.minimax.cn/docs/api-reference/text-openai-api) 示例基址 `api.minimax.cn/v1`，与脚本 `api.minimaxi.com/v1` 不同。当前支持表未见该旧名。M4 和 M3.1-Flash 不能关闭思考，temperature 固定，需区分正文和思考格式。未确认旧域停服，也未确认该兼容接口统一提供模型列表。 |
| 智谱 `glm-4-plus` | [GLM-4](https://docs.bigmodel.cn/cn/guide/models/text/glm-4) 有该系列，[快速开始](https://docs.bigmodel.cn/cn/api/introduction) 确认 `/api/paas/v4/chat/completions`，[兼容说明](https://docs.bigmodel.cn/cn/guide/develop/openai/introduction) 有模型特定思考配置。不能据此确认推导出的 `/api/paas/v4/models` 或账号权限，保留手填。 |
| 通义 `qwen-plus` | [百炼 Chat](https://help.aliyun.com/zh/model-studio/qwen-api-via-openai-chat-completions/) 建议北京从旧 dashscope 域迁到业务空间专属域。区域与密钥需配套，部分模型用顶层 enable_thinking。区分[模型目录](https://help.aliyun.com/zh/model-studio/models/)与可调用的列表 API，未确认所有区域都支持推导路径。 |
| Kimi `moonshot-v1-8k` | [历史示例](https://platform.kimi.com/blog/posts/kimi-api-quick-start-guide) 有旧名。[聊天](https://platform.kimi.com/docs/api/chat) 与[模型列表](https://platform.kimi.com/docs/api/list-models) 支持 moonshot.cn 的 `/v1/chat/completions` 和 `/v1/models`。核对能力和权限，404 也可能是权限问题。 |
| OpenAI `gpt-4o-mini` | [模型页](https://developers.openai.com/api/docs/models/gpt-4o-mini) 列有 Chat，[列表](https://developers.openai.com/api/reference/resources/models/methods/list) 为 `/v1/models`。[Chat 参数](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) 已弃用 max_tokens，o 系列不兼容，按能力使用 max_completion_tokens。不能推断默认 mini 必然失败。 |
| 自定义 | 无通用能力保证。分别配置聊天与可选列表 URL，展示实际目的域，未知参数不猜测，缺列表时保留手工模型名。 |

## 5. 社区线索和取舍

检查[全部 Issues](https://github.com/DaRin1403/xuexitong-autostudy/issues?q=is%3Aissue) 与[全部 PR](https://github.com/DaRin1403/xuexitong-autostudy/pulls?q=is%3Apr)及可见会话，快照返回 11 个 Issue、3 个 PR，均开放。仓库元数据 has_discussions=false。评论是线索，未取用个人截图作为测试数据。

- [#1](https://github.com/DaRin1403/xuexitong-autostudy/issues/1) 讨论早期权限、字体与判断题。评论对字体结果并不一致。[#4](https://github.com/DaRin1403/xuexitong-autostudy/issues/4)、[#9](https://github.com/DaRin1403/xuexitong-autostudy/issues/9)、[#12](https://github.com/DaRin1403/xuexitong-autostudy/issues/12) 的空白现象与 W1–W4 相符，T5 证明存在一条充分路径，不能断言每例同因。[#8](https://github.com/DaRin1403/xuexitong-autostudy/issues/8) 的平台重置可由 U2 解释，地址未必重置。
- [#2](https://github.com/DaRin1403/xuexitong-autostudy/issues/2)、[#3](https://github.com/DaRin1403/xuexitong-autostudy/issues/3) 对应暂停和待机，T8 不证明凌晨存在特定故障。[#5](https://github.com/DaRin1403/xuexitong-autostudy/issues/5) 设置按钮与 Zen 列表并非同一现象。[#10](https://github.com/DaRin1403/xuexitong-autostudy/issues/10) 域名不在 L12 匹配内。[#13](https://github.com/DaRin1403/xuexitong-autostudy/issues/13) 页面跳转与 [#14](https://github.com/DaRin1403/xuexitong-autostudy/issues/14) 登录提醒没有足够因果证据。
- [PR #6](https://github.com/DaRin1403/xuexitong-autostudy/pull/6) `8d76b16` L76–92、489–504 保存平台并反推旧配置，值得借鉴。L30 权限过宽，L607、642 仍依赖固定预算与推理尾段。无须引入额外视频行为。
- [PR #7](https://github.com/DaRin1403/xuexitong-autostudy/pull/7) `cbac2bd` L939–965 检查实际选中集合，并附合成夹具。保留测试思路。新增 758936 字节参考表和构建材料，L608、641–643 仍有原响应风险，L10 更新地址属于另一 Fork。
- [PR #11](https://github.com/DaRin1403/xuexitong-autostudy/pull/11) `f43fb48` L3760–3835、3858 起、5822–5841 对截断、仅推理、解析和提交前复查处理最直接。但缺失终止原因仍可放行，自动翻倍重试有费用，L33 权限过宽，L4 的 1.0.20 与清单 1.0.10 不一致，更新仍指上游。建议提取验收条件，不整体合并。PR 行号均取对应 head 的同名用户脚本。

## 6. 结论和保留项

最有解释力的证据是 T1、T2 和 T4。即使模型生成相同内容，脚本给出的输入、接受片段和解析出的答案也可能不同。T5、T6 进一步说明页面结果和模型结果会分离。**无法证明实际质量差异来自哪一层**，还缺两端的有效模型版本、模式、同一合成输入、终止原因及用量的配对记录。Zen 仍需按计划在相同管理器版本测原生候选交互。

保留单文件、零运行时包、手填模型、默认关闭 AI／题库／上报、顺序处理、视频静音与现有速率设置、已有等待超时与 finish 防重。仅修任务退出和状态边界。无需引入重型 UI、全量字库、视觉外发、并发请求或改变正常播放节奏。
