import { defineConfig, loadEnv } from "vite";
import monkey from "vite-plugin-monkey";

const base = loadEnv("production", process.cwd()).VITE_PAPER_API || "";
if (base && (!base.startsWith("https://") || new URL(base).origin !== base)) {
  throw new Error("VITE_PAPER_API 须为 HTTPS 源，不含路径、凭据或末尾斜杠");
}

export default defineConfig({
  define: { __PAPER_API__: JSON.stringify(base) },
  plugins: [
    monkey({
      entry: "src/main.ts",
      userscript: {
        name: "EWT 试卷助手",
        namespace: "ewt360-paper-helper",
        version: "2.2.1",
        description: "扫描独立试卷，查看参考答案并自动填写客观题、交卷",
        connect: ["web.ewt360.com", "gateway.ewt360.com", ...(base ? [new URL(base).hostname] : [])],
        author: "离",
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
