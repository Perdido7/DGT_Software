/** Vertical unit per page in mm. Only white space scales, so type size stays the same in both languages. */
export type Density = [first: number, second: number];

export const page = { width: 210, height: 297, side: 16, top: 14, bottom: 14 };

export const premiumCss = ([first, second]: Density) => `
:root{--navy:#0f2542;--ink:#2a323c;--soft:#56616f;--accent:#1c6b3c;--line:#cfd6df;--u:${first.toFixed(3)}mm;--col:35mm;--gap:6mm}
@page{size:A4;margin:${page.top}mm ${page.side}mm ${page.bottom}mm;@bottom-right{content:counter(page) " / " counter(pages);font:400 7.5pt "Archivo",Arial,sans-serif;color:#56616f}}
.p2{--u:${second.toFixed(3)}mm}
.turn{break-before:page;margin-top:0!important}
*{box-sizing:border-box;margin:0;padding:0}
html{-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:400 8.9pt/1.4 "Archivo",Arial,sans-serif;color:var(--ink);font-kerning:normal;font-variant-ligatures:none;hyphens:manual;word-spacing:.02em;text-wrap:pretty;orphans:2;widows:2}
.nb{white-space:nowrap}
a{color:inherit;text-decoration:none}
ul{list-style:none}
h1,h2,h3,strong,dt{font-weight:600;color:var(--navy)}
header{display:grid;grid-template-columns:var(--col) 1fr;grid-template-rows:auto 1fr;column-gap:var(--gap)}
header>*{grid-column:2}
.photo{grid-area:1/1/span 2;width:29mm;height:36.25mm;border-radius:1.2mm}
h1{font:600 38pt/1 "Archivo Display",Arial,sans-serif;letter-spacing:-.022em;margin-left:-.05em}
.intro{display:flex;justify-content:space-between;align-items:end;gap:var(--gap)}
.headline{font-size:12.5pt;line-height:1.3;font-weight:500;color:var(--navy)}
.positioning{font-size:9.6pt;color:var(--soft)}
address{font-style:normal;text-align:right;color:var(--accent);font-weight:500}
.row{display:grid;grid-template-columns:var(--col) 1fr;column-gap:var(--gap)}
.row>*{grid-column:2}
.row>h2,.row>.meta{grid-column:1;grid-row:1/span 2}
h2{font-size:11pt;line-height:1.3;break-after:avoid}
h3{font-size:8.9pt;line-height:1.4;break-after:avoid}
section{border-top:.5pt solid var(--line);padding-top:calc(var(--u)*2.6);margin-top:calc(var(--u)*4.2)}
section.first{border-top:1.6pt solid var(--navy);padding-top:calc(var(--u)*3.6);margin-top:calc(var(--u)*5)}
section.row{align-items:first baseline}
.body>p+p{margin-top:calc(var(--u)*1.1)}
.lead{font-size:14pt;line-height:1.28;font-weight:500;color:var(--navy);letter-spacing:-.008em;text-wrap:balance}
.lead>span{display:block;text-wrap:balance}
.lead+p{margin-top:calc(var(--u)*2.6)!important}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:calc(var(--u)*2.4) var(--gap)}
.achievements h3{color:var(--accent)}
.competencies{margin:0}
.competencies>div{display:grid;grid-template-columns:37mm 1fr;margin:0}
.competencies>div+div{margin-top:calc(var(--u)*.35)}
.entry{margin-top:calc(var(--u)*3.8)}
h2+.entry{margin-top:calc(var(--u)*2.2)}
.entry h3{font-size:10.5pt;line-height:1.3}
.company{font-weight:400}
.meta{font:400 8.9pt/1.4 "Archivo Narrow",Arial,sans-serif;color:var(--soft)}
.period{font-weight:500;color:var(--navy);line-height:13.65pt}
.entry .body,.period+p{margin-top:calc(var(--u)*.6)}
.entry .body>p:first-child{break-after:avoid}
li{position:relative;padding-left:3.4mm;margin-top:calc(var(--u)*.55);break-inside:avoid}
li::before{content:"";position:absolute;left:0;top:.68em;width:1.7mm;height:.6pt;background:var(--accent)}
ul{margin-top:calc(var(--u)*1)}
dl{margin-top:calc(var(--u)*1.6)}
dl>div{break-inside:avoid;margin-top:calc(var(--u)*.9)}
dt,dd{display:inline}
.line{display:flex;justify-content:space-between;gap:var(--gap)}
.when{font-family:"Archivo Narrow",Arial,sans-serif;color:var(--soft);white-space:nowrap}
.facts{border-top:.5pt solid var(--line);margin-top:calc(var(--u)*4.2);break-inside:avoid}
.facts section{border:0;margin:0;padding-top:calc(var(--u)*2.2)}
.facts h2{font-size:8.9pt;line-height:1.4}
.consent{font-size:7.2pt;line-height:1.4;color:var(--soft);margin-top:calc(var(--u)*5)}
@media screen{
body{background:#e9edf2;padding:10mm 0}

.turn{margin-top:calc(var(--u)*4)!important}
.sheet{width:210mm;margin:0 auto;background:#fff;padding:${page.top}mm ${page.side}mm}
}
@media screen and (max-width:210mm){
body{background:#fff;padding:0;font-size:15px}
.sheet{width:auto;padding:28px 20px}
h1{font-size:clamp(30px,9.4vw,54px)}
h2{font-size:18px}
h3{font-size:15px}
.entry h3{font-size:17px}
.meta{font-size:14px}
.lead{font-size:20px}
.consent{font-size:12px}
}
@media screen and (max-width:160mm){
header,.intro,.row,.pair,.competencies>div{display:block}
.photo{width:112px;height:140px;margin-bottom:16px}
.intro address,.row>.body,.pair>*+*{margin-top:10px;text-align:left}
.competencies>div+div{margin-top:8px}
.meta p{display:inline;margin-right:12px}
.period{line-height:inherit}
}
`;
