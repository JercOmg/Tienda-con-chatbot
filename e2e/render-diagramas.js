// Renderiza docs/diagramas/*.mmd → PNG con el navegador del sistema (uso: node render-diagramas.js)
const fs = require('fs'); const path = require('path'); const { chromium } = require('@playwright/test')
const DIR = path.join(__dirname, '..', 'docs', 'diagramas')
;(async () => {
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
  const p = await b.newPage({ deviceScaleFactor: 2.5, viewport: { width: 2600, height: 1600 } })
  await p.setContent('<html><body style="margin:0;background:#fff;font-family:Segoe UI,Arial"><style>#c svg{max-width:none!important}</style><div id="c" style="display:inline-block;padding:24px;background:#fff"></div></body></html>')
  await p.addScriptTag({ path: require.resolve('mermaid/dist/mermaid.min.js') })
  await p.evaluate(() => mermaid.initialize({ startOnLoad: false, theme: 'base', securityLevel: 'loose',
    themeVariables: { fontFamily: 'Segoe UI, Arial', fontSize: '15px', primaryColor: '#fff5ea', primaryBorderColor: '#d0873f', lineColor: '#52514e', actorBkg: '#e3ece5', actorTextColor: '#12344a', actorBorder: '#12344a', actorLineColor: '#8a9499', loopTextColor: '#12344a', labelTextColor: '#12344a', labelBoxBorderColor: '#d0873f', sequenceNumberColor: '#fff', noteBkgColor: '#f4f1ea', signalColor: '#12344a', signalTextColor: '#12344a', labelBoxBkgColor: '#f4f1ea', clusterBkg: '#f7f6f2', clusterBorder: '#b9bdb8' },
    flowchart: { htmlLabels: true, curve: 'basis', padding: 14 }, sequence: { mirrorActors: false, actorMargin: 40 } }))
  for (const f of fs.readdirSync(DIR).filter((x) => x.endsWith('.mmd'))) {
    const src = fs.readFileSync(path.join(DIR, f), 'utf8')
    await p.evaluate(async (s) => { const { svg } = await mermaid.render('g' + Math.random().toString(36).slice(2), s); document.getElementById('c').innerHTML = svg }, src)
    await p.locator('#c').screenshot({ path: path.join(DIR, f.replace('.mmd', '.png')) })
    console.log('✓', f)
  }
  await b.close()
})()
