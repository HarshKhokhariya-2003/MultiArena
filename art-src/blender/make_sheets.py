from PIL import Image
import os
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SP = os.path.join(R, 'multiarena-godot', 'assets', 'sprites')
PV = os.path.join(R, 'art-src', 'previews')
def L(p): return Image.open(os.path.join(SP, p)).convert('RGBA')
def paste(c, im, xy): c.alpha_composite(im, xy)
# pool
c = Image.new('RGBA', (1600, 1100), '#101827')
t = L('pool/table.png'); t = t.resize((540, 1080), Image.LANCZOS); paste(c, t, (10, 10))
names = ['cue_ball'] + ['ball%02d' % i for i in range(1, 16)]
for i, n in enumerate(names):
    paste(c, L('pool/%s.png' % n), (580 + (i % 8) * 128, 20 + (i // 8) * 140))
cue = L('pool/cue_stick.png'); paste(c, cue, (580, 330)); paste(c, L('pool/ball_shadow.png'), (580, 420))
fe = Image.new('RGBA', (1000, 400), '#1F6B4A'); 
for i, n in enumerate(names[:8]):
    paste(fe, L('pool/ball_shadow.png'), (i * 120 - 28, -28)); paste(fe, L('pool/%s.png' % n).resize((96, 96), Image.LANCZOS), (20 + i * 120, 20))
paste(c, fe.crop((0, 0, 1000, 160)), (580, 570))
c.convert('RGB').save(os.path.join(PV, 'pool_sheet.png'))
# pingpong
c = Image.new('RGBA', (1500, 1000), '#101827')
t = L('pingpong/table.png').resize((560, 980), Image.LANCZOS); paste(c, t, (10, 10))
paste(c, L('pingpong/net.png'), (600, 20))
bg = Image.new('RGBA', (900, 430), '#134795'); c.alpha_composite(bg, (600, 140))
x = 620
for n in ['paddle_shadow', 'paddle_red', 'paddle_blue']:
    paste(c, L('pingpong/%s.png' % n), (x, 150)); x += 270
for n, xx in [('ball_shadow', 1440), ('ball_white', 1440), ('ball_orange', 1440)]:
    pass
y = 150
for n in ['ball_shadow', 'ball_white', 'ball_orange']:
    paste(c, L('pingpong/%s.png' % n), (1430 - 96 if False else 1400, y)); y += 110
# in-context composition on table
t2 = L('pingpong/table.png').resize((512, 896), Image.LANCZOS)
comp = Image.new('RGBA', (900, 400), (0, 0, 0, 0))
c2 = t2.crop((0, 300, 512, 600)).copy()
paste(c, c2, (600, 600))
netc = L('pingpong/net.png').resize((512, 48), Image.LANCZOS); paste(c, netc, (600, 600 + 150 - 24))
paste(c, L('pingpong/paddle_shadow.png').resize((128, 192), Image.LANCZOS), (730 + 8, 600 + 120))
paste(c, L('pingpong/paddle_red.png').resize((128, 192), Image.LANCZOS), (730, 600 + 108))
paste(c, L('pingpong/ball_shadow.png').resize((72, 72), Image.LANCZOS), (932, 600 + 32))
paste(c, L('pingpong/ball_white.png').resize((48, 48), Image.LANCZOS), (944, 600 + 44))
c.convert('RGB').save(os.path.join(PV, 'pingpong_sheet.png'))
