"""Generates the Tidewell images with Gemini 3 Pro Image through treg. Idempotent: skips files that exist.
Base shots first (in parallel), then shots that use another image as their reference."""
import json, os, re, subprocess, sys, concurrent.futures as cf
sys.path.insert(0, os.path.dirname(__file__))
from catalog import PRODUCTS

# Full-size originals; git ignores this folder. web.sh makes the 1600 px copies in ../images
OUT = os.path.join(os.path.dirname(__file__), '..', 'originals')
LOG = os.path.join(OUT, 'generate.log')
os.makedirs(OUT, exist_ok=True)
hosted = {}


def log(msg):
    print(msg, flush=True)
    with open(LOG, 'a') as f:
        f.write(msg + '\n')


def path(name):
    return os.path.join(OUT, name + '.jpg')


def host(name):
    if name not in hosted:
        out = subprocess.run(['treg', 'host', path(name)], capture_output=True, text=True).stdout + ''
        hosted[name] = re.search(r'https://\S+', out).group(0)
    return hosted[name]


def generate(img):
    name = img['file']
    if os.path.exists(path(name)):
        return name, 'exists', 0
    body = {'model': 'gemini-3-pro-image-preview', 'prompt': img['prompt'], 'size': '4:5', 'resolution': '2K'}
    if img.get('ref'):
        body['image_urls'] = [host(img['ref'])]
    r = subprocess.run(['treg', '--json', 'call', 'reapi.image-gen.gemini-3-pro-image', '--method', 'POST',
                        '--data', json.dumps(body), '--await', '--timeout', '900'], capture_output=True, text=True)
    try:
        res = json.loads(r.stdout)
        url = res['output']['image_urls'][0]
    except Exception:  # noqa: BLE001 - generation failed; failed tasks are refunded
        log(f'gen-failed {name}: {r.stdout[-200:]} {r.stderr[-200:]}')
        return name, 'failed', 0
    # Record the paid result before downloading, so a download problem never costs a second generation
    with open(os.path.join(OUT, 'urls.txt'), 'a') as f:
        f.write(f'{name} {url}\n')
    for _ in range(3):
        if subprocess.run(['curl', '-sfL', '-o', path(name), url]).returncode == 0 and os.path.getsize(path(name)) > 10000:
            return name, 'ok', res.get('usage', {}).get('credits', 0)
    log(f'download-failed {name}: {url}')
    return name, 'dl-failed', res.get('usage', {}).get('credits', 0)


def main():
    imgs = [i for p in PRODUCTS for i in p['images']]
    base = [i for i in imgs if not i.get('ref')]
    refs = [i for i in imgs if i.get('ref')]
    log(f'images: {len(imgs)} (base {len(base)}, from a reference {len(refs)})')
    credits = 0
    for group in (base, refs):
        with cf.ThreadPoolExecutor(6) as ex:
            for name, status, c in ex.map(generate, group):
                credits += c
                log(f'{status:7} {name}')
    log(f'done; credits used this run: {credits} (about ${credits * 0.0012:.2f})')


if __name__ == '__main__':
    main()
