import { defineConfig, loadEnv } from "vite";
import monkey from "vite-plugin-monkey";

const base = loadEnv("production", process.cwd()).VITE_PAPER_API || "";
if (base && (!base.startsWith("https://") || new URL(base).origin !== base)) {
  throw new Error("VITE_PAPER_API 须为 HTTPS 源，不含路径、凭据或末尾斜杠");
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify("2.3.0"), __PAPER_API__: JSON.stringify(base) },
  plugins: [
    monkey({
      entry: "src/main.ts",
      userscript: {
        name: "升学e网通刷课助手（支持一键提交试卷并全对）",
        namespace: "ewt360-paper-helper",
        version: "2.3.0",
        description: "支持一键获取E网通试卷答案并自动填写提交，刷课功能避免滥用，需使用TG机器人免费提供 全部免费",
        connect: ["web.ewt360.com", "gateway.ewt360.com", ...(base ? [new URL(base).hostname] : [])],
        author: "ZZ0YY",
        match: [
          "https://web.ewt360.com/*",
          "https://teacher.ewt360.com/*",
        ],
        "run-at": "document-end",
        grant: ["GM_xmlhttpRequest", "GM_setValue", "GM_getValue", "GM_listValues"],
      },
      build: {
        fileName: "ewt-paper-helper.user.js",
      },
    }),
  ],
});
