import { build } from "esbuild"

await Promise.all([
  build({ entryPoints: ["src/app.js"], bundle: true, format: "iife", outfile: "page/app.js", target: ["safari16.4", "chrome110"], legalComments: "none" }),
  build({ entryPoints: ["src/middleware.js"], bundle: true, format: "esm", outfile: "system-prompt.middleware.js", target: "es2020", legalComments: "none" }),
])
console.log("页面与独立中间件已构建。")
