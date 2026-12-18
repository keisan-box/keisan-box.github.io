#!/usr/bin/env python3
"""ゲームサイト（CrazyGames など）向けの単体版を作る。
自サイト用の src/games/<slug>.html からゲーム部分だけを抜き出し、SDK を読み込む1ファイルの index.html と zip を portal_dist/ に出力する。
使い方: python portal/build_portal.py [crazygames|gamedistribution] [GDのゲームID]"""
import sys, pathlib, zipfile
R = pathlib.Path(__file__).resolve().parent.parent
GD_ID = sys.argv[2] if len(sys.argv) > 2 else 'GD_GAME_ID'  # GameDistribution の管理画面で発行されるゲームID
SDKS = {'crazygames': '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
        # 広告の前後で SDK_GAME_PAUSE / SDK_GAME_START が届く。ゲーム側は window.GD_EVENT で受ける
        'gamedistribution': '<script>window.GD_OPTIONS={gameId:%r,onEvent:function(e){window.GD_EVENT&&window.GD_EVENT(e)}};'
                            '(function(d,s,id){var js,f=d.getElementsByTagName(s)[0];if(d.getElementById(id))return;js=d.createElement(s);js.id=id;'
                            'js.src="https://html5.api.gamedistribution.com/main.min.js";f.parentNode.insertBefore(js,f)})(document,"script","gamedistribution-jssdk");</script>'}
GAMES = {'mochi-tower': 'Mochi Tower', 'mochi-pound': 'Mochi Pound', 'wagashi-drop': 'Wagashi Drop'}
BG = {'mochi-tower': 'linear-gradient(#8ccdff,#d7f0ff)', 'mochi-pound': 'linear-gradient(#ffe2b8,#d9c48f)', 'wagashi-drop': 'linear-gradient(#24406e,#f7e7c8 30%,#ead2a4)'}  # ゲームの左右に見える背景

def build(platform):
    for slug, title in GAMES.items():
        frag = (R/'src'/'games'/f'{slug}.html').read_text(encoding='utf-8')
        game = frag[:frag.index('</script>') + len('</script>')]  # 遊び方などの解説文は含めない
        doc = f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>{title}</title>{SDKS.get(platform, '').replace('%r', repr(GD_ID))}<script>window.MOCHI_PLATFORM={platform!r};</script>
<style>html,body{{margin:0;height:100%;overflow:hidden;font-family:system-ui,-apple-system,"Hiragino Sans","Noto Sans JP",sans-serif;
user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:{BG[slug]}}}
body{{display:flex;align-items:center;justify-content:center}}
.game{{width:min(100vw,100vh*9/16)!important;height:min(100vh,100vw*16/9);border-radius:0!important;box-shadow:none!important}}
button{{font:inherit;border:0;color:#fff;background:#2f6fde;cursor:pointer}}</style></head>
<body>{game}</body></html>'''
        out = R/'portal_dist'/platform/slug
        out.mkdir(parents=True, exist_ok=True)
        (out/'index.html').write_text(doc, encoding='utf-8')
        with zipfile.ZipFile(out.parent/f'{slug}.zip', 'w', zipfile.ZIP_DEFLATED) as z:
            z.write(out/'index.html', 'index.html')
        print('built', out/'index.html')

if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else 'crazygames')
