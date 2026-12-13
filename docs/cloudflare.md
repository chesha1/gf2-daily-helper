<h1>Cloudflare Worker 部署方法</h1>

> [!NOTE]  
> 并不推荐 cloudflare worker 免费用户使用 cloudflare 部署，免费计划版本的每日助手需要尽量让 CPU 时间在 10 ms 以内，满足 [Workers Free Plan 的限制](https://developers.cloudflare.com/workers/platform/pricing/#workers)，感觉不太稳定

- [本地开发与验证](#本地开发与验证)
- [部署](#部署)
- [如果你是 cloudflare worker 免费用户](#如果你是-cloudflare-worker-免费用户)

## 本地开发与验证

建议使用 Node.js 26 LTS（至少 26.12.0）和 pnpm 12.5.1。在仓库根目录执行 `pnpm install --frozen-lockfile`。项目内的 [Cloudflare CLI](https://developers.cloudflare.com/cf/projects/) 会调用 [Vite 插件 v2](https://developers.cloudflare.com/workers/vite-plugin/v2-beta/)，入口仍为 [src/index-cf.ts](../src/index-cf.ts)。

| 命令 | 用途 |
| --- | --- |
| `pnpm run dev` | 启动本地 Worker |
| `pnpm run build` | 将生产构建写入 `.cloudflare/output/v1/` |
| `pnpm run preview` | 重新构建并在本地预览 |
| `pnpm run types` | 生成 `.cloudflare/types/index.d.ts` |
| `pnpm run typecheck` 和 `pnpm run lint` | 生成类型后检查 TypeScript，并运行 ESLint |
| `pnpm test` | 构建并用 Miniflare 测试 HTTP 和定时任务，拦截所有业务请求 |
| `pnpm run deploy --dry-run` | 构建并检查部署配置，不上传 |

访问开发或预览地址应返回 `403 Forbidden`。未设置 Secret 时，启动会提示缺少变量，仍可检查 HTTP 响应。测试定时任务请使用 `pnpm test`。手动触发定时事件或运行 `pnpm run local` 会请求真实社区接口。

## 部署

1. 执行 `pnpm exec cf auth login` 登录 Cloudflare。
2. 首次部署时，在仓库外准备 `../worker-secrets.json`，只包含 `ACCOUNT_NAME`、`PASSWORD` 和 `ENCRYPTION_KEY` 三个字符串字段。含义见[通用配置说明](./configuration.md)。执行 `pnpm run deploy --secrets-file ../worker-secrets.json`，随版本一起上传这三个 Secret。
3. 如果现有 Worker 已配置这三个 Secret，后续直接执行 `pnpm run deploy`。若曾用明文环境变量保存，请先在 [Cloudflare 控制台](https://dash.cloudflare.com/) 核对并改为同名 Secret。

定时任务每天在 UTC 21:05（北京时间次日 05:05）执行。要调整时间，请修改 [cloudflare.config.ts](../cloudflare.config.ts) 中的 `schedule`，重新部署后生效。

## 如果你是 cloudflare worker 免费用户
一个简单的方法是：不等返回了，拿到 jwtToken 就发一堆子请求，这样每个子请求的 CPU 时间可能可以保证在 10 ms 以内

但经过一番研究，发现并不可行，cloudflare 不允许 worker 调用自己提供的 rpc 方法

日志里有一堆状态为 Canceled 的调用，其中一个日志的示例如下：

```json
{
  "outcome": "canceled",
  "scriptVersion": {
    "id": "13c73505-542f-431a-ac12-5ba536659677"
  },
  "scriptName": "gf2-daily-helper",
  "diagnosticsChannelEvents": [],
  "exceptions": [],
  "logs": [],
  "eventTimestamp": 1718980612053,
  "event": {
    "rpcMethod": "serviceTopicHandle"
  },
  "id": 0
}
```

内部运行机制不清楚，但是就算这样可以，也很依赖 cloudflare 内部的机制，cloudflare 不保证内部行为不变，但是付费版的行为基本上只依赖 Node.js 运行时，是很稳定的

如果把这些提供 rpc 方法的逻辑拆出来单独作为一个 worker 或许可以，但是需要部署两遍，就会很麻烦，如果用 cloudflare 变得如此麻烦，那不如去用 AWS 或者华为云了，它们也是免费的
