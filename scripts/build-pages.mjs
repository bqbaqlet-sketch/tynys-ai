import { spawnSync } from "node:child_process";
import { cp, copyFile, mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require=createRequire(import.meta.url);
const basePath=process.env.NEXT_PUBLIC_TYNYS_BASE_PATH??"/tynys-ai";
const build=spawnSync(process.execPath,[require.resolve("next/dist/bin/next"),"build"],{
  stdio:"inherit",
  env:{...process.env,NEXT_PUBLIC_TYNYS_BASE_PATH:basePath,NEXT_PUBLIC_TYNYS_STATIC:"1"},
});
if(build.status!==0)throw build.error??new Error("Next.js build failed");

await mkdir("out/_next",{recursive:true});
await cp(".next-pages/static","out/_next/static",{recursive:true});
await cp("public","out",{recursive:true});
await Promise.all([
  copyFile(".next-pages/server/app/index.html","out/index.html"),
  copyFile(".next-pages/server/app/index.rsc","out/index.txt"),
  copyFile(".next-pages/server/app/_not-found.html","out/404.html"),
  copyFile("app/icon.svg","out/icon.svg"),
  writeFile("out/.nojekyll",""),
]);
