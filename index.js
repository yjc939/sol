#!/usr/bin/env node
/* Solana Wallet Watch — 只读监控 Solana 钱包余额与交易变动
   用法:
     node index.js <钱包地址>              查一次余额和最新交易
     node index.js <钱包地址> --watch      持续监控，变动时提醒
     node index.js <地址1> <地址2> --watch 监控多个钱包
   环境变量:
     SOLANA_RPC   RPC 节点地址（默认 Solana 公共节点）
     INTERVAL     监控间隔秒数（默认 60）
     WEBHOOK_URL  变动时 POST 通知到这个地址（可选，Telegram/Discord 等自建转发）
   安全: 只读公开链上数据，永远不需要私钥/助记词。 */
const RPC = process.env.SOLANA_RPC || "https://api.mainnet-beta.solana.com";
const INTERVAL = Math.max(10, parseInt(process.env.INTERVAL || "60", 10));
const WEBHOOK = process.env.WEBHOOK_URL || "";

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const json = await res.json();
  if (json.error) throw new Error(method + ": " + JSON.stringify(json.error));
  return json.result;
}

async function snapshot(address) {
  const [balance, sigs, tokens] = await Promise.all([
    rpc("getBalance", [address]),
    rpc("getSignaturesForAddress", [address, { limit: 5 }]),
    rpc("getTokenAccountsByOwner", [address, { programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA" }, { encoding: "jsonParsed" }]),
  ]);
  const holdings = (tokens.value || [])
    .map(t => t.account.data.parsed.info)
    .filter(i => Number(i.tokenAmount.uiAmount) > 0)
    .map(i => ({ mint: i.mint, amount: i.tokenAmount.uiAmountString }));
  return {
    address,
    sol: balance.value / 1e9,
    latestSignature: sigs[0] ? sigs[0].signature : null,
    latestTime: sigs[0] && sigs[0].blockTime ? new Date(sigs[0].blockTime * 1000).toISOString() : null,
    holdings,
  };
}

function print(s) {
  console.log(`钱包 ${s.address}`);
  console.log(`  SOL 余额: ${s.sol}`);
  console.log(`  最新交易: ${s.latestSignature || "无"} ${s.latestTime || ""}`);
  if (s.holdings.length) s.holdings.forEach(h => console.log(`  代币 ${h.mint}: ${h.amount}`));
  else console.log("  代币: 无");
}

async function notify(text) {
  console.log("[提醒] " + text);
  if (WEBHOOK) {
    try {
      await fetch(WEBHOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
    } catch (e) { console.error("webhook 失败:", e.message); }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const watch = args.includes("--watch");
  const addresses = args.filter(a => !a.startsWith("--"));
  if (!addresses.length) {
    console.log("用法: node index.js <钱包地址> [--watch]");
    process.exit(1);
  }
  const state = {};
  for (const addr of addresses) {
    const s = await snapshot(addr);
    print(s);
    state[addr] = s;
  }
  if (!watch) return;
  console.log(`开始监控，每 ${INTERVAL} 秒查一次，Ctrl+C 停止`);
  setInterval(async () => {
    for (const addr of addresses) {
      try {
        const s = await snapshot(addr);
        const prev = state[addr];
        if (s.latestSignature !== prev.latestSignature) {
          await notify(`${addr} 有新交易 ${s.latestSignature}，SOL ${prev.sol} -> ${s.sol}`);
        } else if (s.sol !== prev.sol) {
          await notify(`${addr} SOL 余额变动 ${prev.sol} -> ${s.sol}`);
        }
        state[addr] = s;
      } catch (e) { console.error(addr, "查询失败:", e.message); }
    }
  }, INTERVAL * 1000);
}

main().catch(e => { console.error("出错:", e.message); process.exit(1); });
