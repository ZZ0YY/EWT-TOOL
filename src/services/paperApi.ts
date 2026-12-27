type Value = string | number
export interface Question {
  id: Value
  no?: Value | null
  cate?: Value | null
  score?: number
  obj: boolean
  ans?: Value[] | null
}

function validValue(value: unknown) {
  return typeof value === "string" || Number.isSafeInteger(value)
}

export function parsePaper(data: any, id: string): Question[] {
  const questions = data?.questions
  if (data?.paper_id !== id || data.v !== 1 || !Array.isArray(questions) ||
      !questions.length || questions.length > 500 || data.question_count !== questions.length) {
    throw new Error("试卷编号、版本或题数不匹配")
  }
  const seen = new Set<Value>()
  for (const q of questions) {
    if (!q || !validValue(q.id) || q.id === "" || seen.has(q.id) ||
        typeof q.obj !== "boolean" ||
        (q.obj ? !Array.isArray(q.ans) || !q.ans.length || !q.ans.every(validValue)
               : q.ans != null && (!Array.isArray(q.ans) || q.ans.length))) {
      throw new Error("题目或答案格式异常")
    }
    seen.add(q.id)
  }
  return questions
}

const messages: Record<string,string> = {
  unauthorized: "请检查 API Key",
  forbidden: "Key 没有读取权限",
  ewt_token_invalid: "登录已失效，请重新登录",
  invalid_ewt_token: "登录凭据格式错误",
  token_solve_disabled: "服务未开启自带 Token 模式",
  solve_failed: "生成失败，请稍后再试",
  solve_timeout: "生成超时，请稍后查询缓存",
  solve_unavailable: "生成服务暂不可用",
  busy: "服务繁忙",
  solve_rate_limited: "生成额度已用尽",
}

let retryAt = 0
export async function readPaper(base: string, id: string, key = "",
  solve?: { homeworkId: number, token: string }) {
  if (!base) throw new Error("尚未配置 Paper API 域名")
  if (!id || [...id].length > 128 || /[\s/\\\p{Cc}]/u.test(id) || /^\.{1,2}$/.test(id))
    throw new Error("试卷 ID 无效")
  if (Date.now() < retryAt) throw new Error(`请在 ${Math.ceil((retryAt-Date.now())/1000)} 秒后再试`)
  const headers: Record<string,string> = { Accept: "application/json" }
  if (key) headers.Authorization = 'Bearer ' + key
  let url = base + '/api/external/v1/cache/' + encodeURIComponent(id)
  if (solve) {
    if (!Number.isSafeInteger(solve.homeworkId) || solve.homeworkId <= 0)
      throw new Error("作业 ID 无效")
    if (!key.trim() || !solve.token.trim()) throw new Error("需要 API Key 和有效登录")
    headers["X-EWT-Token"] = solve.token
    url += '?homework_id=' + solve.homeworkId
  }
  if (Object.values(headers).some(v => /[\r\n]/.test(v))) throw new Error("凭据格式错误")
  return new Promise<Question[] | null>((resolve,reject) => {
    const fail = (msg: string) => reject(new Error(msg))
    GM_xmlhttpRequest({
      method: "GET", url, headers, anonymous: true, redirect: "error",
      timeout: solve ? 90000 : 10000, responseType: "json",
      onabort: () => fail("请求已取消"),
      ontimeout: () => fail("请求超时，请稍后查询缓存"),
      onerror: () => fail("网络异常，请检查脚本跨域权限"),
      onload(r) {
        const code = r.response?.error
        if (r.status === 200) {
          try { resolve(parsePaper(r.response,id)) } catch (e) { reject(e) }
          return
        }
        if (r.status === 404 && code === "not_found") return resolve(null)
        let msg = Object.hasOwnProperty.call(messages,code) ? messages[code] :
          r.status === 429 ? "请求过于频繁" : "请求失败"
        const wait = Number(/^retry-after:\s*(\d+)/im.exec(r.responseHeaders)?.[1])
        if (r.status === 429 || r.status === 503) {
          const seconds = wait || 10
          retryAt = Date.now() + seconds * 1000
          msg += `，请在 ${seconds} 秒后重试`
        }
        fail(`${msg}（HTTP ${r.status}）`)
      },
    })
  })
}
