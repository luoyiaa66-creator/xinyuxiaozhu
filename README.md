# 心语小筑

一个可以自己选择模型的中文情感陪伴应用。小暖和小屿可以陪你梳理心情、整理对话，也可以在双人交流室里从不同角度回应同一个问题。支持浏览器和 Android，使用 React、TypeScript、Vite 与 Capacitor 构建。

**无需注册或部署账号服务器。** 自备可用的模型 API Key。请求由当前设备直接发给你指定的服务商。项目不提供免费模型额度，不包含共享密钥、预设账号或管理员后台。

## Android 直接安装

[**下载心语小筑 Android 安装包（v1.0.0）**](https://github.com/luoyiaa66-creator/xinyuxiaozhu/releases/download/v1.0.0/xinyuxiaozhu-android.apk) · [版本说明与 SHA-256 校验值](https://github.com/luoyiaa66-creator/xinyuxiaozhu/releases/tag/v1.0.0)

1. 用 Android 手机点击上方链接，下载 `xinyuxiaozhu-android.apk`。如果在电脑上下载，请将文件传到手机。
2. 打开下载的 APK，按系统提示安装。若系统要求授权，请核对下载来源，仅为本次使用的浏览器或文件管理器允许安装，完成后可关闭该权限。
3. 打开心语小筑，填写自己的接口地址、模型 ID 和 API Key，点击 **测试连接并进入**。直接安装无需准备开发环境。

> 已安装开源调试版的用户请注意，正式版使用独立签名。若遇到签名冲突，请先另行保存重要聊天，再卸载调试版并安装正式版。卸载会清除本机数据。旧账号版使用不同包名，可以共存。

## 第一次使用

1. 从自己信任的模型服务商控制台获取 HTTPS 接口地址、已开通的聊天模型 ID 和 API Key。建议新建一个仅供本应用使用、带额度限制的密钥。
2. 启动网页或 Android 应用，按下表填写。请先核对域名，最后粘贴密钥。修改接口地址会清空已填密钥。
3. 点 **测试连接并进入**。应用向所选模型发送一条“请只回复 OK”的短消息，不附带本机聊天历史。只有接口返回 HTTP 2xx 且包含非空文本才进入聊天。测试可能产生少量费用，等待上限约 30 秒。
4. 进入后，先发一句“你好”，确认回复正常，再尝试识图和双人交流。测试通过只表示文本调用可用。
5. 点顶部 **API 设置** 或手机端 **我的 → 断开连接并更换 API** 返回配置页。刷新页面或重新启动应用后需要再次填写密钥。断开连接不会清除聊天。

| 输入项 | 示例或填写方法 |
| --- | --- |
| 接口地址 · Base URL | 如 `https://example.com/v1`，示例域名不可调用。请替换为实际地址，不要填写控制台网页、密钥或带查询参数的链接。 |
| 模型 ID | 复制服务商调用示例里的 `model` 值，保留大小写和版本号。优先使用支持非流式文本回复的聊天模型。 |
| API Key | 仅粘贴密钥本身，不加引号或 `Bearer ` 前缀。请勿将密钥写进源码、截图、聊天消息或 Issue。 |

### 接口兼容性

- OpenAI Chat Completions 兼容格式为默认方式。填写 `https://example.com/v1` 时会请求 `https://example.com/v1/chat/completions`，也可以直接填写完整的 `/chat/completions` 地址。返回文本取自 `choices[0].message.content`。
- 地址包含 `anthropic` 时使用 Messages 格式，自动补齐 `/v1/messages`。返回结果应包含 `content` 中的文本块。自定义代理地址需与上述规则一致。
- 单独支持 Responses、流式输出、图像生成或向量嵌入的接口不能直接替代上述聊天接口。接口需支持 `temperature` 和 `max_tokens` 参数。请直接填写最终地址，应用不跟随重定向。

## 日常使用和数据

- **会话**　创建不同角色和性格的会话，在会话列表中切换。双人交流会使用所选会话的上下文。
- **图片**　选用支持视觉输入的模型。上传前遮挡真实姓名、联系方式等信息。分析聊天截图时可指定双方身份。
- **语音**　使用设备或浏览器的语音合成能力，声音和可用性取决于系统。无需额外提供语音密钥。
- **手账和记忆**　可查看按日记忆、管理关系档案和清理会话。数据保存在当前站点或应用的本地存储中，界面中的记忆路径是逻辑标识。存储空间有限，不能作为唯一备份。
- **费用**　识图、双人讨论和长对话摘要可能触发额外请求。以服务商账单为准。

### 隐私边界

应用仅在运行内存中保留连接配置，不主动把 API Key 写入本地存储。设备上的聊天、摘要和关系档案没有账号隔离或额外加密。更换密钥或模型后仍可看到原来的会话，后续请求可能将相关历史、图片和摘要发给新的服务商。请勿在共用设备上处理私密内容。

若需彻底清除本机数据，先保存需要保留的内容，再在浏览器中清除该站点的数据，或在 Android 系统设置中清除本应用的存储空间。此操作会删除本机历史，无法清除服务商已经接收的数据。密钥泄露时请立即在服务商后台撤销，检查调用记录和账单。

仅在你信任的构建或自行部署的页面中输入密钥。网页代码、浏览器扩展、调试工具和设备环境均可能读取运行中的信息。不要向他人提供含共享密钥的客户端。本应用用于日常交流，不提供专业诊断或紧急援助。

## 本地运行

准备 Git、Node.js 和 npm。本项目使用 Node.js 24 运行测试。克隆后直接在仓库根目录执行以下命令，无需 Python、数据库或环境变量。

```sh
git clone https://github.com/luoyiaa66-creator/xinyuxiaozhu.git
cd xinyuxiaozhu
npm ci
npm run dev
```

打开终端显示的本机地址，默认是 `http://localhost:5173`。停止服务可按 Ctrl+C。本地页面使用 HTTP 时，模型服务地址仍必须使用 HTTPS。

```sh
npm test
npm run build
npm run preview
```

测试用模拟接口验证认证失败、空响应、成功进入、聊天、密钥不落盘和断开连接，不需要真实密钥。构建产物位于 `dist/`。静态部署时将该目录发布到独立 HTTPS 站点的根路径，避免和其他应用共用同一来源。不要直接双击打开 HTML，也不要发布整个工程目录。

## 开发者可选 · 构建 Android 测试包

使用 JDK 17、Android SDK 34 和 Build Tools 34.0.0，设置好 `JAVA_HOME` 与 `ANDROID_HOME`。首次构建需要下载 Gradle 和 Android 依赖。建议把仓库放在简短的英文路径下。

在完成 `npm ci` 后执行以下命令。脚本首次自动创建 Android 工程，之后重新编译网页并同步到原生工程，同时关闭 Android 自动备份。

```sh
npm run android
npx cap open android
```

也可在项目根目录使用终端构建。

| 环境 | 命令 |
| --- | --- |
| Windows PowerShell | `cd android` 后执行 `.\gradlew.bat assembleDebug` |
| macOS / Linux | `cd android && ./gradlew assembleDebug` |

测试包位于 `android/app/build/outputs/apk/debug/app-debug.apk`，包名为 `com.xinyuxiaozhu.open`。它与旧版独立安装，不会自动读取旧账号或迁移历史。修改前端后需回到项目根目录重新执行 `npm run android` 并重新打包。正式分发请使用自己保管的发布签名，切勿提交签名文件、密码或旧 APK。

## 常见问题

| 现象 | 排查方法 |
| --- | --- |
| 401 / 403 | 确认密钥有效、所属服务商和区域一致，且已开通所选模型。 |
| 404 | 核对接口路径和模型 ID，检查是否重复填写了版本路径。 |
| 429 | 查看额度、速率限制和并发限制，稍后再试。 |
| 网页失败，Android 可用 | 检查服务商是否允许浏览器跨域调用并允许所需请求头。原生 Android 使用 Capacitor HTTP。请勿关闭浏览器安全保护。 |
| 返回空文本或超时 | 改用非流式普通聊天模型，核对响应格式，检查网络和服务商状态。 |
| 能聊天但不能识图或朗读 | 确认模型支持图像输入，并检查系统语音引擎和中文语音包。 |

## 代码导航

- `src/components/ConnectScreen.tsx` 和 `src/connection.ts` 管理连接界面与测试流程。
- `src/standalone/standaloneLlm.ts` 处理模型请求及多模态输入。
- `src/standalone/standaloneEngine.ts` 处理聊天、会话、手账和本机记忆。
- `src/standalone/skillBundle.json` 与 `standaloneKnowledge.ts` 提供内置知识资料和检索逻辑。
- `test/connection.test.mjs` 包含不访问真实模型的回归测试。

## 致谢与许可

本项目基于 [goutoujunshi](https://github.com/shengjidaguai-china/goutoujunshi) 的知识材料开发，保留原作者 powerycy 的版权声明。代码采用 [MIT 许可证](LICENSE)。第三方依赖遵循各自的许可证。提交问题时请使用虚构示例，避免附带真实对话和密钥。
