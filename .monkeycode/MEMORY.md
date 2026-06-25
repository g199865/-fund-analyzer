# 用户指令记忆

本文件记录了用户的指令、偏好和教导，用于在未来的交互中提供参考。

## 格式

### 用户指令条目
用户指令条目应遵循以下格式：

[用户指令摘要]
- Date: [YYYY-MM-DD]
- Context: [提及的场景或时间]
- Instructions:
  - [用户教导或指示的内容，逐行描述]

### 项目知识条目
Agent 在任务执行过程中发现的条目应遵循以下格式：

[项目知识摘要]
- Date: [YYYY-MM-DD]
- Context: Agent 在执行 [具体任务描述] 时发现
- Category: [运维部署|构建方法|测试方法|排错调试|工作流协作|环境配置]
- Instructions:
  - [具体的知识点，逐行描述]

## 去重策略
- 添加新条目前，检查是否存在相似或相同的指令
- 若发现重复，跳过新条目或与已有条目合并
- 合并时，更新上下文或日期信息
- 这有助于避免冗余条目，保持记忆文件整洁

## 条目

### 基金分析工具项目概览
- Date: 2025-06-25
- Context: Agent 在执行项目初始化时发现
- Category: 工作流协作
- Instructions:
  - 项目位于 /workspace/fund-analyzer/
  - 纯前端 Vite 项目，无后端
  - 三个页面标签：行情(搜索+详情)、自选(localStorage)、大盘(资金流+板块+指数)
  - 深色主题 GitHub 风格 UI
  - 底部导航栏切换页面

### 构建与启动
- Date: 2025-06-25
- Context: Agent 在配置开发环境时发现
- Category: 构建编译
- Instructions:
  - 启动命令: `cd /workspace/fund-analyzer && bash start.sh`
  - start.sh 会先预取板块数据 curl → public/sectors.json，然后启动 Vite dev server
  - Vite 监听端口 8000
  - 恢复项目: `unzip fund-analyzer.zip && cd fund-analyzer && npm install && npm run dev`

### 基金 API 的关键问题和解决方案
- Date: 2025-06-25
- Context: Agent 在调试 API 请求时发现
- Category: 排错调试
- Instructions:
  - **TLS socket hang up**: Vite Node 代理连接 push2.eastmoney.com 时 TLS 连接池会崩，解决方案: (1) 板块数据用 start.sh 预取静态 JSON 绕过代理 (2) 所有 API 调用必须串行执行，不能并发 Promise.all
  - **jsonpgz 固定回调**: fundgz.1234567.com.cn/js/{code}.js 忽略回调参数，始终返回 jsonpgz(...)，必须用 jsonpFixedCallback 辅助函数
  - **Referer 头**: api.fund.eastmoney.com/f10/lsjz 需要 Referer: https://fund.eastmoney.com/ 头，通过 Vite proxy 代理添加
  - **可用的板块代码**: BK0482(半导体), BK0484(芯片), BK0525(AI), BK0493(新能源车), BK0465(医疗器械), BK0476(化学制药), BK0511(军工), BK0451(证券), BK0478(有色金属), BK0480(航天航空)

### 基金 API 端点
- Date: 2025-06-25
- Context: Agent 在实现数据获取时发现
- Category: 环境配置
- Instructions:
  - 基金搜索: https://fundsuggest.eastmoney.com/fundsearch/api/search.ashx?key={code}
  - 基金估值(实时): https://fundgz.1234567.com.cn/js/{code}.js (jsonpFixedCallback)
  - 基金净值历史: https://api.fund.eastmoney.com/f10/lsjz (Vite proxy: /api/fund/nav)
  - 市场资金流: https://push2.eastmoney.com/api/qt/stock/get (Vite proxy: /api/market/flow)
  - 北向资金: https://push2.eastmoney.com/api/qt/kamt.kline/get (Vite proxy: /api/market/north)
  - 指数行情: https://push2.eastmoney.com/api/qt/stock/get (Vite proxy: /api/market/index)
  - 板块资金流: public/sectors.json (静态预取，不通过 Vite 代理)

### GitHub 推送问题
- Date: 2025-06-25
- Context: Agent 在尝试推送代码时发现
- Category: 运维部署
- Instructions:
  - 远程仓库: https://github.com/g199865/-fund-analyzer.git
  - 用户账户: g199865 / 1980035877@qq.com
  - GitHub 密码认证已禁止，需要 Personal Access Token (PAT)
  - 用户无法访问 https://github.com/settings/tokens 页面获取 Token
  - 备用方案: 使用 git bundle 或 zip 压缩包传递代码
  - zip 备份: /workspace/fund-analyzer.zip (已包含完整 git 历史)
