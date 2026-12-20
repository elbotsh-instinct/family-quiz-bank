#!/usr/bin/env python3
"""Check the content pack as a chain, not as three files.

A phone trusts `content.json`: it reads the version, the byte count and the sha256
there, downloads the zip the manifest names, and refuses anything that does not
match. So a publish is only safe if the manifest, the bytes it describes and the
bank inside those bytes all agree, and if the zip carries the image tree the page
serves. This script checks exactly that, from the manifest outward:

  1. the manifest parses and carries a version, an https url, a 64-hex sha256 and
     a positive byte count;
  2. the zip it names is exactly the size it claims and hashes to the sha256 it
     claims;
  3. the zip is intact, carries bank.json at its root, and that bank carries the
     manifest's version;
  4. the image tree and the zip carry the same files, with the same bytes, in both
     directions;
  5. when the tree's own bank is the same version as the manifest, the packed bank
     is byte-identical to it, so the page and the phone play the same questions.

Modes:
  python3 pack_check.py                     the manifest and the zip in this tree
  python3 pack_check.py --tree /tmp/tree    compare against a tree somewhere else
  python3 pack_check.py --remote            fetch the zip from the url the manifest names
  python3 pack_check.py --site              fetch the manifest itself from the site,
                                            then the zip it names: the copy a phone reads

Every failure names what disagreed and prints the numbers it compared, so the
report says which link in the chain broke rather than that something is wrong.
Exit 0 when every check passes, 1 when any fails.
"""
import argparse
import hashlib
import json
import os
import sys
import urllib.request
import zipfile

SITE = 'https://elbotsh-instinct.github.io/family-quiz-bank'
VERSION_SHAPE = __import__('re').compile(r'^v\d+[a-z]?$')


class Failed(Exception):
    pass


def sha256_bytes(data):
    return hashlib.sha256(data).hexdigest()


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def get(url, timeout=120):
    req = urllib.request.Request(url, headers={'User-Agent': 'pack-check/1'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        if r.status != 200:
            raise Failed('GET %s answered %s' % (url, r.status))
        return r.read()


def load_manifest(args):
    if args.site:
        raw = get('%s/content.json?cb=%d' % (SITE, os.getpid()))
        origin = '%s/content.json' % SITE
        text = raw.decode('utf-8')
    else:
        path = args.manifest
        if not os.path.isfile(path):
            raise Failed('no manifest at %s' % path)
        origin = path
        text = open(path, encoding='utf-8').read()
    try:
        m = json.loads(text)
    except ValueError as e:
        raise Failed('%s is not valid json: %s' % (origin, e))
    if not isinstance(m, dict):
        raise Failed('%s is not an object' % origin)
    version = m.get('version')
    if not isinstance(version, str) or not VERSION_SHAPE.match(version.strip()):
        raise Failed('%s version %r is not v<digits>' % (origin, version))
    arch = m.get('archive')
    if not isinstance(arch, dict):
        raise Failed('%s has no archive object' % origin)
    url, sha, size = arch.get('url'), arch.get('sha256'), arch.get('bytes')
    if not isinstance(url, str) or not url.startswith('https://'):
        raise Failed('%s archive url %r is not https' % (origin, url))
    if not isinstance(sha, str) or len(sha) != 64 or any(c not in '0123456789abcdef' for c in sha):
        raise Failed('%s archive sha256 %r is not 64 lowercase hex characters' % (origin, sha))
    if not isinstance(size, int) or size <= 0:
        raise Failed('%s archive bytes %r is not a positive whole number' % (origin, size))
    print('PASS  manifest %s: version %s, %s bytes, sha256 %s' % (origin, version.strip(), size, sha[:12] + '…'))
    return {'version': version.strip(), 'url': url, 'sha256': sha, 'bytes': size, 'origin': origin}


def resolve_zip(man, args):
    """The zip to read: fetched when asked, otherwise the file beside the manifest."""
    if args.remote or args.site:
        # A missing asset is the failure this mode exists to catch, so it has to come back as a named FAIL rather
        # than as a traceback: the manifest naming a 404 is the one outcome that breaks every phone's download.
        try:
            data = get('%s?cb=%d' % (man['url'], os.getpid()))
        except Exception as e:
            raise Failed('could not fetch the zip the manifest names (%s): %s' % (man['url'], e))
        print('PASS  fetched %s (%d bytes)' % (man['url'], len(data)))
        return data, man['url']
    if args.zip:
        path = args.zip
    else:
        base = os.path.basename(man['url'].split('?')[0])
        path = os.path.join(os.path.dirname(os.path.abspath(args.manifest)), base)
    if not os.path.isfile(path):
        raise Failed('the zip the manifest names is not in the tree: %s' % path)
    with open(path, 'rb') as f:
        return f.read(), path


def check_zip_bytes(man, data, where):
    if len(data) != man['bytes']:
        raise Failed('%s is %d bytes, the manifest claims %d' % (where, len(data), man['bytes']))
    digest = sha256_bytes(data)
    if digest != man['sha256']:
        raise Failed('%s hashes to %s, the manifest claims %s' % (where, digest, man['sha256']))
    print('PASS  zip %s: %d bytes, sha256 %s, both as the manifest claims'
          % (where, len(data), digest[:12] + '…'))


def check_zip_inside(man, data, tmp_zip):
    """Intact, bank at the root carrying the manifest's version, images present."""
    with open(tmp_zip, 'wb') as f:
        f.write(data)
    try:
        z = zipfile.ZipFile(tmp_zip)
    except zipfile.BadZipFile as e:
        raise Failed('%s is not a readable zip: %s' % (tmp_zip, e))
    bad = z.testzip()
    if bad:
        raise Failed('the zip has a corrupt entry: %s' % bad)
    names = [n for n in z.namelist() if not n.endswith('/')]
    if 'bank.json' not in names:
        raise Failed('the zip carries no bank.json at its root')
    images = [n for n in names if n.startswith('img/')]
    if not images:
        raise Failed('the zip carries no images under img/')
    bank_bytes = z.read('bank.json')
    try:
        bank = json.loads(bank_bytes.decode('utf-8'))
    except ValueError as e:
        raise Failed('the packed bank.json is not valid json: %s' % e)
    inside = str(bank.get('version', '')).strip()
    if inside != man['version']:
        raise Failed('the manifest says %s and the bank inside the zip says %r' % (man['version'], inside))
    print('PASS  zip intact: %d files, %d images, bank inside says %s'
          % (len(names), len(images), inside))
    return z, names, bank_bytes


def check_tree(z, names, bank_bytes, man, tree):
    """The image tree and the zip agree in both directions, with the same bytes."""
    img_root = os.path.join(tree, 'img')
    if not os.path.isdir(img_root):
        print('NOTE  no img/ tree at %s, so the tree comparison was skipped' % tree)
        return
    in_tree = set()
    for root, dirs, files in os.walk(img_root):
        dirs.sort()
        for name in sorted(files):
            if name == '.DS_Store':
                continue
            in_tree.add(os.path.relpath(os.path.join(root, name), tree).replace(os.sep, '/'))
    in_zip = set(n for n in names if n.startswith('img/'))
    missing = sorted(in_tree - in_zip)
    extra = sorted(in_zip - in_tree)
    if missing:
        raise Failed('%d image(s) in the tree are not in the zip, first: %s' % (len(missing), missing[:5]))
    if extra:
        raise Failed('%d zip entr(ies) are not in the tree, first: %s' % (len(extra), extra[:5]))
    differing = []
    for rel in sorted(in_zip):
        if sha256_bytes(z.read(rel)) != sha256_file(os.path.join(tree, rel)):
            differing.append(rel)
    if differing:
        raise Failed('%d image(s) differ between the tree and the zip, first: %s'
                     % (len(differing), differing[:5]))
    print('PASS  images: %d in the tree, %d in the zip, same names and same bytes both ways'
          % (len(in_tree), len(in_zip)))

    tree_bank = os.path.join(tree, 'bank.json')
    if not os.path.isfile(tree_bank):
        print('NOTE  no bank.json at %s, so the packed bank was not compared with the tree' % tree)
        return
    tree_version = ''
    try:
        tree_version = str(json.load(open(tree_bank, encoding='utf-8')).get('version', '')).strip()
    except ValueError:
        pass
    if tree_version != man['version']:
        print('NOTE  the tree bank is %r and the pack is %s, so the packed bank is not expected to '
              'match the tree (this is what a rollback pack looks like)' % (tree_version, man['version']))
        return
    if sha256_bytes(bank_bytes) != sha256_file(tree_bank):
        raise Failed('the packed bank is not the tree bank: zip %s, tree %s'
                     % (sha256_bytes(bank_bytes)[:12] + '…', sha256_file(tree_bank)[:12] + '…'))
    print('PASS  the packed bank is the tree bank, byte for byte (%d bytes, sha256 %s)'
          % (len(bank_bytes), sha256_bytes(bank_bytes)[:12] + '…'))


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--manifest', default='content.json', help='manifest to read (default content.json)')
    p.add_argument('--zip', help='the zip to read; default: the file beside the manifest with the url basename')
    p.add_argument('--tree', help='tree holding bank.json and img/; default: the manifest directory')
    p.add_argument('--remote', action='store_true', help='fetch the zip from the url the manifest names')
    p.add_argument('--site', action='store_true',
                   help='fetch the manifest itself from the site, then the zip it names')
    args = p.parse_args()
    tree = args.tree or os.path.dirname(os.path.abspath(args.manifest))
    tmp_zip = os.path.join('/tmp', 'pack-check-%d.zip' % os.getpid())
    try:
        man = load_manifest(args)
        data, where = resolve_zip(man, args)
        check_zip_bytes(man, data, where)
        z, names, bank_bytes = check_zip_inside(man, data, tmp_zip)
        if not args.remote and not args.site:
            check_tree(z, names, bank_bytes, man, tree)
        else:
            print('NOTE  a fetched zip is not compared with a local tree, by design')
    except Failed as e:
        print('FAIL  %s' % e)
        print('CONTENT PACK FAILED')
        return 1
    finally:
        try:
            os.remove(tmp_zip)
        except OSError:
            pass
    print('CONTENT PACK OK')
    return 0


if __name__ == '__main__':
    sys.exit(main())
