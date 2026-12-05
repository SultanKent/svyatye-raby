const HOST = "svyatye-raby.svyatye.workers.dev";
const SITE = `https://${HOST}`;
const KEY = "68189a7f9c2e481b04d539e62f1c8d30";

const xml = await fetch(`${SITE}/sitemap.xml`).then((r) => r.text());
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const payload = {
  host: HOST,
  key: KEY,
  keyLocation: `${SITE}/${KEY}.txt`,
  urlList,
};

for (const endpoint of ["https://yandex.com/indexnow", "https://api.indexnow.org/indexnow"]) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  console.log(endpoint, res.status, await res.text());
}
console.log(`Submitted ${urlList.length} URLs.`);
