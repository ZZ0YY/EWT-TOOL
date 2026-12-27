import { mountLogs } from "./LogPage"
import { record, type Stage } from "../services/log"
import { movable } from "./drag"
import { icon, illustration, subjectIcon } from "./icons"
import { submitPaper } from "../services/paperFiller"
import type { Question } from "../services/paperApi"
import style from "./panel.css?inline"
import { readPaper } from "../services/paperApi"
import { getToken } from "../utils/token"
import type { Paper } from "../types"

export function createPanel(base: string, scan: (progress: (text: string) => void) => Promise<Paper[]>) {
  const host = document.createElement("div")
  const root = host.attachShadow({ mode: "closed" })
  root.innerHTML = `<style>${style}</style>
    <button id="launch" aria-label="打开试卷助手">${icon("paper")}试卷</button>
    <section aria-label="试卷助手" hidden>
      <header>
        <button id="back" title="返回列表" aria-label="返回列表" hidden>${icon("back")}</button>
        <strong>我的试卷</strong>
        <button id="refresh" title="刷新试卷" aria-label="刷新试卷">${icon("refresh")}</button>
        <button id="settings" title="设置" aria-label="设置" aria-controls="config" aria-expanded="false">${icon("settings")}</button>
        <button id="close" title="收起" aria-label="收起">${icon("close")}</button>
      </header>
      <div class="scroll">
      <div id="config" hidden>
        <label>API Key · 仅本页有效<input type="password" autocomplete="off" placeholder="留空可匿名查询"></label>
        <p id="domain"></p><button id="clear">清空 Key</button>
      </div>
      <div id="status" role="status"></div>
      <main>
        <div id="welcome">
          ${illustration}
          <h2>查看作业中的试卷</h2>
          <p>扫描独立试卷，按作业分组查看。</p>
          <button class="primary">${icon("refresh")}扫描试卷</button>
        </div>
      </main>
      </div>
    </section>`
  document.body.append(host)
  const el = (selector: string) => root.querySelector<HTMLElement>(selector)!
  const panel = el("section"), list = el("main"), launch = el("#launch")
  mountLogs(panel)
  movable(launch, launch, "eph_launch_position")
  movable(panel, el("header"), "eph_panel_position")
  const back = el("#back"), config = el("#config")
  const key = root.querySelector("input")!
  const status = (msg: string) => { el("#status").textContent = msg }
  el("#domain").textContent = base || "尚未配置服务域名，仅支持扫描"
  function settings(open: boolean) {
    config.hidden = !open
    el("#settings").setAttribute("aria-expanded", String(open))
    if (open) { el(".scroll").scrollTop = 0; key.focus() }
  }
  el("#welcome button").onclick = () => el("#refresh").click()
  launch.onclick = () => { launch.hidden = true; panel.hidden = false; el("#close").focus() }
  function close() {
    settings(false)
    panel.hidden = true
    launch.hidden = false
    launch.focus()
  }
  el("#close").onclick = close
  panel.onkeydown = e => {
    e.stopPropagation()
    if (e.key === "Escape") close()
  }
  el("#settings").onclick = () => settings(Boolean(config.hidden))
  el("#clear").onclick = () => { key.value = ""; key.focus() }

  let papers: Paper[] = []
  let busy = false
  let stage: Stage = "扫描作业"
  async function run(operation: Stage, msg: string, action: () => Promise<void>) {
    if (busy) return
    stage = operation
    busy = true
    status(msg)
    panel.setAttribute("aria-busy","true")
    try { await action() }
    catch (e) {
      record(stage,e)
      status((e instanceof Error ? e.message : "请求失败") + " · 详见错误日志")
    }
    finally { busy = false; panel.removeAttribute("aria-busy") }
  }

  function add(parent: HTMLElement, tag: string, text: string) {
    const node = document.createElement(tag)
    node.textContent = text
    parent.append(node)
    return node
  }

  function showList() {
    if (busy) return
    back.hidden = true
    el("strong").textContent = "我的试卷"
    list.replaceChildren()
    status(papers.length ? `共 ${papers.length} 张试卷` : "未找到独立试卷")
    let last: number | undefined
    let group = list
    for (const p of papers) {
      if (group === list || p.homeworkId !== last) {
        add(list,"h3",p.homeworkTitle || "当前作业")
        group = add(list,"div","")
        group.className = "group"
      }
      last = p.homeworkId
      const card = add(group,"button","")
      card.innerHTML = subjectIcon(p.subjectName || p.title)
      const label = add(card,"span",p.title)
      card.insertAdjacentHTML("beforeend",icon("next"))
      add(label,"small",[p.subjectName,p.date,p.questionCount + " 题"].filter(Boolean).join(" · "))
      card.onclick = () => lookup(p)
    }
    el(".scroll").scrollTop = 0
  }
  back.onclick = showList
  el("#refresh").onclick = async () => {
    let updated = false
    await run("扫描作业","正在获取作业…", async () => { papers = await scan(status); updated = true })
    if (updated) showList()
  }

  const submitted = new Set<string>()
  function addSubmit(p: Paper, questions: Question[]) {
    const id = JSON.stringify([p.homeworkId,p.paperId])
    const count = questions.filter(q => q.obj).length
    const btn = add(list,"button",count ? "自动填写客观题并交卷" : "按当前进度交卷（允许空白）")
    btn.className = count ? "primary" : "secondary"
    btn.insertAdjacentHTML("afterbegin",icon("send"))
    if (submitted.has(id)) {
      btn.innerHTML = icon("check") + "已交卷"; btn.setAttribute("disabled","")
      return
    }
    btn.onclick = () => {
      if (busy || submitted.has(id)) return
      const detail = count ? `将覆盖 ${count} 道客观题答案，其他题保留已保存内容。` : "只提交平台已保存的内容，可能整卷空白。"
      if (!window.confirm(`确认提交《${p.title}》？${detail}未答题会留空，交卷后可能无法补交。`)) return
      run("准备交卷","正在准备交卷…", async () => {
        await submitPaper(p, questions, getToken() || "", status, step => { stage = step })
        submitted.add(id)
        btn.innerHTML = icon("check") + "已交卷"; btn.setAttribute("disabled","")
        status("EWT 已确认交卷，请到平台查看答卷")
      })
    }
  }

  function lookup(p: Paper, solve = false) {
    if (busy) return
    if (solve) {
      if (!key.value.trim()) {
        record("生成答案","缺少 API Key")
        settings(true)
        return status("请先输入具有读取权限的 API Key")
      }
      if (!window.confirm(`将向 ${base} 发送 API Key 和当前账号的 EWT Token，用于生成《${p.title}》的答案。可能产生查看记录、触发账号风控或消耗服务额度。确认继续？`)) return
    }
    run(solve ? "生成答案" : "查询缓存", solve ? "正在生成，最多等待 90 秒…" : "正在查询缓存…", async () => {
      back.hidden = false
      settings(false)
      el("strong").textContent = "试卷详情"
      el(".scroll").scrollTop = 0
      list.replaceChildren()
      add(list,"h3",p.title)
      if (!base) {
        record(stage,"未配置答案服务")
        status("未配置答案服务，可直接提交当前答卷")
        addSubmit(p, [])
        return
      }
      const questions = await readPaper(base,String(p.paperId),key.value.trim(),
        solve ? {homeworkId: Number(p.homeworkId), token: getToken() || ""} : undefined)
      if (!questions) {
        if (solve) record(stage,"服务暂时无法生成答案")
        status(solve ? "服务暂时无法生成答案" : "暂无缓存")
        addSubmit(p, [])
        if (!solve) {
          add(list,"p","生成答案需要 API Key，并会向服务端发送当前账号的登录凭据。")
          add(list,"button","使用当前账号生成答案").onclick = () => lookup(p,true)
        }
        return
      }
      status(`共 ${questions.length} 题 · 参考答案请自行核对`)
      addSubmit(p, questions)
      const rows = add(list,"div","")
      rows.className = "group"
      for (const [i,q] of questions.entries()) {
        const row = add(rows,"article","")
        add(row,"small",String(q.no ?? i+1))
        add(row,"span",q.obj ? q.ans!.join("、") : "主观题 · 需自行作答")
      }
    })
  }
}
