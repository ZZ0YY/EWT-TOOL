import { limitConcurrency } from "./services/concurrency"
import { getToken } from "./utils/token"
import { getUserInfo, getHomeworkList, scanSingleHomework, scanIndependentPapers } from "./services/paperScanner"
import { createPanel } from "./components/SidePanel"


declare const __PAPER_API__: string

async function scan(progress: (text: string) => void) {
  if (!getToken()) throw new Error("请先登录 EWT")
  const { schoolId } = await getUserInfo()
  const id = Number(location.href.match(/homeworkId[=:](\d+)/)?.[1])
  if (id) return scanSingleHomework(schoolId, id)
  const homeworks = await getHomeworkList(schoolId)
  const schedule = limitConcurrency(5)
  let done = 0
  progress(`正在扫描作业 0 / ${homeworks.length}`)
  const groups = await Promise.all(homeworks.map(hw => schedule(async () => {
    const papers = await scanIndependentPapers(schoolId, hw)
    progress(`正在扫描作业 ${++done} / ${homeworks.length}`)
    return papers
  })))
  return groups.flat()
}

if (window.top === window.self && getToken()) createPanel(__PAPER_API__, scan)
