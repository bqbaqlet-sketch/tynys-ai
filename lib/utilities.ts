export const waterReport={
  total:3_274_800,
  residential:2_590_070,
  days:61,
  source:"https://su-zhuiesi.kz/ru/consumers/167-shzh-yzylorda-su-zhjesi-mkk-ny-2026-zhyldy-mamyr-mausym-ajlarynda-krsetilgen-yzmetter-bojynsha-esebi.html",
};
export const electricitySource="https://www.krek.kz/news-doc/tarif_13_10_2026.pdf";
export const waterPriceSource="https://kzvesti.kz/wp-content/uploads/2026/04/48-49-20.121-20.122.pdf#page=3";

export type UtilityInput={ residents:number; water:number; power:number; electricStove:boolean; waterRate:number };
const electricRates=[30.8096,38.9992,48.7548];

export function calculateUtilities(input:UtilityInput){
  const {residents,water,power,electricStove,waterRate}=input;
  const first=(electricStove?90:70)*residents;
  const second=(electricStove?170:150)*residents;
  const units=[Math.min(first,power),Math.max(0,Math.min(second,power)-first),Math.max(0,power-second)];
  const electricity=units.reduce((total,kwh,index)=>total+kwh*electricRates[index],0);
  const waterBill=water*waterRate;
  return {electricity,waterBill,total:electricity+waterBill,litersPerDay:water*1000/(30*residents),units};
}

export function parseUtilityInput(value:unknown):UtilityInput|null{
  if(!value||typeof value!=="object")return null;
  const v=value as Record<string,unknown>;
  const bounded=(n:unknown,min:number,max:number):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=min&&n<=max;
  if(!bounded(v.residents,1,30)||!Number.isInteger(v.residents)||!bounded(v.water,0,500)||!bounded(v.power,0,10_000)||!bounded(v.waterRate,0,5000)||typeof v.electricStove!=="boolean")return null;
  return {residents:v.residents,water:v.water,power:v.power,electricStove:v.electricStove,waterRate:v.waterRate};
}

const money=(value:number)=>Math.round(value).toLocaleString("ru-RU")+" ₸";
export function utilityAdvice(input:UtilityInput){
  const bill=calculateUtilities(input);
  const bathSaving=Math.min(input.water,input.residents*.54);
  const lightSaving=Math.min(input.power,3*(.060-.009)*4*30);
  const bathBill=calculateUtilities({...input,water:input.water-bathSaving});
  const lightBill=calculateUtilities({...input,power:input.power-lightSaving});
  return [
    bathSaving>0?`Душты күніне 2 минутқа қысқартыңыз. Ағын 9 л/мин болса, бұл үйге айына ${Math.round(bathSaving*1000).toLocaleString("ru-RU")} л су және шамамен ${money(bill.waterBill-bathBill.waterBill)} үнемдейді.`:"Есептегіш көрсеткіштерін белгілеңіз. Крандар жабық кезде көрсеткіш өзгерсе, ағып кетуді тексеріңіз.",
    lightSaving>0?`Күніне 4 сағат жанатын үш 60 Вт шамды 9 Вт LED-ке ауыстыру айына шамамен ${lightSaving.toFixed(1)} кВт·сағ және ${money(bill.electricity-lightBill.electricity)} үнемдеуі мүмкін.`:"Алғашқы көрсеткішті белгілеп, бір айдан соң есептегіш көрсеткіштерінің айырмасын енгізіңіз.",
    bill.units[2]>0?`Осы есепте ${bill.units[2].toFixed(0)} кВт·сағ үшінші тарифтік деңгейге түсті. Суды қыздыру мен жарықтандырудан бастаңыз.`:"Кір жуғыш машинаны толтырып іске қосыңыз. Киімге жараса, төмен температураны таңдаңыз, сонда суды қыздыруға аз электр кетеді.",
  ];
}
