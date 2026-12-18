import fs from "node:fs/promises";

const username = process.env.GITHUB_USERNAME || "tk1573-sys";
const headers = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  ...(process.env.GITHUB_TOKEN ? { Authorization: "Bearer " + process.env.GITHUB_TOKEN } : {})
};

async function json(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error("GitHub API " + response.status + " for " + url);
  return response.json();
}
const esc = v => String(v ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const short = n => new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n || 0);

async function calendar() {
  const year = new Date().getUTCFullYear();
  const response = await fetch("https://github.com/users/" + username + "/contributions?from=" + year + "-01-01&to=" + year + "-12-31", { headers: { "User-Agent": "github-profile-readme-refresh" } });
  if (!response.ok) throw new Error("Could not read public contribution calendar");
  const html = await response.text();
  const tags = html.match(/<(?:rect|td)\b[^>]*>/g) || [];
  const days = [];
  for (const tag of tags) {
    const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!date) continue;
    let count = Number(tag.match(/data-count="(\d+)"/)?.[1] ?? NaN);
    if (!Number.isFinite(count)) {
      const title = tag.match(/aria-label="([^"]+)"/)?.[1] || "";
      count = Number(title.match(/(\d+) contribution/)?.[1] ?? 0);
    }
    days.push({ date, count: Number.isFinite(count) ? count : 0 });
  }
  if (days.length < 300) throw new Error("Contribution calendar structure changed; refusing to publish partial data.");
  return days;
}
function streaks(days) {
  let longest = 0, run = 0;
  for (const d of days) { run = d.count ? run + 1 : 0; longest = Math.max(longest, run); }
  const map = new Map(days.map(d => [d.date, d.count]));
  const cursor = new Date();
  if (!(map.get(cursor.toISOString().slice(0,10)) > 0)) cursor.setUTCDate(cursor.getUTCDate()-1);
  let current = 0;
  while (map.get(cursor.toISOString().slice(0,10)) > 0) { current++; cursor.setUTCDate(cursor.getUTCDate()-1); }
  return { longest, current };
}
async function countSearch(query) {
  try { return (await json("https://api.github.com/search/issues?q=" + encodeURIComponent(query) + "&per_page=1")).total_count || 0; }
  catch { return 0; }
}
function dashboard(d) {
  const colors = ["#172438","#164e3a","#16734b","#20a464","#54d68b"];
  const offset = new Date(d.days[0].date + "T00:00:00Z").getUTCDay();
  const squares = d.days.map((day,i) => {
    const level = day.count === 0 ? 0 : day.count < 3 ? 1 : day.count < 6 ? 2 : day.count < 10 ? 3 : 4;
    return '<rect x="' + (54 + Math.floor((i+offset)/7)*14) + '" y="' + (265 + ((i+offset)%7)*14) + '" width="11" height="11" rx="2" fill="' + colors[level] + '"><title>' + day.count + ' contributions on ' + day.date + '</title></rect>';
  }).join("");
  const stats = [["PUBLIC REPOS",short(d.repos)],["STARS",short(d.stars)],["FOLLOWERS",short(d.followers)],["CONTRIBUTIONS",short(d.total)]];
  const statCards = stats.map((s,i) => {
    const x = 28 + i*246;
    return '<rect x="'+x+'" y="105" width="230" height="90" rx="15" fill="#0d1728" stroke="#263b59"/><text x="'+(x+18)+'" y="132" class="label">'+s[0]+'</text><text x="'+(x+18)+'" y="173" class="value">'+esc(s[1])+'</text>';
  }).join("");
  const totalLang = Object.values(d.languages).reduce((a,b)=>a+b,0) || 1;
  const palette = ["#60a5fa","#34d399","#fbbf24","#c084fc","#fb7185","#22d3ee"];
  let x = 54;
  const langBars = Object.entries(d.languages).slice(0,6).map(([name,bytes],i) => {
    const w = 540*bytes/totalLang; const out = '<rect x="'+x.toFixed(1)+'" y="530" width="'+Math.max(2,w).toFixed(1)+'" height="10" rx="3" fill="'+palette[i]+'"/>';
    x += w; return out;
  }).join("");
  const langLabels = Object.entries(d.languages).slice(0,6).map(([name,bytes],i) => '<text x="'+(54+i*91)+'" y="560" class="small" fill="'+palette[i]+'">'+esc(name)+' '+Math.round(bytes/totalLang*100)+'%</text>').join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="620" viewBox="0 0 1040 620"><defs><style>.title{font:700 27px Segoe UI,Arial;fill:#f1f5f9}.sub{font:12px Segoe UI,Arial;fill:#9fb2ca;letter-spacing:2px}.label{font:700 11px Segoe UI,Arial;fill:#93a9c5;letter-spacing:1.4px}.value{font:700 30px Segoe UI,Arial;fill:#f8fafc}.small{font:11px Segoe UI,Arial;fill:#a9bad0}</style><clipPath id="avatar"><rect x="30" y="24" width="76" height="76" rx="14"/></clipPath></defs><rect width="1040" height="620" rx="22" fill="#07111f" stroke="#233954"/><image href="https://avatars.githubusercontent.com/u/249441483?v=4" x="30" y="24" width="76" height="76" clip-path="url(#avatar)"/><g opacity=".3" stroke="#60a5fa" stroke-width=".7">'+Array.from({length:9},(_,i)=>'<path d="M'+(30+i*9.5)+' 24v76M30 '+(24+i*9.5)+'h76"/>').join("")+'</g><text x="126" y="54" class="title">THAMIZAMUDHAN K</text><text x="126" y="79" class="sub">DATA ENGINEERING / GENERATIVE AI / ACADEMIA</text><text x="1010" y="45" text-anchor="end" class="small">UPDATED '+esc(d.updated)+'</text>'+statCards+'<rect x="28" y="215" width="984" height="210" rx="15" fill="#0d1728" stroke="#263b59"/><text x="48" y="244" class="label">CONTRIBUTION GRID · '+new Date().getUTCFullYear()+'</text><text x="48" y="258" class="small">Daily public contribution activity</text>'+squares+'<text x="48" y="407" class="small">Current streak: '+d.current+' days</text><text x="285" y="407" class="small">Longest streak this year: '+d.longest+' days</text><text x="990" y="407" text-anchor="end" class="small">'+short(d.total)+' contributions this year</text><rect x="28" y="445" width="600" height="150" rx="15" fill="#0d1728" stroke="#263b59"/><text x="48" y="475" class="label">LANGUAGE MIX · CODE BYTES</text>'+langBars+langLabels+'<rect x="644" y="445" width="368" height="150" rx="15" fill="#0d1728" stroke="#263b59"/><text x="664" y="475" class="label">ACTIVITY SNAPSHOT</text><text x="664" y="515" class="value">'+short(d.prs)+'</text><text x="664" y="535" class="small">PUBLIC PULL REQUESTS</text><text x="835" y="515" class="value">'+short(d.issues)+'</text><text x="835" y="535" class="small">PUBLIC ISSUES</text><text x="664" y="570" class="small">*Commits indexed by GitHub public search</text><text x="28" y="612" class="small">Generated automatically · '+esc(username)+' · public GitHub data</text></svg>';
}

const [profile, repos, days, prs, issues, commits] = await Promise.all([
  json("https://api.github.com/users/"+username),
  json("https://api.github.com/users/"+username+"/repos?per_page=100&type=owner"),
  calendar(),
  countSearch("author:"+username+" type:pr"),
  countSearch("author:"+username+" type:issue"),
  countSearch("author:"+username)
]);
const languages = {};
for (const repo of repos.filter(r=>!r.fork).slice(0,40)) {
  try {
    const result = await json("https://api.github.com/repos/"+username+"/"+repo.name+"/languages");
    for (const [name,bytes] of Object.entries(result)) languages[name]=(languages[name]||0)+bytes;
  } catch { /* Skip inaccessible repositories. */ }
}
const activity = streaks(days);
const data = {
  repos: profile.public_repos,
  stars: repos.reduce((sum,r)=>sum+(r.stargazers_count||0),0),
  followers: profile.followers,
  prs, issues, commits,
  days,
  total: days.reduce((sum,d)=>sum+d.count,0),
  current: activity.current,
  longest: activity.longest,
  languages: Object.fromEntries(Object.entries(languages).sort((a,b)=>b[1]-a[1])),
  updated: new Date().toISOString().slice(0,10)
};
await fs.mkdir("assets",{recursive:true});
await fs.writeFile("assets/profile-dashboard.svg",dashboard(data),"utf8");
console.log("Dashboard refreshed", {repos:data.repos,stars:data.stars,contributions:data.total,languages:Object.keys(data.languages).length});
