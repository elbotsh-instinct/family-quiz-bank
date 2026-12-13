#!/usr/bin/env python3
"""Build the app content pack (content-v<version>.zip) and its content.json manifest.

The manifest's sha256 and byte count are always read back off the zip file on disk.
They are not options: there is no --sha256 and no --bytes, so a hand-typed number has
nowhere to go. The script refuses to write a manifest when the numbers it just read
disagree with the numbers it is about to write.

The version comes from bank.json and nowhere else. The tag is bank-<version>, the asset
is content-<version>.zip, and content.json says {"version", "archive": {url, sha256, bytes}}.

Usage:
  python3 pack_content.py --repo /tmp/fqb --out /downloads          # build the zip + manifest
  python3 pack_content.py --zip /downloads/content-v452.zip         # manifest an existing zip
  python3 pack_content.py --repo /tmp/fqb --out /downloads --verify-upload

Refuses (exit 2) when:
  * bank.json carries no version, or --expect-version disagrees with bank.json
  * that version is already published (live content.json, or --previous-manifest)
  * the zip does not carry bank.json at its root, or carries no images
  * the sha256/bytes read back from the zip differ from what would be written
  * --verify-upload finds the release asset's bytes differ from the local zip
"""
import argparse, hashlib, json, os, sys, urllib.request, zipfile

SITE = 'https://elbotsh-instinct.github.io/family-quiz-bank'
RELEASE = 'https://github.com/elbotsh-instinct/family-quiz-bank/releases/download'
SKIP = ('.DS_Store',)


def die(msg):
    print('FAIL  ' + msg)
    raise SystemExit(2)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def read_version(repo):
    path = os.path.join(repo, 'bank.json')
    if not os.path.isfile(path):
        die('no bank.json in %s' % repo)
    try:
        bank = json.load(open(path, encoding='utf-8'))
    except ValueError as e:
        die('bank.json is not valid json: %s' % e)
    version = bank.get('version')
    if not version or not isinstance(version, str):
        die('bank.json carries no version string; the bank lane owns that field')
    return version, bank


def build_zip(repo, out_zip):
    """bank.json at the root, the whole img/ tree beside it. Deterministic order and stamps."""
    entries = ['bank.json']
    img = os.path.join(repo, 'img')
    if not os.path.isdir(img):
        die('no img/ tree in %s' % repo)
    for root, dirs, files in os.walk(img):
        dirs.sort()
        for name in sorted(files):
            if name in SKIP:
                continue
            full = os.path.join(root, name)
            entries.append(os.path.relpath(full, repo))
    entries = sorted(set(entries))
    images = [e for e in entries if e.startswith('img' + os.sep) or e.startswith('img/')]
    if not images:
        die('img/ tree is empty, refusing to publish a pack with no images')
    with zipfile.ZipFile(out_zip, 'w', zipfile.ZIP_DEFLATED) as z:
        for rel in entries:
            info = zipfile.ZipInfo(rel.replace(os.sep, '/'), date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            with open(os.path.join(repo, rel), 'rb') as f:
                z.writestr(info, f.read())
    return entries


def inspect_zip(path):
    """Re-open the file on disk and read its numbers there, not from the tree that built it."""
    if not os.path.isfile(path):
        die('no zip at %s' % path)
    try:
        z = zipfile.ZipFile(path)
        names = [n for n in z.namelist() if not n.endswith('/')]
        bad = z.testzip()
    except zipfile.BadZipFile as e:
        die('%s is not a readable zip: %s' % (path, e))
    if bad:
        die('%s has a corrupt entry: %s' % (path, bad))
    if 'bank.json' not in names:
        die('%s does not carry bank.json at its root' % path)
    images = [n for n in names if n.startswith('img/')]
    if not images:
        die('%s carries no images under img/' % path)
    bank = json.loads(z.read('bank.json').decode('utf-8'))
    version = bank.get('version')
    if not version:
        die('the packed bank.json carries no version string')
    return {'version': version, 'sha256': sha256_file(path), 'bytes': os.path.getsize(path),
            'files': len(names), 'images': len(images), 'names': names}


def published_version(live=True, previous=None):
    """What the site already offers. A pack published under a version already out there is
    invisible to every phone, and that failure is silent, so it is a refusal."""
    if previous:
        if os.path.isfile(previous):
            try:
                return json.load(open(previous, encoding='utf-8')).get('version')
            except ValueError:
                pass
        return None
    if not live:
        return None
    url = '%s/content.json?cb=%d' % (SITE, os.getpid())
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            if r.status != 200:
                return None
            return json.loads(r.read().decode('utf-8')).get('version')
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        print('note  could not read the live manifest (%s); continuing' % e.code)
        return None
    except Exception as e:
        print('note  could not read the live manifest (%s); continuing' % e)
        return None


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--repo', default='.', help='checkout holding bank.json and img/')
    p.add_argument('--out', default='.', help='directory for content-v<version>.zip and the manifest')
    p.add_argument('--zip', help='manifest this existing zip instead of building one')
    p.add_argument('--manifest', default='content.json', help='manifest path to write')
    p.add_argument('--expect-version', help='refuse unless bank.json says this')
    p.add_argument('--previous-manifest', help='a content.json to compare against instead of the live one')
    p.add_argument('--no-live-check', action='store_true', help='skip the already-published refusal')
    p.add_argument('--verify-upload', action='store_true',
                   help='fetch the release asset and refuse if its bytes differ from the local zip')
    a = p.parse_args()

    if a.zip:
        info = inspect_zip(a.zip)
        zip_path = a.zip
    else:
        version, _ = read_version(a.repo)
        if a.expect_version and a.expect_version != version:
            die('bank.json says %r, you asked for %r' % (version, a.expect_version))
        os.makedirs(a.out, exist_ok=True)
        zip_path = os.path.join(a.out, 'content-%s.zip' % version)
        entries = build_zip(a.repo, zip_path)
        print('built %s from %d files' % (zip_path, len(entries)))
        info = inspect_zip(zip_path)

    version = info['version']
    if a.expect_version and a.expect_version != version:
        die('the zip packs version %r, you asked for %r' % (version, a.expect_version))

    already = published_version(live=not a.no_live_check, previous=a.previous_manifest)
    if already and already == version:
        die('version %r is already published; a second pack under the same version is invisible to phones' % version)

    if a.verify_upload:
        url = '%s/bank-%s/content-%s.zip' % (RELEASE, version, version)
        try:
            with urllib.request.urlopen('%s?cb=%d' % (url, os.getpid()), timeout=120) as r:
                remote = hashlib.sha256(r.read()).hexdigest()
        except Exception as e:
            die('could not fetch %s to verify the upload: %s' % (url, e))
        if remote != info['sha256']:
            die('the uploaded asset hashes to %s, the local zip to %s' % (remote, info['sha256']))
        print('upload verified against %s' % url)

    manifest = {'version': version,
                'archive': {'url': '%s/bank-%s/content-%s.zip' % (RELEASE, version, version),
                            'sha256': info['sha256'],
                            'bytes': info['bytes']}}

    # The numbers in the manifest were read off the zip above. Read them once more from the
    # file on disk and refuse if the file and the manifest would disagree.
    again = inspect_zip(zip_path)
    if again['sha256'] != manifest['archive']['sha256'] or again['bytes'] != manifest['archive']['bytes']:
        die('the zip changed between reading and writing: %s/%s now vs %s/%s in the manifest'
            % (again['sha256'], again['bytes'], manifest['archive']['sha256'], manifest['archive']['bytes']))

    with open(a.manifest, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2, sort_keys=True)
        f.write('\n')

    print('zip      %s' % zip_path)
    print('version  %s' % version)
    print('sha256   %s' % info['sha256'])
    print('bytes    %d' % info['bytes'])
    print('entries  %d files, %d of them images' % (info['files'], info['images']))
    print('manifest %s' % a.manifest)
    print(json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True))


if __name__ == '__main__':
    main()
