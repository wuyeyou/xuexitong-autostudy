# 1.1.0-beta.5 任务页实测后的修正 · 2026-12-13

基于 beta.4（`daa2ad5`）。仍是单文件、零新增运行依赖、相同安装身份和配置格式。默认不外发题目，不自动提交。保留原有版本记录，真实验证与合成结果分见[测试报告](TEST-REPORT.md)。

- `getAnswers` 原来对单题生成失败也启动 5 秒全局冷却，顺序循环会立刻跳过其余题。收到明确的 stop、length 或 content_filter 且校验失败时只拒绝本题，不放宽解析，不重试，不切换题库。鉴权、限流、异常包和传输失败仍受原保护。没有改变用户的思考模式或放大默认预算。
- `answerGroup` 分别统计当前有输入和本轮完整回读一致的题数。已有答案、多空部分填写、页面变化均不按全卷核验通过处理。保留 `canSubmit` 的原门槛。密钥管理成功后清除旧表单错误。
- `mediaTask` 对播放前就返回非待办的视频单独提示，留在当前页。带明确完成图标且没有待办的章节仍遵循原切章设置。需要手动回看时先关闭自动切章。
- `chapter` 仍等待动态加载。到期后，带正文段落且无任务框架和图标的页面提示人工阅读。无图标 PDF 和图片不再只凭滚动结束自动切章。
- `monitor` 在浏览器返回 NotAllowedError 时等待用户点击播放，90 秒无进展会停止。其他拒播仍有限次重试。取消、页面离开及结束均复用原有清理。未修改浏览器权限或平台限制。

回退可重新安装 `daa2ad5` 对应脚本，切勿并行运行两版。开发分支未设置为自动更新源。

# 1.1.0-beta.4 增补 · 2026-12-13

重新核对上游 v1.0.10（`12ae23c`）与 beta.3（`01a96ee`）。

- 上游 main 第 1714–1738 行识别三种章节路径和六种作业路径。章节缺少 `mooc2=1` 时会追加参数并重新导航。W 的 start 按路径尾部识别，保留了这些 HTTPS 页面，不强制改写版本。两条实测章节入口已经带此参数，未发现强制跳转能解决面板缺失的证据。
- 上游 chapterLoop 第 1605–1629 行按任务图标分流，无图标时用 newChapterLoop 搜索模块。W 的 chapter 同样寻找无图标的模块。两者都不会在课程主页自动遍历任务列表。上游 homeworkTask 第 1448–1464 行只找 .questionLi，W 的 questionRows 兼容两种结构并排除纯外层容器。独立作业页、普通视频和 AI 对话是不同入口。
- 上游 clickNextSection 第 1492–1503 行和普通章节分支第 1665–1669 行均优先选择第一个 .nextChapter。beta.3 仍会命中隐藏链接。beta.4 将选择逻辑提取为 nextChapterButton，优先采用可见的 #prevNextFocusNext，再找可见旧链接和带交互语义的文字按钮。禁用时停止。仍由原有完成条件与自动切章开关控制，点击只报告已请求切换。
- 扩展新建标签页报错发生在用户脚本安装之前，此补丁不修改管理器或浏览器设置。见[验证记录](TEST-REPORT.md)。

# 1.1.0-beta.3 增补 · 2026-12-13

基于 beta.2 的 `6f0bba3`，保留安装身份、存储键和默认关闭的外发开关。下方旧版记录按当时验证范围理解。

- `mediaTask` 原本只在播放前设置一次，日志照抄设定值。`playbackSpeed` 优先选用播放器提供的速率菜单，启动及首次进度变化时有限尝试，之后读取媒体元素的实际倍速。菜单明确禁用或缺少该档时不强制更改。无法取得 Video.js 实例时可监听原生播放事件。
- `monitor` 遇到播放中提前出现的任务完成标志会继续观察。已完成卡片由 `replaySpeed` 在手动播放时单独处理，复用现有轮询，不自动重播。保留上限判断。
- `editSecret` 以前会在面板尚未保存时按旧配置重启任务。现在密钥独立保存，`showConfigUI` 显示实际启用项、当前地址有无密钥和常驻保存按钮。保存后经 `loadConfig` 重新读取再应用。取消开关变更会提示。未启用来源时 `answerGroup` 只统计可解析的未填题目并提示一次，避免逐题重复报错。
- 见[验证记录](TEST-REPORT.md)。以上修复覆盖可复现分支，尚不能确定用户原浏览器中开关未生效的具体原因。

# 1.1.0-beta.2 增补 · 2026-12-12

用户实测表明 beta.1 的模拟覆盖不足。以下旧版报告保留为历史记录，其中 W1、W3 和 V1 的测试结论不能推广到此前没有覆盖的页面结构。本轮在同一开发分支修复，安装身份和存储格式不变。参见[新旧版对照](TEST-REPORT.md)。

- 视频原本在整个文档的 textContent 中搜索上限提示，包含脚本字符串和未显示的模板。上游只在无任务图标的分支使用类似检查，beta.1 将它扩大到了有图标的章节。videoLimitShown 现在核对渲染文本与可见片段。保留可见平台上限提示和用户设置的时长上限。
- 原先同时收集 .TiMu 和 .questionLi 会把外层布局算成一道题。questionRows 过滤纯外层容器，在页面声明题量能核对时排除空的隐藏占位，保留有独立题型的歧义节点。识别数与显示题量不符则停止，避免残缺提交。处理前后都复查。
- extract 原先强制要求选项与原生 radio 或 checkbox 数量相同。现在也支持 .answerBg 内独立的 .answer_p，并在单次点击后读取 .check_answer、.check_answer_dx 或明确的 ARIA 选中状态。若读不到对应状态，仍按失败处理。结构线索来自[公开的选项选择器示例](https://greasyfork.org/en/scripts/560588/code)和[状态标记示例](https://greasyfork.org/en/scripts/581791/code)，未引入外部脚本。尚未取得用户实际页面的 DOM，不能断定具体嵌套结构。
- 识别日志增加容器、原生控件和选项卡数量，便于在不披露题干的情况下定位问题。缺项时不再提示直接手动提交。工具改为异步读取管道，处理延迟输入，真实接口测试已通过。

---

# 第二阶段实施报告 · 1.1.0-beta.1

2026-12-12 · [Fork 工作分支](https://github.com/wuyeyou/xuexitong-autostudy/tree/implementation/phase-2) · [生产代码与测试提交 3eea315](https://github.com/wuyeyou/xuexitong-autostudy/commit/3eea3157b6d776dae7fcefc2c776ccc58c87dbef) · [测试报告](TEST-REPORT.md)

**适合独立试用，暂不建议发布稳定版。** [第一阶段审计](https://github.com/wuyeyou/xuexitong-autostudy/blob/7286966c9631669e319970363420a5f9423a643e/docs/AUDIT.md) 的 25 项中，19 项已有修复和对应验证，6 项仍需处理或补充环境证据。本计数按原审计编号，不按改动行数或断言数。真实服务可用性、浏览器扩展权限和实际平台是否接收提交不能从模拟通过推导。

## 实施范围

从 `audit/phase-1@7286966` 建立 `implementation/phase-2`，上游仍为 `12ae23c`。保留 MIT LICENSE、cx-auto-study contributors 署名及历史。第一阶段文档未变，旧复现实验从 Git 读取固定版本。生产文件 [学习通刷课助手.user.js](https://github.com/wuyeyou/xuexitong-autostudy/blob/3eea3157b6d776dae7fcefc2c776ccc58c87dbef/学习通刷课助手.user.js) 从 1739 行、86967 字节变为 1060 行、57262 字节。仍是单文件闭包，无包管理器、打包步骤和第三方运行时依赖。测试工具使用 Node 内置模块，历史测试另需 Git。

采用方案 B。预设、存储、网络、协议、面板、提取、填写、任务和调度分段实现。闭包外没有测试 API。保留原樱花粉样式、折叠、拖动、手填模型、Video.js 获取、静音、速率和顺序处理。删除静默成功、未经验证的全页查找、重复请求路径和主动更新轮询。原有重复的四条填写路径现在调用同一组函数。

**有意调整**。第二阶段批准的开关规则取代第一阶段一律人工确认的建议。新装及旧设置迁移默认关闭自动提交。打开后对原有入口统一执行完整性门槛，不按业务名称另加拦截。关闭时不会点击弹题“继续学习”等可能带有提交语义的动作，需用户接手。未新增网站路由。按用户确认的安全与完整性要求停用两路 HTTP 题库、随机来源头、故意写错和不可信字体替换；不再强制改写章节 URL。原来只能依赖这些路径的页面可能需要手动处理。没有把无法验证的能力写作已保留。

## 审计逐项核对

行号均为上述生产代码提交。**已修复**代表已修复并通过列出的测试或静态核验。**待处理**代表已确认且已有部分处置，但不计入闭环。测试编号 T1–T10、U1/U2 沿用审计报告，英文短名来自浏览器夹具输出。

| 项目 | 状态 | 原行为 → 当前行为，位置和证据 |
|---|---|---|
| A1 | 已修复 | 推理尾段、截断也算成功 → 只接受单个正常终止的 assistant 正文，拒绝错误、拒答和工具调用。response、getAnswers L254–334。T1、截断且题库开启反例 |
| A2 | 已修复 | 全部 300 和 30 秒 → 按任务、思考和模型分配预算，独立超时与用量。payload L222–253。A2 请求与能力测试 |
| A3 | 已修复 | 子串猜测、丢空 → 全串校验、判断枚举、选项范围和空数校验。parseAnswer L270–290。T2、multi、judge |
| A4 | 已修复 | 状态丢失、共用十分钟冷却 → 一次结算、主动取消、HTTP 分类、限流等待和配置重置。request、getAnswers L147–192、292–334。T3 与冷却测试 |
| A5 | 已修复 | 等所有来源、错误消息成为答案 → 显式启用的 HTTPS 顺序回退，只读成功数据字段。L319–334。A5 测试 |
| A6 | 待处理 | 重复旧预设 → 单一表、官方现行示例、禁止旧 DeepSeek 名称。L44–96。A2/A6 通过，全部服务商账号与模型授权未实测 |
| I1 | 待处理 | 题干裁剪、压缩选项 → 保留材料和下标，拒绝缺项、歧义和非文本。extract L636–682。T4、stale 通过，未覆盖全部混排、跨容器材料和延迟加载结构 |
| I2 | 待处理 | 部分字形匹配后整块覆盖 → 原 DOM 保留，标记未消除时阻断。L605–610、636–648。font 通过，尚无可信的完整文字恢复替代实现 |
| W1 | 已修复 | 未选中也返回 true → 单控件操作、完整选中集合回读。L663–705。T5-empty、readback、multi、judge |
| W2 | 已修复 | 全页 UE、只比长度 → 题内节点与编辑器绑定，逐空全文核对，不覆盖已有内容。L613–635、683–705。T6、oldtext |
| W3 | 已修复 | 已提取题作分母、比例触发 → 原始容器全量复查，默认关，开启要求全部通过。L734–789。T5、off、on、duplicate、added-question |
| W4 | 已修复 | 失败仍点全局按钮 → 弹窗作用域检查、唯一入口、统一开关。trigger L716–733。popup-off、popup-on、scoped、no-global-submit |
| W5 | 已修复 | 保存收到的候选 → 默认关闭收集，仅逐题回读通过时写入 verified。record L706–714。W5/S3 测试。该记录不是服务端结果 |
| C1 | 已修复 | 切平台后迟到写回、重开显示错误 → 取消旧请求，保存和恢复平台、地址、模型。L208–220、446–571。U1、U2、closed |
| C2 | 待处理 | datalist → 原生 select 和独立文本框。L446–571。三端 DOM 验证通过，Chromium 键盘已核验，Zen 与 Firefox 原生弹出菜单的人手交互待验 |
| C3 | 待处理 | 缺少域名声明、统一猜测列表 → 具体域名、显式列表地址、过滤及手填。L18–29、44–53、194–207。C1/C3 通过，实际管理器授权和部分厂商列表契约待验 |
| C4 | 已修复 | 覆盖旧偏好、写失败仍提示成功 → 白名单迁移、只读保护、保存回读。L98–144。T7、无效旧地址、invalid |
| S1 | 已修复 | 旧密钥回填、网页存储、跨源共用 → 管理器按平台和完整端点隔离，无旧值回显，无 localStorage。L68–128、435–445。S1–S3、privacy |
| S2 | 已修复 | 动态 HTML 和原始错误日志 → 固定模板、文本节点、原生 Option、富文本转义。L339–346、446–571、613–635。privacy 和源码核对 |
| S3 | 已修复 | URL、DOM、日志随上报发送 → 默认关闭，只发版本和枚举状态到回环地址。L68–78、1025–1056。W5/S3、S1–S3 |
| D1 | 已修复 | 旧说明夸大得分、保密和更新能力 → 更新 README 与三份说明，手动安装地址下载文件与提交逐字节一致。文档静态核验 |
| V1 | 已修复 | 拒播循环、没有退出 → 连续尝试上限、停滞超时、错误及取消清理。monitor L818–898。T9、media |
| V2 | 已修复 | 忙时先记 URL，暂停仍启动 → 单任务、变页取消、空闲接管当前页，恢复重新检查。watch L986–1024。T8、cancelled |
| V3 | 待处理 | ended 直接报完成、整段时长累计 → 视频等待页面确认，按观察到的播放进展估算时长，跨日重读。L810–921、934–984。T9、V3 通过，真实不同页面的完成标识、跨标签并发计时仍待验 |
| R1 | 已修复 | 上游 main 双更新源和自动刷新 → Fork 独立安装身份、stable 地址、无刷新、无 BOM，预览不能通过正式检查。L1–31、version.json、tools/check-distribution.cjs。T10、R1 |

## API、配置与隐私

- [DeepSeek 模型表](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/)、[模型列表](https://api-docs.deepseek.com/api/list-models/)、[思考模式](https://api-docs.deepseek.com/guides/thinking_mode/)和[响应协议](https://api-docs.deepseek.com/api/create-chat-completion/)于 2026-12-12 复核。默认 deepseek-flash，支持 deepseek-v4-pro。默认让服务端选模式，另可关闭或明确 low/high/max。省略不适用的 temperature。若列表提供输出上限、上下文及强度，则在会话内用于约束。按 UTF-8 字节作保守估算，不能替代真实分词器。
- 自动上限下，已知 DeepSeek 短格式非思考 512、思考或默认 2048，长正文分别 3072、6144。可手动设上限，最长 16384。生成预算可能被思考消耗。日志记录输入、生成、推理三个计数，推理是生成的明细，不重复相加。超时默认 60 秒，可调 5–300 秒。不自动付费重发。冷却只影响后续请求，保存配置或改凭据可解除。
- [硅基流动](https://docs.siliconflow.cn/docs/api/models-get)过滤聊天类型，[MiniMax](https://platform.minimax.cn/docs/api-reference/text-openai-api)取独立推理字段，[智谱](https://docs.bigmodel.cn/cn/api/introduction)保留 v4 路径，[百炼](https://help.aliyun.com/zh/model-studio/qwen-api-via-openai-chat-completions/)保留北京兼容地址，[Kimi](https://platform.kimi.com/docs/api/list-models)使用官方列表，[OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)使用 max_completion_tokens。未证实的列表不发探测，非 DeepSeek 模式按服务端默认处理。未知模型不能保证适配。
- 新身份与原安装的 GM 存储可能不共享。可见的旧 cxConfig 仅迁移合法非敏感偏好，保存时写 cxConfigV2；跨身份时需手动核对重填。不会搬运旧凭据、自动提交、上报、题目记录或题库授权。旧安装中的原数据没有被自动清除。管理器存储并非加密保险箱。原生输入对话框内容可见，清除当前端点凭据需要在管理密钥时留空确认。
- 请求不附站点 Cookie，要求管理器拒绝重定向，额外检查返回地址。使用支持相关字段的新版 [Tampermonkey](https://www.tampermonkey.net/documentation.php?locale=en&q=GM_xmlhttpRequest)。旧管理器若忽略重定向策略，事后检查不能撤销已发送数据。自定义 HTTPS 仍需确认目的方可信。

## 渠道和回退

预览版[手动安装](https://raw.githubusercontent.com/wuyeyou/xuexitong-autostudy/implementation/phase-2/%E5%AD%A6%E4%B9%A0%E9%80%9A%E5%88%B7%E8%AF%BE%E5%8A%A9%E6%89%8B.user.js)，建议先停用原版。更新和下载只读本 Fork 预留的 stable。该分支目前不存在，管理器检查可能提示 404。本次没有推送 stable、改 main、打 tag、创建 Release 或上游 PR。分发检查是本地工具，不是 GitHub 强制分支保护。

下一阶段先完成实际管理器与授权环境验证，确认未加载题目、嵌套编辑器和播放器状态。通过后再将正式三段数字版号和 stable 清单同提交，运行 `node tools/check-distribution.cjs --stable`，复核版本严格递增、文件摘要和安装身份，单独批准后才建立稳定分支。预览回退可直接停用 W。未来已分发版本回滚应以更高补丁号恢复上个已知安全实现，保留独立更新源和凭据边界。
