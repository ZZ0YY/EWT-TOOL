import type { Stage } from "./log"
import type { Question } from "./paperApi"
import type { Paper } from "../types"

const gateway = "https://gateway.ewt360.com/api/answerprod/web/answer/"

function request(path: string, token: string, payload?: object): Promise<any> {
  return new Promise((resolve, reject) => {
    const uncertain = () => reject(new Error("请求结果不明，请先到 EWT 核对交卷状态，勿重复提交"))
    GM_xmlhttpRequest({
      method: payload ? "POST" : "GET",
      url: gateway + path,
      redirect: "error",
      nocache: true,
      timeout: 30000,
      headers: {
        token, "Content-Type": "application/json; charset=UTF-8",
        "Ewt-Requestsource": "web", "Ewt-Contentstyle": "CamelCase",
        Origin: "https://web.ewt360.com", Referer: "https://web.ewt360.com/",
      },
      data: payload ? JSON.stringify(payload) : undefined,
      responseType: "json",
      onerror: uncertain, ontimeout: uncertain, onabort: uncertain,
      onload(r) {
        if (r.response?.success === false) {
          reject(new Error(r.response.msg || "EWT 拒绝了请求"))
        } else if (r.status < 200 || r.status >= 300 || r.response?.success !== true) {
          uncertain()
        } else if (r.response.data === false) {
          reject(new Error("EWT 返回操作失败，已停止"))
        } else resolve(r.response.data)
      },
    })
  })
}

function reportNumber(report: any) {
  const value = report?.reportId ?? report?.report?.reportId ?? report?.report?.id ?? report?.report ?? report?.id
  if (typeof value === "number" && !Number.isSafeInteger(value)) return ""
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : ""
}

type Entry = { id?: string | number; questionId?: string | number; myAnswer?: unknown;
  questionNo?: number | string; cateId?: number | string }

// Only inspect question collections, never the answer key or the outgoing payload.
function entries(report: any) {
  const result = new Map<string, Entry>()
  function collect(value: any, inQuestions = false) {
    if (Array.isArray(value)) {
      for (const item of value) collect(item, inQuestions)
      return
    }
    if (!value || typeof value !== "object") return
    const id = value.questionId ?? value.id
    if (inQuestions && id != null) {
      const key = String(id)
      if (result.has(key)) throw new Error("答卷题目编号重复，已停止交卷")
      result.set(key, value)
    }
    for (const [key, child] of Object.entries(value)) {
      if (key === "questions" || key === "questionList" || key === "childQuestions") collect(child, true)
      else if (typeof child === "object" && !["options","myAnswer","rightAnswer"].includes(key)) collect(child)
    }
  }
  collect(report)
  return result
}

function matches(saved: unknown, expected: (string | number)[]) {
  if (!Array.isArray(saved) || saved.length !== expected.length) return false
  if (!saved.every(v => typeof v === "string" || Number.isSafeInteger(v))) return false
  const values = saved.map(String).sort()
  return expected.map(String).sort().every((v,i) => v.trim() !== "" && v === values[i])
}

export async function submitPaper(paper: Paper, questions: Question[], token: string,
  progress: (message: string) => void, step?: (stage: Stage) => void) {
  if (!token) throw new Error("请先登录 EWT")
  const paperId = String(paper.paperId)
  const homeworkId = Number(paper.homeworkId)
  if (!Number.isSafeInteger(homeworkId) || homeworkId <= 0 || !paperId)
    throw new Error("作业或试卷编号无效")

  const started = Date.now()
  const params = new URLSearchParams({
    paperId, platform: "1", extId: String(homeworkId), bizCode: "205",
    reportId: "0", isRepeat: "0", homeworkId: String(homeworkId),
  })
  step?.("打开答卷")
  progress("正在打开答卷…")
  const report = await request("report?" + params, token)
  const reportId = reportNumber(report)
  if (!reportId || reportId === "0" || reportId === "[object Object]")
    throw new Error("未获取到有效答卷编号，已停止交卷")

  const common = { paperId, homeworkId, reportId, platform: "1", bizCode: "205" }
  // 不写入主观题，保留已保存的内容，未作答的题目留空。
  const live = entries(report)
  const ids = new Set<string>()
  const answers = questions.flatMap((q, index) => {
    if (!q.obj) return []
    const id = String(q.id)
    const item = live.get(id)
    if (ids.has(id) || (live.size && !item))
      throw new Error(`第 ${q.no ?? index + 1} 题编号与答卷不匹配，已停止交卷`)
    ids.add(id)
    if (!q.ans?.length || q.ans.some(v => !String(v).trim()))
      throw new Error("客观题答案为空，已停止交卷")
    return [{
      questionId: item?.questionId ?? item?.id ?? id,
      questionNo: item?.questionNo ?? q.no ?? index + 1,
      cateId: item?.cateId ?? q.cate, answers: q.ans, totalSeconds: 0,
    }]
  })
  if (answers.length) {
    step?.("保存选项")
    progress("正在保存客观题答案…")
    await request("submitanswer", token, { ...common, answers, assignPoints: true })
    step?.("核对选项")
    progress("正在核对 EWT 已保存的选项…")
    params.set("reportId", reportId)
    const saved = await request("report?" + params, token)
    if (reportNumber(saved) !== reportId)
      throw new Error("回读的答卷编号不一致，未交卷")
    const rows = entries(saved)
    if (!rows.size || !Array.from(rows.values()).some(row => "myAnswer" in row))
      throw new Error("平台未返回可核对的作答记录，未交卷。请打开答题页检查选项")
    const missing = answers.filter(a => !matches(rows.get(String(a.questionId))?.myAnswer, a.answers))
    if (missing.length) {
      const first = missing.slice(0,5).map(a => a.questionNo).join("、")
      throw new Error(`有 ${missing.length} 道客观题未保存或与预期不符（题号 ${first}），未交卷`)
    }
  }
  step?.("提交试卷")
  progress("正在交卷…")
  await request("submitpaper", token, {
    ...common, totalSeconds: Math.floor((Date.now() - started) / 1000),
  })
}
