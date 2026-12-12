#!/usr/bin/env python3
"""Builds the static tool site into dist/. Add a tool: put src/tools/<slug>.html and a line in tools.json."""
import json, shutil, datetime, html, pathlib
R = pathlib.Path(__file__).resolve().parent
cfg = json.loads((R/'config.json').read_text(encoding='utf-8'))
tools = json.loads((R/'tools.json').read_text(encoding='utf-8'))
games = json.loads((R/'games.json').read_text(encoding='utf-8')) if (R/'games.json').exists() else []
D = R/'dist'; shutil.rmtree(D, ignore_errors=True); shutil.copytree(R/'src'/'assets', D/'assets')
if (R/'src'/'static').exists(): shutil.copytree(R/'src'/'static', D, dirs_exist_ok=True)  # PWA files etc.
url = cfg['site_url'].rstrip('/'); today = datetime.date.today().isoformat(); e = html.escape
ads_head = (f'<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={cfg["adsense_client"]}" crossorigin="anonymous"></script>' if cfg['adsense_client'] else '')
ad = lambda: f'<div class="ad">{cfg["affiliate_banner_html"]}</div>' if cfg['affiliate_banner_html'] else ''
rel = f' ・ <a href="{e(cfg["related_site_url"])}">{e(cfg["related_site_name"])}</a>' if cfg['related_site_url'] else ''

def page(path, title, desc, body, ld, head=''):
    canon = f'{url}/{path}'.rstrip('/') + '/'
    doc = f'''<!DOCTYPE html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="{canon}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}"><meta property="og:url" content="{canon}"><meta property="og:type" content="website">
<link rel="stylesheet" href="{'../' if path else ''}assets/style.css"><script src="{'../' if path else ''}assets/common.js"></script>{ads_head}{head}
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script></head><body>
<header><div class="wrap"><a href="{'../' if path else './'}">{e(cfg['site_name'])}</a></div></header><main class="wrap">{body}</main>
<footer><div class="wrap">© {datetime.date.today().year} {e(cfg['site_name'])} ・ 入力内容はブラウザ内で処理され、送信されません。{rel}</div></footer></body></html>'''
    out = D/path/'index.html'; out.parent.mkdir(parents=True, exist_ok=True); out.write_text(doc, encoding='utf-8')

def card(t, pre): return f'<li><a href="{pre}{t["slug"]}/"><b>{e(t["h1"])}</b><small>{e(t["desc"][:50])}…</small></a></li>'
for t in tools:
    frag = (R/'src'/'tools'/f'{t["slug"]}.html').read_text(encoding='utf-8')
    others = [o for o in tools if o['slug'] != t['slug']]
    same = [o for o in others if o['cat'] == t['cat']] + [o for o in others if o['cat'] != t['cat']]
    body = (f'<p class="crumb"><a href="../">ホーム</a> › {e(t["cat"])}</p><h1>{e(t["h1"])}</h1><p>{e(t["desc"])}</p>'
            f'{frag}{ad()}<h2>ほかのツール</h2><ul class="grid">{"".join(card(o, "../") for o in same[:6])}</ul>')
    ld = {"@context":"https://schema.org","@type":"WebApplication","name":t['h1'],"description":t['desc'],
          "applicationCategory":"UtilitiesApplication","operatingSystem":"Any","offers":{"@type":"Offer","price":"0","priceCurrency":"JPY"},"url":f'{url}/{t["slug"]}/'}
    page(t['slug'], f'{t["title"]}｜{cfg["site_name"]}', t['desc'], body, ld, t.get('head', ''))

for g in games:
    frag = (R/'src'/'games'/f'{g["slug"]}.html').read_text(encoding='utf-8')
    body = (f'<p class="crumb"><a href="../">ホーム</a> › ゲーム</p><h1>{e(g["h1"])}</h1>'
            f'{frag}<p>{e(g["desc"])}</p>{ad()}<h2>ほかのゲーム・ツール</h2><ul class="grid">{"".join(card(o, "../") for o in [x for x in games if x is not g][:3] + tools[:6])}</ul>')
    ld = {"@context":"https://schema.org","@type":"VideoGame","name":g['h1'],"description":g['desc'],"genre":g.get('genre','カジュアル'),
          "gamePlatform":"Web browser","applicationCategory":"GameApplication","operatingSystem":"Any","offers":{"@type":"Offer","price":"0","priceCurrency":"JPY"},"url":f'{url}/{g["slug"]}/'}
    page(g['slug'], f'{g["title"]}｜{cfg["site_name"]}', g['desc'], body, ld)

cats = {'無料ゲーム': games} if games else {}
for t in tools: cats.setdefault(t['cat'], []).append(t)
feat = [t for t in tools if t.get('featured')]
body = f'<h1>{e(cfg["site_name"])}</h1><p>{e(cfg["description"])}</p>' + (f'<h2>おすすめ</h2><ul class="grid feat">{"".join(card(t, "") for t in feat)}</ul>' if feat else '') + ''.join(
    f'<h2>{e(c)}</h2><ul class="grid">{"".join(card(t, "") for t in ts)}</ul>' for c, ts in cats.items()) + ad()
page('', f'{cfg["site_name"]}｜無料の計算・変換ツール集', cfg['description'], body, {"@context":"https://schema.org","@type":"WebSite","name":cfg['site_name'],"url":url+'/'})

locs = [url + '/'] + [f'{url}/{t["slug"]}/' for t in games + tools]
(D/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ''.join(f'<url><loc>{l}</loc><lastmod>{today}</lastmod></url>' for l in locs) + '</urlset>\n', encoding='utf-8')
(D/'robots.txt').write_text(f'User-agent: *\nAllow: /\nSitemap: {url}/sitemap.xml\n', encoding='utf-8')
if cfg['adsense_client']:
    (D/'ads.txt').write_text(f'google.com, {cfg["adsense_client"].replace("ca-","")}, DIRECT, f08c47fec0942fa0\n', encoding='utf-8')
(D/'.nojekyll').write_text('')
print(f'built {len(tools)} tools -> {D}')
