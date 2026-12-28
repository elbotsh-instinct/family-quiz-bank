# Running the gate

    bash gate.sh            # or: ./gate.sh, if the file kept its executable bit
    bash check.sh           # one command for every release check, FQ_ONLY="t63 t66" for part of it

## Do not depend on the executable bit

A tree restored from the backup branch comes back with every file mode 644, because the publisher writes through
the web editor and cannot carry modes. The scripts therefore call each other through the interpreter (`bash
./check.sh`), never by executing the file, and the gate runs on a fresh restore with no chmod at all.

This matters because the failure reads as a broken app: the first gate run on a restored tree reported every
group FAILED, and the prepare step said `timeout: failed to run command './check.sh': Permission denied`. Nothing
was wrong with the tests. If a script ever needs to be run by hand, say `bash <script>`, not `./<script>`.

## What the gate proves

`gate.sh` runs the prepare step once (build, bank pin, both validators, static checks, release build), then every
test check.sh knows about, one per check.sh call, and prints one verdict: the groups that ran, the groups that
passed, the groups that failed, and the tests that never reported PASS. A test that never printed PASS counts as
never run, and the gate exits non-zero unless every test in check.sh reported PASS.

It resumes: a group that already passed against the same tree is skipped, and any change to the tree (a commit, an
uncommitted edit, a different bank) wipes the recorded results, so a stale pass can never be reused.

## A landing check compares the artefact against the version it claims, not only against itself

The build number is not a label. It is the cache key: `sw.js` derives its cache name from `APP_BUILD`, and an
installed client only fetches new files when that name changes. A second build shipped under the number already
served does not reach anyone - the service worker keeps answering from its cache - while every instrument we have
says the new build is live.

It nearly happened on 1106. The branch changed CSS and JS, built clean, and passed the gate 99 of 99, and it still
carried `APP_BUILD=1105` because the bump was never made. A clean-worktree rebuild matched the committed
`index.html` byte for byte, so the tree was consistent - and the five-number read-back would have agreed with the
stale page, because the stale page also said 1105. Everything green, nobody refreshed.

So before any push to `main`, check all of these, and stop the push if any one of them fails:

- the committed `APP_BUILD` in `src/js/17-app-update.js`, `sw.js`'s `BUILD`, and `version.json`'s `build` are all
  the same number, and that number is the build being landed;
- that number is greater than the build the site is serving right now (`version.json` on the live site);
- the committed `index.html` matches a rebuild from the same commit (`md5sum`), which proves the tree is consistent;
- after the push, the served `index.html`, `sw.js` and `version.json` all report the new number, read separately with
  a cache-busting query, and the served `index.html` md5 equals the local rebuild's.

The md5 check alone proves the tree is consistent. It does not prove the build reaches anyone. The number is the
part that does that, which is why it is a check and not a habit.
