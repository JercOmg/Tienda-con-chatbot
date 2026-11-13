const { chromium } = require('@playwright/test'); const fs = require('fs'); const path = require('path')
const [dir, prefijo, desde, hasta, cols, out] = process.argv.slice(2)
;(async () => {
  const files = fs.readdirSync(dir).filter(f => f.startsWith(prefijo) && f.endsWith('.png')).sort().slice(+desde - 1, +hasta)
  const html = `<body style="margin:0;background:#888;display:grid;grid-template-columns:repeat(${cols},1fr);gap:8px;padding:8px">` + files.map(f => `<div style="background:#fff"><div style="font:bold 14px Arial;padding:2px 6px">${f}</div><img style="width:100%;display:block" src="data:image/png;base64,${fs.readFileSync(path.join(dir,f)).toString('base64')}"></div>`).join('') + '</body>'
  const b = await chromium.launch({ channel: 'msedge' }); const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
  await p.setContent(html); await p.screenshot({ path: out, fullPage: true }); await b.close(); console.log(out)
})()
