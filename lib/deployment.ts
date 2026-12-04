export function assetUrl(path:string){
  return (process.env.NEXT_PUBLIC_TYNYS_BASE_PATH??"")+path;
}

export function apiUrl(path:"/api/analyze"|"/api/utilities"){
  const backend=process.env.NEXT_PUBLIC_TYNYS_API_BASE_URL?.replace(/\/+$/,"");
  if(backend)return backend+path;
  if(process.env.NEXT_PUBLIC_TYNYS_STATIC!=="1")return assetUrl(path);
}
