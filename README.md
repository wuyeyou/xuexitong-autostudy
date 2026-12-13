# 学习通刷课助手 · W

单文件用户脚本，基于 [DaRin1403/xuexitong-autostudy v1.0.10](https://github.com/DaRin1403/xuexitong-autostudy/tree/12ae23c5ee07e802fa8cc3365ec3b38870d02be1)。本分支是 **1.1.0-beta.6 预览版**，未发布稳定版本。脚本依赖浏览器、脚本管理器和页面自身提供的控件，无第三方运行时包。

beta.6 汇总响应截断的题号，并识别新版独立正文区域。截断时不会自动花费额度重试。已有填写会被保留，但不算本轮核验。浏览器阻止自动播放时，请点播放器本身的播放按钮。脚本在章节详情和独立作业页启动，课程任务列表本身不显示面板。仅保存密钥不会启用 AI，勾选后还要点「保存并应用」。请手动更新后刷新页面，见[实测范围与待验证项](docs/TEST-REPORT.md)。

## 安装预览版

1. 在用户脚本管理器中停用其他同类脚本和原版，避免两份脚本同时操作页面。先保留旧安装以便退回。内置浏览器的暴力猴最新实测对应 beta.5。
2. [手动安装第二阶段预览脚本](https://raw.githubusercontent.com/wuyeyou/xuexitong-autostudy/implementation/phase-2/%E5%AD%A6%E4%B9%A0%E9%80%9A%E5%88%B7%E8%AF%BE%E5%8A%A9%E6%89%8B.user.js)。核对脚本名“学习通刷课助手 · W”、版本和请求域名，确认后安装。若管理器没有接管链接，可下载文件并通过管理器导入。
3. 在原有章节或独立作业页打开粉色设置面板。先选平台、核对地址，再用“管理密钥”输入或清除对应凭据。拉取列表后用“可选模型”选择，也可手填。勾选启用 AI，保存后重开检查。更换安装身份时管理器可能不共享旧设置，需重新配置。
4. 默认关闭 AI、题库、自动提交、题目收集和状态上报。开启 AI 会把题目文本和选项交给指定服务商。开启题库后会向另外两家 HTTPS 服务发送题干。请遵守课程、学校和平台规则，在有授权的环境中使用，先用本地合成页面验证。模型可能出错。

**自动提交开关**控制同一套填写流程。关闭时填完停留在页面；开启后，全部已识别容器均通过输入检查、填写、完整回读和提交前复查，且存在明确提交入口时才会触发。缺少题目、已有输入、控件冲突、文字不可信或请求异常时可能需要人工复核。填写完成度不代表答案正确，也不证明平台接收。详见[填写与提交说明](docs/模块-自动答题.md)。

## 使用与回退

- 播放器沿用页面的 Video.js，默认静音、2 倍。点击面板暂停可取消进行中的任务，再点开始重新检查当前页面。网络停滞、播放器失效或页面没有确认结束时会提示检查。
- [服务商配置与隐私](docs/get-api-key.md) · [练习记录与自检](docs/模块-练题自测.md)
- 本预览版须手动安装。管理器的更新和下载地址只指向本 Fork 未来的 `stable` 分支，当前尚未建立该渠道，检查更新可能提示找不到文件。开发分支不会自动推送给稳定用户。回退预览时停用 W，再按需恢复之前的安装，勿让两版并行。不要把旧版自动提交设置直接当作安全配置。

## 开发与验证

完整克隆仓库后使用 Node.js 24。`node --test` 运行两套测试，第一阶段从 Git 的 `12ae23c` 读取基准，第二阶段直接读取工作文件。仅有源码压缩包时执行 `node --test tests/phase2.test.cjs`。默认零 API 费用。

`node tests/panel.cjs` 启动回环测试页。打开 `http://127.0.0.1:18761/`，待出现 PASS 后可继续体验模拟模型列表。此页禁用外部请求，不要输入真实凭据。Ctrl+C 关闭。

可选的 `node tests/routes.cjs` 需要本机有带 libvpx 的 FFmpeg。浏览器打开终端显示的回环地址，依次运行 17 个合成页面，核对终端 17 条 PASS。最后一页若标题显示「等待手动播放」，请在 90 秒内点音频控件播放。视频由 FFmpeg 在内存生成，生产脚本和默认测试不依赖 FFmpeg。

`node tools/check-distribution.cjs` 校验预览渠道。稳定发版前另用 `--stable` 检查正式版本，当前预览应被拒绝。不要把开发分支直接当作稳定安装源。

[审计](docs/AUDIT.md) · [原计划](docs/REFACTOR-PLAN.md) · [实施报告](docs/IMPLEMENTATION-REPORT.md) · [测试报告](docs/TEST-REPORT.md)

## 🙏 致谢

本项目在开发过程中参考了以下开源项目的思路与接口约定:

- [ocsjs(OCS 网课助手)](https://greasyfork.org/cs/scripts/457151)
- [chaoxing-toolkit](https://github.com/pang-qin/chaoxing-toolkit)
- [fuckCourse](https://github.com/sheshuyu/fuckCourse) / [Samueli924/chaoxing](https://github.com/Samueli924/chaoxing)

## 📄 License

[MIT](LICENSE) © cx-auto-study contributors

---
