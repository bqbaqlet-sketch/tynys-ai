/** @type {import('next').NextConfig} */
const config = {
  basePath: process.env.NEXT_PUBLIC_TYNYS_BASE_PATH || "",
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 2 },
  distDir: process.env.NEXT_PUBLIC_TYNYS_STATIC==="1"?".next-pages":process.env.NODE_ENV==="development"?".next-dev":".next",
  async headers(){
    const origin=process.env.TYNYS_PAGES_ORIGIN;
    if(!origin)return [];
    return [{
      source:"/api/:operation(analyze|utilities)",
      has:[{type:"header",key:"origin",value:origin.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}],
      headers:[
        {key:"Access-Control-Allow-Origin",value:origin},
        {key:"Access-Control-Allow-Methods",value:"POST, OPTIONS"},
        {key:"Access-Control-Allow-Headers",value:"Content-Type"},
        {key:"Vary",value:"Origin"},
      ],
    }];
  },
};
export default config;
