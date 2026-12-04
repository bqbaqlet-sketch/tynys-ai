import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Export the selected features from the OpenStreetMap map API XML tiles.
// Usage: node scripts/import-city.mjs <folder of .osm files>
const source = process.argv[2];
if (!source) throw new Error("Pass a folder of OpenStreetMap XML tiles.");
const files = readdirSync(source).filter(name => name.endsWith(".osm"));
if (!files.length) throw new Error("No .osm files found.");
const center = [44.8255, 65.505];
const scales = [33360, 23700];
const extent = [65.426, 44.764, 65.584, 44.887];
const project = (lat, lon) => [Math.round((lon - center[1]) * scales[1] * 10) / 10, Math.round((center[0] - lat) * scales[0] * 10) / 10];
const nodes = new Map(), ways = new Map(), relations = new Map(), named = new Map();
const unescape = s => s.replace(/&(?:quot|amp|apos|lt|gt);/g, m => ({"&quot;":'"',"&amp;":"&","&apos;":"'","&lt;":"<","&gt;":">"})[m]);
const readTags = body => Object.fromEntries([...body.matchAll(/<tag k="([^"]+)" v="([^"]*)"\s*\/>/g)].map(([,key,value]) => [key,unescape(value)]));
const readId = attrs => attrs.match(/\bid="(\d+)"/)?.[1];

for (const file of files) {
  const xml = readFileSync(join(source,file), "utf8");
  for (const [,attrs,body] of xml.matchAll(/<node ([^<>]+?)(?:\/>|>([\s\S]*?)<\/node>)/g)) {
    const id = readId(attrs), lat = Number(attrs.match(/\blat="([^"]+)"/)?.[1]), lon = Number(attrs.match(/\blon="([^"]+)"/)?.[1]);
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    nodes.set(id, project(lat, lon));
    if (body) named.set(id,{ tags:readTags(body), lat, lon });
  }
  for (const [,attrs,body] of xml.matchAll(/<way ([^<>]+)>([\s\S]*?)<\/way>/g)) {
    ways.set(readId(attrs), { tags:readTags(body), refs:[...body.matchAll(/<nd ref="(\d+)"/g)].map(([,id])=>id) });
  }
  for (const [,attrs,body] of xml.matchAll(/<relation ([^<>]+)>([\s\S]*?)<\/relation>/g)) {
    relations.set(readId(attrs),{tags:readTags(body),members:[...body.matchAll(/<member type="way" ref="(\d+)" role="([^"]*)"/g)].map(([,id,role])=>({id,role}))});
  }
}

const sourceInfo={source:"© OpenStreetMap contributors",license:"https://opendatacommons.org/licenses/odbl/1-0/",extent, center, scales};
const data={...sourceInfo,roads:[],rail:[],water:[],streams:[],green:[],buildings:[],districts:[]};
const pointsOf = refs => refs.map(id=>nodes.get(id)).filter(Boolean);
const flat = points => points.flat();
const within = ([x,z],pad=0) => Math.abs(x)<=1872.3+pad && Math.abs(z)<=2051.64+pad;
const types = { motorway:0,trunk:0,primary:0,secondary:1,tertiary:1,unclassified:2,residential:2,living_street:2,service:3,track:3,footway:4,path:4,pedestrian:4,cycleway:4,steps:4 };
const nameOf = tags => tags["name:kk"] || tags.name || tags["name:ru"] || "";
const groupOf = tags => /^(neighbourhood|quarter|suburb)$/.test(tags.place) || tags.boundary === "administrative" && Number(tags.admin_level)>=9;
const area = ring => Math.abs(ring.reduce((sum,[x,z],i)=>{const [px,pz]=ring.at(i-1);return sum+px*z-x*pz;},0))/2;
const waterType = tags => tags.natural==="water" || tags.waterway==="riverbank" || tags.landuse==="reservoir";
const greenType = tags => /^(park|garden|recreation_ground|pitch)$/.test(tags.leisure) || /^(forest|grass|orchard|cemetery|meadow)$/.test(tags.landuse) || /^(wood|grassland)$/.test(tags.natural);

function ringsFor(members,role) {
  const pending = members.filter(member=>member.role===role || (!member.role && role==="outer")).map(member=>ways.get(member.id)?.refs).filter(Boolean);
  const rings=[];
  while(pending.length) {
    const ring=pending.pop().slice();
    while(ring[0]!==ring.at(-1)) {
      const i=pending.findIndex(refs=>refs[0]===ring.at(-1)||refs.at(-1)===ring.at(-1));
      if(i<0)break;
      const [next]=pending.splice(i,1);
      ring.push(...(next[0]===ring.at(-1)?next:next.slice().reverse()).slice(1));
    }
    if(ring.length>=4 && ring[0]===ring.at(-1))rings.push(pointsOf(ring.slice(0,-1)));
  }
  return rings.filter(ring=>ring.length>=3 && ring.some(point=>within(point,180)));
}
const relationWays=new Set();
for(const {tags,members} of relations.values()) {
  const water=waterType(tags),green=greenType(tags),district=groupOf(tags) && nameOf(tags);
  if(!water && !green && !district)continue;
  const rings=ringsFor(members,"outer"),holes=ringsFor(members,"inner");
  if(!rings.length)continue;
  if(water || green)members.forEach(member=>relationWays.add(member.id));
  if(water)data.water.push([...rings.map(flat),...holes.map(flat)]);
  if(green)data.green.push([...rings.map(flat),...holes.map(flat)]);
  if(district)rings.forEach(ring=>data.districts.push([district,flat(ring)]));
}

for(const [id,{tags,refs}] of ways) {
  const points=pointsOf(refs);
  if(points.length<2 || !points.some(point=>within(point,160)))continue;
  if(tags.highway && tags.highway!=="construction" && tags.area!=="yes") {
    const type=types[tags.highway]??types[tags.highway.replace(/_link$/,"")];
    if(type!==undefined)data.roads.push([type,tags.bridge && tags.bridge!=="no"?1:0,type<4?nameOf(tags):"",flat(points)]);
  }
  if(/^(rail|light_rail)$/.test(tags.railway))data.rail.push(flat(points));
  if(/^(river|canal|stream)$/.test(tags.waterway))data.streams.push([tags.waterway==="river"?0:1,flat(points)]);
  if(refs.length<4 || refs[0]!==refs.at(-1) || points.length!==refs.length)continue;
  const ring=points.slice(0,-1),surface=area(ring);
  if(surface<.30)continue;
  if(!relationWays.has(id)) {
    if(waterType(tags))data.water.push([flat(ring)]);
    if(greenType(tags))data.green.push([flat(ring)]);
  }
  if(groupOf(tags) && nameOf(tags))data.districts.push([nameOf(tags),flat(ring)]);
  if(tags.building && !/^(no|roof|construction)$/.test(tags.building)) {
    const listed=Number.parseFloat(tags.height),levels=Number.parseFloat(tags["building:levels"]);
    const kind=/^(house|detached|residential|shed|garage|garages|hut)$/.test(tags.building)?0:/^(apartments|dormitory)$/.test(tags.building)?1:2;
    const meters=Number.isFinite(listed)?listed:Number.isFinite(levels)?levels*3.1:kind===0?4:kind===1?15:surface>150?8:5.5;
    const height=Math.round(Math.max(.55,Math.min(39,meters*.3))*10)/10;
    data.buildings.push([height,kind,flat(ring)]);
  }
}

mkdirSync("public/geo",{recursive:true});
writeFileSync("public/geo/qyzylorda.json",JSON.stringify(data)+"\n");
for(const [key,value] of Object.entries(data))if(Array.isArray(value))console.log(key,value.length);
for(const [,item] of named)if(/ресурс|жастар|Бекежан|Айтбай|Майкан|Сыр.?Ана|Центральный|Орталық|Ақмешіт|Акмешит|Мерей|Бәйтерек|Шұғыла|Саяхат|Арай|Сәулет|Тасбөгет/i.test(nameOf(item.tags)))console.log(nameOf(item.tags),item.lat,item.lon,item.tags.place??item.tags.amenity??"");
