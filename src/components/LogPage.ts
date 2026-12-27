import { clearLog, reportLines, watchLog } from "../services/log"
import { icon } from "./icons"

export function mountLogs(panel: HTMLElement) {
  const open = document.createElement("button")
  open.id = "logs"
  open.innerHTML = `${icon("log")}错误日志 <span></span>${icon("next")}`
  panel.append(open)
  const page = document.createElement("div")
  page.id = "log-page"
  page.hidden = true
  page.innerHTML = `<header>
    <button aria-label="返回试卷">${icon("back")}</button><strong>错误日志</strong>
    <button id="erase">清空</button>
    </header>
    <div class="scroll">
      <p>本地保留最近 50 条错误，时间为 UTC。复制前请核对下方报告。不会自动发送。</p>
      <textarea readonly aria-label="错误报告" placeholder="暂无错误记录"></textarea>
      <button class="primary" id="copy">复制错误报告</button>
      <small role="status"></small>
      <h3>反馈给 ZZ0YY</h3>
      <p>粘贴报告并补充出现问题前的操作。请勿附带密码、Token 或 API Key。</p>
      <a href="https://github.com/ZZ0YY/EWT-TOOL/issues/new" target="_blank" rel="noopener noreferrer">GitHub Issues（公开）</a>
      <a href="mailto:zz0yy0601@gmail.com?subject=EWT%20%E9%94%99%E8%AF%AF%E5%8F%8D%E9%A6%88">邮件反馈</a>
    </div>`
  panel.append(page)
  const area = page.querySelector("textarea")!
  const copy = page.querySelector<HTMLButtonElement>("#copy")!
  const erase = page.querySelector<HTMLButtonElement>("#erase")!
  const hint = page.querySelector("small")!
  const back = page.querySelector("button")!
  function toggle(active: boolean) {
    panel.classList.toggle("logging",active)
    page.hidden = !active
    if (active) {
      hint.textContent = ""
      area.scrollTop = 0
      back.focus()
    } else open.focus()
  }
  open.onclick = () => toggle(true)
  back.onclick = () => toggle(false)
  page.onkeydown = e => {
    if (e.key === "Escape") { e.stopPropagation(); toggle(false) }
  }
  erase.onclick = () => {
    if (window.confirm("清空本地所有错误记录？")) clearLog()
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(area.value)
      hint.textContent = "已复制，请选择反馈方式"
    } catch {
      area.focus()
      area.select()
      hint.textContent = "已选中报告，请长按或按 Ctrl+C 复制"
    }
  }
  watchLog(() => {
    const lines = reportLines()
    open.querySelector("span")!.textContent = lines.length ? String(lines.length) : ""
    area.value = lines.join("\n\n")
    copy.disabled = erase.disabled = !lines.length
    hint.textContent = ""
  })
}
