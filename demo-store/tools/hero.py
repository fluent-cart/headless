"""Generates the three wide home-page hero images (16:9) into public/hero. Idempotent."""
import json, os, subprocess
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'hero')
STYLE = ('Editorial lifestyle photograph for a coastal slow-living brand. Soft natural morning light, warm muted colour grade '
         'with sand, sea-green and terracotta tones, subtle film grain, calm and airy, generous negative space on the left for text. '
         'Photorealistic. No text, no logos, no faces.')
HEROES = {
    'linen-by-the-sea': 'Three linen shirts in sand, sea-glass green and terracotta hanging on a simple wooden rail on a whitewashed terrace, the sea and a pale sky behind, a light breeze moving the fabric. ' + STYLE,
    'slow-morning': 'A wooden table by an open window with a sea view: two hand-thrown glazed stoneware mugs of coffee, a pour-over dripper, a folded linen napkin and a small vase of dried sea lavender. ' + STYLE,
    'beach-day': 'A folded striped Turkish cotton towel with tassels and a canvas tote bag with leather handles resting on pale sand dunes with beach grass, the calm sea in the distance. ' + STYLE,
}
os.makedirs(OUT, exist_ok=True)
for name, prompt in HEROES.items():
    path = os.path.join(OUT, name + '.jpg')
    if os.path.exists(path):
        continue
    body = {'model': 'gemini-3-pro-image-preview', 'prompt': prompt, 'size': '16:9', 'resolution': '2K'}
    r = subprocess.run(['treg', '--json', 'call', 'reapi.image-gen.gemini-3-pro-image', '--method', 'POST', '--data', json.dumps(body), '--await', '--timeout', '900'], capture_output=True, text=True)
    url = json.loads(r.stdout)['output']['image_urls'][0]
    subprocess.run(['curl', '-sfL', '-o', path + '.full', url], check=True)
    subprocess.run(['sips', '-Z', '2000', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', path + '.full', '--out', path], check=True, capture_output=True)
    os.remove(path + '.full')
    print('hero:', name, flush=True)
