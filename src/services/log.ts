const stages = ["扫描作业","作业列表","任务分布","每日任务","本地缓存","查询缓存","生成答案","准备交卷","打开答卷","保存选项","核对选项","提交试卷"] as const
export type Stage = typeof stages[number]
const reasons = [
  "登录已失效","请检查 API Key","Key 没有读取权限","限流","额度已用尽","服务繁忙","超时","网络异常","请求已取消",
  "答卷编号不一致","未获取到有效答卷编号","未返回可核对的作答记录","未保存或与预期不符","编号与答卷不匹配",
  "题目编号重复","客观题答案为空","题目或答案格式异常","版本或题数不匹配","请求结果不明","未登录",
  "缺少 API Key","服务暂时无法生成答案","未配置答案服务","操作失败","请求失败","登录凭据格式错误","未开启自带 Token 模式"
]
const key = "ewt_error_log_v1"
const limit = 50
type Entry = { time: string; stage: Stage; reason: string; http: string; version: string }
let entries: Entry[] = []
let notify = () => {}

// Never keep raw exceptions, response bodies, URLs, credentials or answer data.
export function record(stage: Stage, error: unknown) {
  const msg = error instanceof Error ? error.message : typeof error === "string" ? error : ""
  const http = /HTTP [1-5]\d\d\b/.exec(msg)?.[0] || ""
  const reason = reasons.find(label => msg.includes(label)) || "操作失败"
  entries.unshift({ time: new Date().toISOString(), stage, reason, http, version: __VERSION__ })
  entries.length = Math.min(entries.length,limit)
  save()
}

function save() {
  try { GM_setValue(key, JSON.stringify(entries)) } catch { /* keep this page's log */ }
  notify()
}

export function clearLog() {
  entries = []
  save()
}

export function watchLog(fn: () => void) {
  notify = fn
  try {
    const data = JSON.parse(GM_getValue<string>(key,"[]"))
    if (Array.isArray(data)) entries = data.filter(e =>
      e && stages.includes(e.stage) && reasons.includes(e.reason) &&
      typeof e.time === "string" && new Date(e.time).toISOString() === e.time &&
      typeof e.http === "string" && /^(HTTP [1-5]\d\d)?$/.test(e.http) &&
      typeof e.version === "string" && /^\d+\.\d+\.\d+$/.test(e.version)
    ).slice(0,limit)
  } catch { /* ignore invalid storage */ }
  notify()
}

export function reportLines() {
  return entries.map(e => `${e.time} · v${e.version}\n${e.stage} · ${e.reason}${e.http ? " · "+e.http : ""}`)
}
