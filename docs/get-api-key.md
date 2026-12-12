# 配置模型与管理凭据

在服务商官方控制台创建单独的 API 凭据并设置费用限制。不要把凭据发到聊天、截图、日志或配置文件中。若曾公开，先撤销并重新生成。

在脚本设置中先选择平台并核对完整目的地址，点击“管理密钥”。输入框是浏览器原生对话框，输入时可见，不在页面表单中回填。不要在共享屏幕时输入。留空确认可清除该地址的凭据，取消不会修改。也可在管理器菜单中管理已保存平台的凭据。凭据修改立即生效，面板其他字段需要点“保存”。

| 平台 | 预览预设 | 列表和编辑方式 |
|---|---|---|
| [DeepSeek](https://api-docs.deepseek.com/zh-cn/quick_start/pricing/) | deepseek-flash | 官方根地址下的 /models。另支持 deepseek-v4-pro。已知模型显示默认、关闭或思考强度。旧模型名请重新确认 |
| [硅基流动](https://docs.siliconflow.cn/docs/api/models-get) | deepseek-ai/DeepSeek-V4-Flash | 按聊天类型获取列表 |
| [MiniMax](https://platform.minimax.cn/docs/api-reference/text-openai-api) | MiniMax-M4 | 国内 minimax.cn，手填，独立推理字段 |
| [智谱](https://docs.bigmodel.cn/cn/api/introduction) | glm-5.4 | 手填，使用 v4 接口 |
| [百炼](https://help.aliyun.com/zh/model-studio/qwen-api-via-openai-chat-completions/) | qwen-plus | 北京兼容地址，手填。工作空间专属域名请用自定义并核对所属地域 |
| [Kimi](https://platform.kimi.com/docs/api/list-models) | kimi-k3.1-pro | /v1/models，权限以账号为准 |
| [OpenAI](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) | gpt-4o-mini | /v1/models，列表包含非聊天模型，使用 max_completion_tokens |

未确认统一列表协议的服务商直接支持手填。自定义地址须为 HTTPS，末尾为 `/chat/completions`，禁止内嵌凭据、查询及片段。管理器可能要求单独批准该域名。只有确认信任后才授权，勿对所有域名放行。列表返回某个 ID 不能保证当前账号能够调用。预设来源于文档，不代表实测质量排名。

生成上限设为 0 时由脚本按任务与已知能力选择。思考可能占用生成预算，遇到截断时先核对模式、用量和上下文。超时并不代表未计费，脚本不会自动扩大预算重发。修改凭据或保存配置后会解除旧冷却。手动填写的模型名不会记录在诊断日志中。管理器存储提供脚本间隔离，不保证磁盘加密。
