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
