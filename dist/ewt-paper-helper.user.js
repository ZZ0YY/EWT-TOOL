// ==UserScript==
// @name         升学e网通刷课助手（支持一键提交试卷并全对）
// @namespace    ewt360-paper-helper
// @version      2.2.1
// @author       ZZ0YY
// @description  支持一键获取E网通试卷答案并自动填写提交，刷课功能避免滥用，需使用TG机器人免费提供 全部免费
// @license      ISC
// @match        https://web.ewt360.com/*
// @match        https://teacher.ewt360.com/*
// @connect      web.ewt360.com
// @connect      gateway.ewt360.com
// @connect      ewt-api.540601.xyz
// @grant        GM_getValue
// @grant        GM_listValues
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @run-at       document-end
// ==/UserScript==

(function() {
	"use strict";
	function limitConcurrency(max) {
		let active = 0;
		const queue = [];
		return async function schedule(work) {
			if (active < max) active++;
			else await new Promise((resolve) => queue.push(resolve));
			try {
				return await work();
			} finally {
				const next = queue.shift();
				if (next) next();
				else active--;
			}
		};
	}
	function getToken() {
		const m = document.cookie.match(/(?:^|;\s*)token=([^;]+)/);
		return m ? decodeURIComponent(m[1]) : null;
	}
	var COMMON_HEADERS = {
		Origin: "https://web.ewt360.com",
		Referer: "https://web.ewt360.com/mystudy/",
		"Ewt-Requestsource": "web",
		"Ewt-Contentstyle": "CamelCase",
		accept: "application/json, text/plain, */*",
		"content-type": "application/json; charset=UTF-8"
	};
	var COURSE_HEADERS = {
		Origin: "https://teacher.ewt360.com",
		Referer: "https://teacher.ewt360.com/",
		"Ewt-Requestsource": "web",
		"Ewt-Contentstyle": "CamelCase",
		accept: "application/json, text/plain, */*",
		"content-type": "application/json; charset=UTF-8"
	};
	function buildHeaders(headerSet) {
		const base = headerSet === "course" ? { ...COURSE_HEADERS } : { ...COMMON_HEADERS };
		const token = getToken();
		if (token) base["token"] = token;
		return base;
	}
	function request$1(url, opts = {}) {
		const { method = "GET", data, headerSet = "common" } = opts;
		const headers = {
			...buildHeaders(headerSet),
			...opts.headers
		};
		return new Promise((resolve, reject) => {
			GM_xmlhttpRequest({
				timeout: 15e3,
				ontimeout: () => reject(new Error("扫描请求超时")),
				onabort: () => reject(new Error("扫描请求已取消")),
				method,
				url,
				headers,
				data: data ? JSON.stringify(data) : void 0,
				responseType: "json",
				onload(res) {
					if (res.status >= 200 && res.status < 300) {
						const body = res.response;
						if (body && body.success === false) reject(new Error(body.msg || "EWT API error"));
						else {
							let result = body?.data ?? body;
							if (result && typeof result === "object" && !Array.isArray(result) && "data" in result) result = result.data;
							resolve(result);
						}
					} else reject(new Error(`HTTP ${res.status}: ${res.responseText?.slice(0, 200)}`));
				},
				onerror(err) {
					reject(new Error(String(err)));
				}
			});
		});
	}
	function get(url, opts) {
		return request$1(url, {
			...opts,
			method: "GET"
		});
	}
	function coursePost$1(url, data) {
		return request$1(url, {
			method: "POST",
			data,
			headerSet: "course"
		});
	}
	var scheduleRequest = limitConcurrency(5);
	function coursePost(url, data) {
		return scheduleRequest(() => coursePost$1(url, data));
	}
	var BASE = "https://gateway.ewt360.com";
	var CACHE_TTL = 300 * 1e3;
	function cacheGet(key) {
		try {
			const raw = GM_getValue(`eph_cache_${key}`, "");
			if (!raw) return null;
			const entry = JSON.parse(raw);
			if (Date.now() - entry.ts > CACHE_TTL) return null;
			return entry.data;
		} catch {
			return null;
		}
	}
	function cacheSet(key, data) {
		try {
			const entry = {
				data,
				ts: Date.now()
			};
			GM_setValue(`eph_cache_${key}`, JSON.stringify(entry));
		} catch {}
	}
	async function getUserInfo() {
		const [uinfo, sinfo] = await Promise.all([get("https://web.ewt360.com/api/usercenter/user/baseinfo"), get(`${BASE}/api/eteacherproduct/school/getSchoolUserInfo`, { headerSet: "course" })]);
		return {
			userId: uinfo.userId,
			schoolId: String(sinfo.schoolId),
			realName: uinfo.realName
		};
	}
	async function getHomeworkList(schoolId) {
		const seen = new Set();
		const all = [];
		const lists = await Promise.allSettled([
			1,
			2,
			3
		].map((status) => coursePost(`${BASE}/api/homeworkprod/homework/student/getStudentHomeworkInfo`, {
			schoolId: Number(schoolId),
			subject: null,
			type: null,
			status,
			pageIndex: 1,
			pageSize: 100,
			notClassSetting: 0
		})));
		if (lists.every((result) => result.status === "rejected")) throw new Error("作业列表获取失败，请重试");
		for (const result of lists) {
			if (result.status !== "fulfilled" || !Array.isArray(result.value)) continue;
			for (const hw of result.value) if (!seen.has(hw.homeworkId)) {
				seen.add(hw.homeworkId);
				all.push(hw);
			}
		}
		all.sort((a, b) => (b.endTime ?? b.startTime ?? 0) - (a.endTime ?? a.startTime ?? 0));
		return all;
	}
	async function scanSingleHomework(schoolId, homeworkId) {
		return scanIndependentPapers(schoolId, {
			homeworkId,
			title: `作业 #${homeworkId}`,
			startTime: 0,
			endTime: 0
		});
	}
	async function scanIndependentPapers(schoolId, homework) {
		const hid = homework.homeworkId;
		const cacheKey = `papers_${hid}`;
		const cached = cacheGet(cacheKey);
		if (cached) return cached;
		const papers = [];
		let days;
		try {
			days = (await coursePost(`${BASE}/api/homeworkprod/homework/student/studentHomeworkDistribution`, {
				homeworkIds: [hid],
				sceneId: 0,
				taskDistributionTypeEnum: 1,
				schoolId: Number(schoolId)
			}))?.days ?? [];
		} catch {
			return [];
		}
		let complete = true;
		const dayPromises = days.map(async (day) => {
			const dayId = day.dayId[0];
			const dayTs = day.day;
			const dateStr = formatDate(dayTs);
			try {
				const tasks = await coursePost(`${BASE}/api/homeworkprod/homework/student/pageHomeworkTasks`, {
					homeworkIds: [hid],
					sceneId: 0,
					dayId: [dayId],
					day: dayTs,
					pageIndex: 1,
					pageSize: 1e3,
					schoolId: Number(schoolId)
				});
				const dayPapers = [];
				for (const t of tasks) {
					if (!(t.contentTypeName ?? "").includes("试卷")) continue;
					const paperId = extractPaperId(t);
					if (!paperId) continue;
					dayPapers.push({
						homeworkId: hid,
						homeworkTitle: homework.title,
						paperId,
						title: t.title || "未知试卷",
						questionCount: t.questionCount ?? "?",
						ratio: t.ratio,
						date: dateStr,
						subjectName: t.subjectName
					});
				}
				return dayPapers;
			} catch {
				complete = false;
				return [];
			}
		});
		const results = await Promise.all(dayPromises);
		for (const r of results) papers.push(...r);
		if (complete) cacheSet(cacheKey, papers);
		return papers;
	}
	function extractPaperId(task) {
		const m = (task.contentUrl ?? "").match(/paperId=([^&#]+)/);
		if (m) try {
			return decodeURIComponent(m[1]);
		} catch {
			return null;
		}
		if (task.contentId) return task.contentId;
		return null;
	}
	function formatDate(ts) {
		const d = new Date(ts);
		return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
	}
	function movable(node, handle, key) {
		let position = GM_getValue(key, null);
		let start = null;
		let moved = false;
		const clamp = (n) => Math.max(0, Math.min(1, n));
		function place(left, top) {
			if (node.hidden || !node.offsetWidth) return;
			const width = Math.max(0, document.documentElement.clientWidth - node.offsetWidth);
			const height = Math.max(0, window.innerHeight - node.offsetHeight);
			if (left !== void 0 && top !== void 0) position = {
				x: width ? clamp(left / width) : position?.x ?? 1,
				y: height ? clamp(top / height) : position?.y ?? 1
			};
			if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;
			node.style.right = node.style.bottom = "auto";
			node.style.left = Math.round(width * clamp(position.x)) + "px";
			node.style.top = Math.round(height * clamp(position.y)) + "px";
		}
		handle.onpointerdown = (e) => {
			if (!e.isPrimary || e.button !== 0 || start) return;
			moved = false;
			if (handle !== node && e.target.closest("button")) return;
			const { left, top } = node.getBoundingClientRect();
			start = {
				id: e.pointerId,
				x: e.clientX,
				y: e.clientY,
				left,
				top
			};
			handle.setPointerCapture(e.pointerId);
		};
		handle.onpointermove = (e) => {
			if (start?.id !== e.pointerId) return;
			const dx = e.clientX - start.x, dy = e.clientY - start.y;
			if (!moved && Math.hypot(dx, dy) < 6) return;
			moved = true;
			node.classList.add("dragging");
			place(start.left + dx, start.top + dy);
		};
		handle.onlostpointercapture = (e) => {
			if (start?.id !== e.pointerId) return;
			start = null;
			node.classList.remove("dragging");
			if (moved) GM_setValue(key, position);
		};
		handle.addEventListener("click", (e) => {
			if (moved && e.detail) {
				e.stopImmediatePropagation();
				e.preventDefault();
			}
			moved = false;
		}, true);
		window.addEventListener("resize", () => place());
		new ResizeObserver(() => place()).observe(node);
		place();
	}
	var paths = {
		paper: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z M14 3v6h6 M8 14l2.5 2.5L16 11",
		settings: "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
		close: "M6 6l12 12M18 6 6 18",
		refresh: "M20 10a8 8 0 1 0-.6 6M20 4v6h-6",
		back: "M15 5l-7 7 7 7",
		next: "M9 5l7 7-7 7",
		math: "M4 7h6M7 4v6M15 7h5M5 15l4 4m0-4-4 4m10-4h5m-5 4h5",
		book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
		globe: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18",
		lab: "M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
		send: "M3 10l18-7-7 18-3-8-8-3M11 13 21 3",
		check: "M4 12l5 5L20 6"
	};
	function icon(name) {
		return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
	}
	function subjectIcon(subject) {
		const name = /数学/.test(subject) ? "math" : /语文|历史/.test(subject) ? "book" : /英语|地理/.test(subject) ? "globe" : /物理|化学|生物/.test(subject) ? "lab" : "paper";
		return `<i class="${name}">${icon(name)}</i>`;
	}
	var illustration = `<svg aria-hidden="true" viewBox="0 0 156 112" width="156" height="112">
  <defs>
    <linearGradient id="sheet" x2=".7" y2="1"><stop stop-color="#84caff"/><stop offset="1" stop-color="#2761f6"/></linearGradient>
    <linearGradient id="seal" x2=".4" y2="1"><stop stop-color="#4eb4ff"/><stop offset="1" stop-color="#124be0"/></linearGradient>
  </defs>
  <rect x="42" y="14" width="62" height="82" rx="11" transform="rotate(-16 73 55)" fill="url(#sheet)"/>
  <g transform="rotate(9 85 53)">
    <rect x="54" y="12" width="62" height="82" rx="11" fill="#fff" stroke="#cedfff" stroke-width="2"/>
    <path d="M68 31h20" stroke="#2761f6" stroke-width="6" stroke-linecap="round"/>
    <path d="M68 46h34M68 58h34M68 70h16" stroke="#c5d9ff" stroke-width="5" stroke-linecap="round"/>
  </g>
  <circle cx="108" cy="80" r="21" fill="url(#seal)" stroke="white" stroke-width="3"/>
  <path d="M99 80l6 6 12-13" stroke="white" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M24 50v12m-6-6h12m104-29v10m-5-5h10" stroke="#78abff" stroke-width="3" stroke-linecap="round"/>
</svg>`;
	var gateway = "https://gateway.ewt360.com/api/answerprod/web/answer/";
	function request(path, token, payload) {
		return new Promise((resolve, reject) => {
			const uncertain = () => reject(new Error("请求结果不明，请先到 EWT 核对交卷状态，勿重复提交"));
			GM_xmlhttpRequest({
				method: payload ? "POST" : "GET",
				url: gateway + path,
				redirect: "error",
				nocache: true,
				timeout: 3e4,
				headers: {
					token,
					"Content-Type": "application/json; charset=UTF-8",
					"Ewt-Requestsource": "web",
					"Ewt-Contentstyle": "CamelCase",
					Origin: "https://web.ewt360.com",
					Referer: "https://web.ewt360.com/"
				},
				data: payload ? JSON.stringify(payload) : void 0,
				responseType: "json",
				onerror: uncertain,
				ontimeout: uncertain,
				onabort: uncertain,
				onload(r) {
					if (r.response?.success === false) reject(new Error(r.response.msg || "EWT 拒绝了请求"));
					else if (r.status < 200 || r.status >= 300 || r.response?.success !== true) uncertain();
					else if (r.response.data === false) reject(new Error("EWT 返回操作失败，已停止"));
					else resolve(r.response.data);
				}
			});
		});
	}
	function reportNumber(report) {
		const value = report?.reportId ?? report?.report?.reportId ?? report?.report?.id ?? report?.report ?? report?.id;
		if (typeof value === "number" && !Number.isSafeInteger(value)) return "";
		return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
	}
	function entries(report) {
		const result = new Map();
		function collect(value, inQuestions = false) {
			if (Array.isArray(value)) {
				for (const item of value) collect(item, inQuestions);
				return;
			}
			if (!value || typeof value !== "object") return;
			const id = value.questionId ?? value.id;
			if (inQuestions && id != null) {
				const key = String(id);
				if (result.has(key)) throw new Error("答卷题目编号重复，已停止交卷");
				result.set(key, value);
			}
			for (const [key, child] of Object.entries(value)) if (key === "questions" || key === "questionList" || key === "childQuestions") collect(child, true);
			else if (typeof child === "object" && ![
				"options",
				"myAnswer",
				"rightAnswer"
			].includes(key)) collect(child);
		}
		collect(report);
		return result;
	}
	function matches(saved, expected) {
		if (!Array.isArray(saved) || saved.length !== expected.length) return false;
		if (!saved.every((v) => typeof v === "string" || Number.isSafeInteger(v))) return false;
		const values = saved.map(String).sort();
		return expected.map(String).sort().every((v, i) => v.trim() !== "" && v === values[i]);
	}
	async function submitPaper(paper, questions, token, progress) {
		if (!token) throw new Error("请先登录 EWT");
		const paperId = String(paper.paperId);
		const homeworkId = Number(paper.homeworkId);
		if (!Number.isSafeInteger(homeworkId) || homeworkId <= 0 || !paperId) throw new Error("作业或试卷编号无效");
		const started = Date.now();
		const params = new URLSearchParams({
			paperId,
			platform: "1",
			extId: String(homeworkId),
			bizCode: "205",
			reportId: "0",
			isRepeat: "0",
			homeworkId: String(homeworkId)
		});
		progress("正在打开答卷…");
		const report = await request("report?" + params, token);
		const reportId = reportNumber(report);
		if (!reportId || reportId === "0" || reportId === "[object Object]") throw new Error("未获取到有效答卷编号，已停止交卷");
		const common = {
			paperId,
			homeworkId,
			reportId,
			platform: "1",
			bizCode: "205"
		};
		const live = entries(report);
		const ids = new Set();
		const answers = questions.flatMap((q, index) => {
			if (!q.obj) return [];
			const id = String(q.id);
			const item = live.get(id);
			if (ids.has(id) || live.size && !item) throw new Error(`第 ${q.no ?? index + 1} 题编号与答卷不匹配，已停止交卷`);
			ids.add(id);
			if (!q.ans?.length || q.ans.some((v) => !String(v).trim())) throw new Error("客观题答案为空，已停止交卷");
			return [{
				questionId: item?.questionId ?? item?.id ?? id,
				questionNo: item?.questionNo ?? q.no ?? index + 1,
				cateId: item?.cateId ?? q.cate,
				answers: q.ans,
				totalSeconds: 0
			}];
		});
		if (answers.length) {
			progress("正在保存客观题答案…");
			await request("submitanswer", token, {
				...common,
				answers,
				assignPoints: true
			});
			progress("正在核对 EWT 已保存的选项…");
			params.set("reportId", reportId);
			const saved = await request("report?" + params, token);
			if (reportNumber(saved) !== reportId) throw new Error("回读的答卷编号不一致，未交卷");
			const rows = entries(saved);
			if (!rows.size || !Array.from(rows.values()).some((row) => "myAnswer" in row)) throw new Error("平台未返回可核对的作答记录，未交卷。请打开答题页检查选项");
			const missing = answers.filter((a) => !matches(rows.get(String(a.questionId))?.myAnswer, a.answers));
			if (missing.length) {
				const first = missing.slice(0, 5).map((a) => a.questionNo).join("、");
				throw new Error(`有 ${missing.length} 道客观题未保存或与预期不符（题号 ${first}），未交卷`);
			}
		}
		progress("正在交卷…");
		await request("submitpaper", token, {
			...common,
			totalSeconds: Math.floor((Date.now() - started) / 1e3)
		});
	}
	var panel_default = ":host{all:initial;--bg:#f5f6fa;--surface:#fff;--ink:#17191f;--muted:#626977;--line:#e5e7ed;--blue:#075edb;--action:#0863e7;--tint:#e4eeff;--warn:#a7450a;--warning:#ffeadb;color:var(--ink);font:16px/1.45 -apple-system,BlinkMacSystemFont,Segoe UI,PingFang SC,Noto Sans CJK SC,sans-serif}*{box-sizing:border-box;overflow-wrap:anywhere}[hidden]{display:none!important}button,input{font:inherit;color:inherit;background:var(--surface);border:0;border-radius:16px;min-height:48px}button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;justify-content:center;align-items:center;gap:9px;padding:10px 16px;font-weight:600;transition:transform .16s,filter .16s;display:flex}button:active{transform:scale(.97)}button:disabled{cursor:default;background:var(--tint);color:var(--blue)}@media (hover:hover){button:enabled:hover{filter:brightness(.94)}}:focus-visible{outline-offset:-3px;outline:3px solid #68a9ff}button svg,i svg{flex:none;width:22px;height:22px}#launch,section{right:max(20px,env(safe-area-inset-right));bottom:calc(24px + env(safe-area-inset-bottom));z-index:2147483647;position:fixed}#launch,.primary{background:var(--action);color:#fff;border-radius:28px}#launch{height:54px;padding:0 21px;box-shadow:0 6px 18px #0446ad38,0 2px 5px #04287222}#launch svg{width:24px;height:24px}section{background:var(--bg);border:1px solid var(--line);border-radius:28px;flex-direction:column;width:min(412px,94vw);max-height:85dvh;animation:.24s ease-out enter;display:flex;overflow:hidden;box-shadow:0 18px 68px #101f4229,0 2px 8px #101f4214}.scroll{overscroll-behavior:contain;scrollbar-width:thin;padding:0 18px 20px;overflow:auto}header{flex:none;align-items:center;padding:16px 12px 10px 21px;display:flex}strong{letter-spacing:-.6px;flex:1;font-size:23px}header button{background:0 0;border-radius:50%;width:48px;padding:0;position:relative}header button:before{content:\"\";background:var(--surface);z-index:0;border-radius:50%;position:absolute;inset:5px}header svg{position:relative}#settings[aria-expanded=true],#refresh,#back{color:var(--blue)}#back{margin-left:-10px;margin-right:4px}#welcome{text-align:center;padding:20px 0 6px}h2{margin:12px 0 6px;font-size:21px}p,#status,h3,small,label{color:var(--muted);font-size:14px;font-weight:400}p{margin:0 0 18px}#welcome button{margin-top:26px}#config{background:var(--surface);border-radius:20px;margin:6px 0 14px;padding:16px}input{background:var(--bg);width:100%;margin:10px 0;padding:12px;font-size:16px}#domain{margin:0;font-size:13px}#clear{color:var(--blue);padding:0 4px}#status{padding:0 4px}#status:empty{display:none}h3{margin:20px 4px 8px;font-weight:600}#back:not([hidden])~strong{font-size:19px}main>button,#welcome button{width:100%;margin:12px 0}main>button:not([class]){color:var(--blue);background:var(--tint)}.secondary{background:var(--warning);color:var(--warn)}.group{background:var(--surface);border-radius:20px;overflow:hidden}.group button,article{text-align:left;border-radius:0;align-items:center;gap:13px;width:100%;padding:15px;display:flex;position:relative}.group button+button:before,article+article:before{content:\"\";background:var(--line);height:1px;position:absolute;top:0;left:70px;right:0}.group button span{flex:1;min-width:0;font-weight:550}.group button>svg{width:17px;color:var(--muted);opacity:.72}small{margin-top:4px;font-size:13px;display:block}i{background:var(--tint);height:42px;color:var(--blue);border-radius:13px;flex:0 0 42px;place-items:center;display:grid}.math{color:#435bdd;background:#e7ecff}.book{color:#b05709;background:#fff0dd}.lab{color:#8042cf;background:#f1e9ff}.globe{color:#00786c;background:#dcf4f1}article small{color:var(--blue);background:var(--tint);text-align:center;border-radius:10px;min-width:42px;margin:0;padding:5px;font-weight:600}[aria-busy] main,[aria-busy] #refresh{pointer-events:none;opacity:.65}[aria-busy] #refresh svg{animation:.9s linear infinite spin}@keyframes spin{to{transform:rotate(360deg)}}@keyframes enter{0%{opacity:0;transform:translateY(14px)}}@media (width<=600px){section{width:100vw;padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);border:0;border-radius:28px 28px 0 0;bottom:0;right:0}header{padding-top:18px}header:before{content:\"\";background:var(--muted);opacity:.28;border-radius:4px;width:36px;height:4px;position:absolute;top:8px;left:calc(50% - 18px)}}@media (width<=360px){header{padding-left:14px;padding-right:4px}strong{font-size:19px}#back:not([hidden])~strong{font-size:16px}.scroll{padding-inline:12px}}@media (prefers-color-scheme:dark){:host{--lightningcss-light: ;--lightningcss-dark:initial;color-scheme:dark;--bg:#16171b;--surface:#24262c;--ink:#f6f7fa;--line:#363841;--muted:#b3b7c3;--tint:#203659;--blue:#97c3ff;--warn:#ffc596;--warning:#482c1d}i:not(.paper){filter:brightness(.9)}}@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}#launch,header{touch-action:none;-webkit-user-select:none;user-select:none;cursor:grab}.dragging,.dragging header{cursor:grabbing;transition:none;transform:none}";
	function validValue(value) {
		return typeof value === "string" || Number.isSafeInteger(value);
	}
	function parsePaper(data, id) {
		const questions = data?.questions;
		if (data?.paper_id !== id || data.v !== 1 || !Array.isArray(questions) || !questions.length || questions.length > 500 || data.question_count !== questions.length) throw new Error("试卷编号、版本或题数不匹配");
		const seen = new Set();
		for (const q of questions) {
			if (!q || !validValue(q.id) || q.id === "" || seen.has(q.id) || typeof q.obj !== "boolean" || (q.obj ? !Array.isArray(q.ans) || !q.ans.length || !q.ans.every(validValue) : q.ans != null && (!Array.isArray(q.ans) || q.ans.length))) throw new Error("题目或答案格式异常");
			seen.add(q.id);
		}
		return questions;
	}
	var messages = {
		unauthorized: "请检查 API Key",
		forbidden: "Key 没有读取权限",
		ewt_token_invalid: "登录已失效，请重新登录",
		invalid_ewt_token: "登录凭据格式错误",
		token_solve_disabled: "服务未开启自带 Token 模式",
		solve_failed: "生成失败，请稍后再试",
		solve_timeout: "生成超时，请稍后查询缓存",
		solve_unavailable: "生成服务暂不可用",
		busy: "服务繁忙",
		solve_rate_limited: "生成额度已用尽"
	};
	var retryAt = 0;
	async function readPaper(base, id, key = "", solve) {
		if (!base) throw new Error("尚未配置 Paper API 域名");
		if (!id || [...id].length > 128 || /[\s/\\\p{Cc}]/u.test(id) || /^\.{1,2}$/.test(id)) throw new Error("试卷 ID 无效");
		if (Date.now() < retryAt) throw new Error(`请在 ${Math.ceil((retryAt - Date.now()) / 1e3)} 秒后再试`);
		const headers = { Accept: "application/json" };
		if (key) headers.Authorization = "Bearer " + key;
		let url = base + "/api/external/v1/cache/" + encodeURIComponent(id);
		if (solve) {
			if (!Number.isSafeInteger(solve.homeworkId) || solve.homeworkId <= 0) throw new Error("作业 ID 无效");
			if (!key.trim() || !solve.token.trim()) throw new Error("需要 API Key 和有效登录");
			headers["X-EWT-Token"] = solve.token;
			url += "?homework_id=" + solve.homeworkId;
		}
		if (Object.values(headers).some((v) => /[\r\n]/.test(v))) throw new Error("凭据格式错误");
		return new Promise((resolve, reject) => {
			const fail = (msg) => reject(new Error(msg));
			GM_xmlhttpRequest({
				method: "GET",
				url,
				headers,
				anonymous: true,
				redirect: "error",
				timeout: solve ? 9e4 : 1e4,
				responseType: "json",
				onabort: () => fail("请求已取消"),
				ontimeout: () => fail("请求超时，请稍后查询缓存"),
				onerror: () => fail("网络异常，请检查脚本跨域权限"),
				onload(r) {
					const code = r.response?.error;
					if (r.status === 200) {
						try {
							resolve(parsePaper(r.response, id));
						} catch (e) {
							reject(e);
						}
						return;
					}
					if (r.status === 404 && code === "not_found") return resolve(null);
					let msg = Object.hasOwnProperty.call(messages, code) ? messages[code] : r.status === 429 ? "请求过于频繁" : "请求失败";
					const wait = Number(/^retry-after:\s*(\d+)/im.exec(r.responseHeaders)?.[1]);
					if (r.status === 429 || r.status === 503) {
						const seconds = wait || 10;
						retryAt = Date.now() + seconds * 1e3;
						msg += `，请在 ${seconds} 秒后重试`;
					}
					fail(`${msg}（HTTP ${r.status}）`);
				}
			});
		});
	}
	function createPanel(base, scan) {
		const host = document.createElement("div");
		const root = host.attachShadow({ mode: "closed" });
		root.innerHTML = `<style>${panel_default}</style>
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
    </section>`;
		document.body.append(host);
		const el = (selector) => root.querySelector(selector);
		const panel = el("section"), list = el("main"), launch = el("#launch");
		movable(launch, launch, "eph_launch_position");
		movable(panel, el("header"), "eph_panel_position");
		const back = el("#back"), config = el("#config");
		const key = root.querySelector("input");
		const status = (msg) => {
			el("#status").textContent = msg;
		};
		el("#domain").textContent = base || "尚未配置服务域名，仅支持扫描";
		function settings(open) {
			config.hidden = !open;
			el("#settings").setAttribute("aria-expanded", String(open));
			if (open) {
				el(".scroll").scrollTop = 0;
				key.focus();
			}
		}
		el("#welcome button").onclick = () => el("#refresh").click();
		launch.onclick = () => {
			launch.hidden = true;
			panel.hidden = false;
			el("#close").focus();
		};
		function close() {
			settings(false);
			panel.hidden = true;
			launch.hidden = false;
			launch.focus();
		}
		el("#close").onclick = close;
		panel.onkeydown = (e) => {
			e.stopPropagation();
			if (e.key === "Escape") close();
		};
		el("#settings").onclick = () => settings(Boolean(config.hidden));
		el("#clear").onclick = () => {
			key.value = "";
			key.focus();
		};
		let papers = [];
		let busy = false;
		async function run(msg, action) {
			if (busy) return;
			busy = true;
			status(msg);
			panel.setAttribute("aria-busy", "true");
			try {
				await action();
			} catch (e) {
				status(e instanceof Error ? e.message : "请求失败");
			} finally {
				busy = false;
				panel.removeAttribute("aria-busy");
			}
		}
		function add(parent, tag, text) {
			const node = document.createElement(tag);
			node.textContent = text;
			parent.append(node);
			return node;
		}
		function showList() {
			if (busy) return;
			back.hidden = true;
			el("strong").textContent = "我的试卷";
			list.replaceChildren();
			status(papers.length ? `共 ${papers.length} 张试卷` : "未找到独立试卷");
			let last;
			let group = list;
			for (const p of papers) {
				if (group === list || p.homeworkId !== last) {
					add(list, "h3", p.homeworkTitle || "当前作业");
					group = add(list, "div", "");
					group.className = "group";
				}
				last = p.homeworkId;
				const card = add(group, "button", "");
				card.innerHTML = subjectIcon(p.subjectName || p.title);
				const label = add(card, "span", p.title);
				card.insertAdjacentHTML("beforeend", icon("next"));
				add(label, "small", [
					p.subjectName,
					p.date,
					p.questionCount + " 题"
				].filter(Boolean).join(" · "));
				card.onclick = () => lookup(p);
			}
			el(".scroll").scrollTop = 0;
		}
		back.onclick = showList;
		el("#refresh").onclick = async () => {
			let updated = false;
			await run("正在获取作业…", async () => {
				papers = await scan(status);
				updated = true;
			});
			if (updated) showList();
		};
		const submitted = new Set();
		function addSubmit(p, questions) {
			const id = JSON.stringify([p.homeworkId, p.paperId]);
			const count = questions.filter((q) => q.obj).length;
			const btn = add(list, "button", count ? "自动填写客观题并交卷" : "按当前进度交卷（允许空白）");
			btn.className = count ? "primary" : "secondary";
			btn.insertAdjacentHTML("afterbegin", icon("send"));
			if (submitted.has(id)) {
				btn.innerHTML = icon("check") + "已交卷";
				btn.setAttribute("disabled", "");
				return;
			}
			btn.onclick = () => {
				if (busy || submitted.has(id)) return;
				const detail = count ? `将覆盖 ${count} 道客观题答案，其他题保留已保存内容。` : "只提交平台已保存的内容，可能整卷空白。";
				if (!window.confirm(`确认提交《${p.title}》？${detail}未答题会留空，交卷后可能无法补交。`)) return;
				run("正在准备交卷…", async () => {
					await submitPaper(p, questions, getToken() || "", status);
					submitted.add(id);
					btn.innerHTML = icon("check") + "已交卷";
					btn.setAttribute("disabled", "");
					status("EWT 已确认交卷，请到平台查看答卷");
				});
			};
		}
		function lookup(p, solve = false) {
			if (busy) return;
			if (solve) {
				if (!key.value.trim()) {
					settings(true);
					return status("请先输入具有读取权限的 API Key");
				}
				if (!window.confirm(`将向 ${base} 发送 API Key 和当前账号的 EWT Token，用于生成《${p.title}》的答案。可能产生查看记录、触发账号风控或消耗服务额度。确认继续？`)) return;
			}
			run(solve ? "正在生成，最多等待 90 秒…" : "正在查询缓存…", async () => {
				back.hidden = false;
				settings(false);
				el("strong").textContent = "试卷详情";
				el(".scroll").scrollTop = 0;
				list.replaceChildren();
				add(list, "h3", p.title);
				if (!base) {
					status("未配置答案服务，可直接提交当前答卷");
					addSubmit(p, []);
					return;
				}
				const questions = await readPaper(base, String(p.paperId), key.value.trim(), solve ? {
					homeworkId: Number(p.homeworkId),
					token: getToken() || ""
				} : void 0);
				if (!questions) {
					status(solve ? "服务暂时无法生成答案" : "暂无缓存");
					addSubmit(p, []);
					if (!solve) {
						add(list, "p", "生成答案需要 API Key，并会向服务端发送当前账号的登录凭据。");
						add(list, "button", "使用当前账号生成答案").onclick = () => lookup(p, true);
					}
					return;
				}
				status(`共 ${questions.length} 题 · 参考答案请自行核对`);
				addSubmit(p, questions);
				const rows = add(list, "div", "");
				rows.className = "group";
				for (const [i, q] of questions.entries()) {
					const row = add(rows, "article", "");
					add(row, "small", String(q.no ?? i + 1));
					add(row, "span", q.obj ? q.ans.join("、") : "主观题 · 需自行作答");
				}
			});
		}
	}
	async function scan(progress) {
		if (!getToken()) throw new Error("请先登录 EWT");
		const { schoolId } = await getUserInfo();
		const id = Number(location.href.match(/homeworkId[=:](\d+)/)?.[1]);
		if (id) return scanSingleHomework(schoolId, id);
		const homeworks = await getHomeworkList(schoolId);
		const schedule = limitConcurrency(5);
		let done = 0;
		progress(`正在扫描作业 0 / ${homeworks.length}`);
		return (await Promise.all(homeworks.map((hw) => schedule(async () => {
			const papers = await scanIndependentPapers(schoolId, hw);
			progress(`正在扫描作业 ${++done} / ${homeworks.length}`);
			return papers;
		})))).flat();
	}
	if (window.top === window.self && getToken()) createPanel("https://ewt-api.540601.xyz", scan);
})();
