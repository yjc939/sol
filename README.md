# Solana Wallet Watch

只读监控 Solana 钱包的 SOL 余额、代币持仓和最新交易，变动时提醒。零依赖，Node.js 18+ 直接跑。

**安全说明：本工具只读取公开链上数据，永远不需要、也不会索要私钥或助记词。**

## 用法

```bash
# 查一次
node index.js <钱包地址>

# 持续监控（默认每 60 秒）
node index.js <钱包地址> --watch

# 监控多个钱包 + 自定义间隔和通知
INTERVAL=30 WEBHOOK_URL=https://你的通知地址 node index.js <地址1> <地址2> --watch
```

## 环境变量

| 变量 | 说明 | 默认 |
|---|---|---|
| `SOLANA_RPC` | RPC 节点地址 | Solana 公共节点 |
| `INTERVAL` | 监控间隔（秒） | 60 |
| `WEBHOOK_URL` | 变动时 POST `{"text": "..."}` 到该地址 | 无 |

## License

MIT
