#!/usr/bin/env python3
"""Run a command as a child subreaper, so nothing it starts can become an unreaped zombie.

Why this exists: on this box PID 1 does not reap orphans. A test's browser is the parent of its renderers, and when
the test kills the browser group the renderers are orphaned and later exit into a PID 1 that never calls wait: every
test left about 17 of them behind forever, 522 on the box by mid-afternoon, which is what made the gate's preflight
refuse. PR_SET_CHILD_SUBREAPER makes this process the reaper for everything its descendants orphan, so the orphans
come back here instead of to PID 1, and this process waits for them before it exits.

    python3 tests/subreap.py node tests/tNNN.js dist/index.html
"""
import ctypes, os, signal, sys, time

PR_SET_CHILD_SUBREAPER = 36
try:
    ctypes.CDLL("libc.so.6", use_errno=True).prctl(PR_SET_CHILD_SUBREAPER, 1, 0, 0, 0)
except Exception:
    pass  # not fatal: without it we are back to the old behaviour, and the zombies are visible in the count

pid = os.fork()
if pid == 0:
    try:
        os.setpgid(0, 0)
    except Exception:
        pass
    try:
        os.execvp(sys.argv[1], sys.argv[1:])
    finally:
        os._exit(127)

status = 0
try:
    _, status = os.waitpid(pid, 0)
except ChildProcessError:
    pass

# whatever the test left running is ours now: stop the group, then reap everything we adopted
for sig, pause in ((signal.SIGTERM, 0.4), (signal.SIGKILL, 0.2)):
    try:
        os.killpg(pid, sig)
    except ProcessLookupError:
        pass
    time.sleep(pause)

deadline = time.time() + 5.0
while time.time() < deadline:
    try:
        os.waitpid(-1, os.WNOHANG)
    except ChildProcessError:
        break
    time.sleep(0.05)
# a last blocking sweep, bounded: anything still alive gets killed and reaped
while True:
    try:
        wpid, _ = os.waitpid(-1, os.WNOHANG)
    except ChildProcessError:
        break
    if wpid == 0:
        try:
            os.killpg(pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        time.sleep(0.1)
        try:
            os.waitpid(-1, 0)
        except ChildProcessError:
            break

if os.WIFSIGNALED(status):
    sys.exit(128 + os.WTERMSIG(status))
sys.exit(os.WEXITSTATUS(status))
