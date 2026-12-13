
const base = new URL("../data/", import.meta.url);
const cache = new Map();
export const format = {
  count: new Intl.NumberFormat("zh-TW", {maximumFractionDigits:0}),
  weight: new Intl.NumberFormat("zh-TW", {maximumFractionDigits:2, minimumFractionDigits:2}),
  percent: new Intl.NumberFormat("zh-TW", {style:"percent", maximumFractionDigits:2}),
  index: new Intl.NumberFormat("zh-TW", {maximumFractionDigits:3}),
};
export function number(value, mode="count") {
  return Number.isFinite(value) ? format[mode].format(value) : "—";
}
export const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value.replaceAll("-", "/") : "—";
export const normalizeCounty = value => value.trim().replaceAll("台","臺");
export function get(path, check = data => typeof data === "object" && data !== null) {
  if (!/^(?:(?:basic|advanced|geography|extension)\/)?[a-z_0-9-]+\.(?:json|geojson)$/.test(path)) {
    return Promise.reject(new Error("資料路徑無效"));
  }
  if (!cache.has(path)) {
    const pending = fetch(new URL(path, base)).then(async response => {
      if (!response.ok) throw new Error("資料讀取失敗（HTTP "+response.status+"）");
      const data = await response.json();
      if (!check(data)) throw new Error("資料格式與網站規格不符");
      return data;
    }).catch(error => { cache.delete(path); throw error; });
    cache.set(path,pending);
  }
  return cache.get(path);
}
export const rows = path => get(path,data => Array.isArray(data?.rows)).then(data=>data.rows);
export const metadata = () => get("metadata.json",data=>Array.isArray(data?.datasets) && Array.isArray(data?.snapshot_dates));
