// Plays a round of the game from the bundled assets with the network switched off.
//
// This is the acceptance test for the Android app's offline promise: the page, the
// images and the question bank all come from the bundle, and nothing is fetched.
// It drives the real UI (أسئلة جاهزة -> اختار الكل -> التالي -> ابدأ المسابقة, then a
// board cell, the reveal button, صح / غلط), not the game's internal functions, so a
// dead button fails the test.
//
// Usage: node tests/app-offline.js [bundleDir]
//   bundleDir defaults to app-web/ in the repo root.
const { launch } = require('./cdp.js');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SRC = process.argv[2] || path.join(__dirname, '..', 'app-web');
const SHOTS = process.env.FQ_SHOTS || path.join(os.tmpdir(), 'app-offline-shots');

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
    if (cond) { pass++; console.log('PASS ' + name + (extra ? ' :: ' + extra : '')); }
    else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    if (!fs.existsSync(path.join(SRC, 'index.html'))) {
        console.log('FAIL bundle: no index.html in ' + SRC);
        process.exit(1);
    }
    const index = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
    const build = (/const APP_BUILD=(\d+)/.exec(index) || [])[1];
    const ver = (/const VER='([^']+)'/.exec(index) || [])[1];
    console.log(`BUNDLE ${SRC} build ${build} (${ver})`);
    ok('bundle carries the embedded bank', index.includes('id="bbemb"'));

    const b = await launch(1024, 1200, path.join(SRC, 'index.html'));
    const { send, ev, shot, close } = b;
    const tap = async (re, wait) => {
        const r = await ev(`(()=>{const bs=[...document.querySelectorAll('button')].filter(b=>b.offsetParent);
            const t=bs.find(b=>${re}.test(b.innerText||''));if(!t)return '';t.click();return (t.innerText||'').trim().slice(0,24)})()`);
        await sleep(wait || 700);
        return r;
    };
    try {
        // The page loads from disk, the way the app loads it from the APK. Offline mode is
        // switched on before the page runs, so every request it makes has no network behind it.
        await send('Network.enable');
        await send('Network.emulateNetworkConditions', {
            offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
        });
        // A device that has never played: no saved bank, no saved anything.
        await ev('localStorage.clear()').catch(() => {});
        await send('Page.reload', { ignoreCache: true });
        await sleep(1500);
        for (let i = 0; i < 60; i++) {
            const ready = await ev("document.readyState==='complete'&&typeof BB!=='undefined'&&typeof S!=='undefined'&&!!document.querySelector('button')").catch(() => false);
            if (ready) break;
            await sleep(250);
        }

        ok('the browser reports no network', await ev('navigator.onLine===false'));
        const netProbe = await ev(`(async()=>{try{const c=new AbortController();const t=setTimeout(()=>c.abort(),8000);
            const r=await fetch('https://raw.githubusercontent.com/elbotsh-instinct/family-quiz-bank/main/bank.json?v=probe',{cache:'no-store',signal:c.signal});
            clearTimeout(t);return 'answered '+r.status}catch(e){return 'failed '+((e&&e.name)||e)}})()`);
        ok('a network request from the page fails', String(netProbe).startsWith('failed'), String(netProbe));

        const bank = JSON.parse(await ev(`JSON.stringify({src:BB.src,cats:(BB.snap&&BB.snap.cats||[]).length,
            items:(BB.snap&&BB.snap.cats||[]).reduce((n,c)=>n+(c.easy||[]).length+(c.medium||[]).length+(c.hard||[]).length,0)})`));
        ok('first run offline takes the bank from the bundle', bank.src === 'builtin', JSON.stringify(bank));
        ok('the bundle carries the whole bank', bank.cats === 17 && bank.items >= 5000, `${bank.cats} categories, ${bank.items} questions`);

        // The real start path, as a person walks it.
        const s1 = await tap('/أسئلة جاهزة/', 800);
        const s2 = await tap('/اختار الكل/', 800);
        const s3 = await tap('/^التالي/', 800);
        const s4 = await tap('/ابدأ المسابقة/', 900);
        const s5 = await tap('/ابدأ برضه/', 1000);
        console.log('START ' + JSON.stringify([s1, s2, s3, s4, s5]));

        const view0 = await ev(`document.documentElement.getAttribute('data-view')`);
        ok('the board opened', view0 === 'board', String(view0));
        await shot(path.join(SHOTS, 'board.png'));

        const MAXQ = +(process.env.FQ_MAXQ || 8);
        let answered = 0, revealed = 0, marked = 0, guard = 0;
        const log = [];
        while (guard++ < 60 && answered < MAXQ) {
            const state = JSON.parse(await ev(`JSON.stringify({view:document.documentElement.getAttribute('data-view'),
                open:[...document.querySelectorAll('.board button.tile')].filter(e=>!e.disabled&&!e.classList.contains('used')).length})`));
            if (state.view !== 'board') {
                const moved = await tap('/التالي|كمل|تم|رجوع للطاولة/', 600);
                log.push('continue:' + moved);
                if (!moved) { log.push('stuck on ' + state.view); break; }
                continue;
            }
            const clicked = await ev(`(()=>{const c=[...document.querySelectorAll('.board button.tile')].filter(e=>!e.disabled&&!e.classList.contains('used'))[0];
                if(!c)return '';c.click();return (c.textContent||'').trim().slice(0,16)})()`);
            if (!clicked) { log.push('no open cell'); break; }
            await sleep(600);
            const view = await ev(`document.documentElement.getAttribute('data-view')`);
            if (view !== 'q') { log.push('cell did not open a question: ' + view); break; }
            answered++;
            if (answered === 1) await shot(path.join(SHOTS, 'q1.png'));

            // Reveal through the button, then wait for the game to say the answer is up.
            // award() and wrong() are locked until the answer is revealed, so this is the
            // state the round has to reach before it can be scored.
            let revealedNow = false;
            for (let i = 0; i < 3 && !revealedNow; i++) {
                await tap('/اظهر الإجابة|أظهر الإجابة/', 900);
                for (let k = 0; k < 12; k++) {
                    revealedNow = await ev("!!(S.cur&&S.cur.ans)");
                    if (revealedNow) break;
                    await sleep(250);
                }
            }
            if (revealedNow) revealed++;
            if (answered === 1 && revealedNow) await shot(path.join(SHOTS, 'revealed.png'));

            const before = JSON.stringify(await ev('S.score||S.sc||null'));
            const mark = answered % 2 ? 'صح' : 'غلط';
            const mk = await ev(`(()=>{const bs=[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&!x.disabled);
                const b=bs.find(x=>new RegExp('^'+${JSON.stringify(mark)}).test((x.innerText||'').trim()));
                if(!b)return 0;b.click();return 1})()`);
            if (mk) marked++;
            await sleep(900);
            const after = JSON.stringify(await ev('S.score||S.sc||null'));
            log.push(`${mark}:${mk} score ${before}->${after}`);
            // back to the board: whatever the game offers to continue
            for (let i = 0; i < 3; i++) {
                if ((await ev(`document.documentElement.getAttribute('data-view')`)) === 'board') break;
                await tap('/التالي|كمل|تم|رجوع للطاولة|الطاولة/', 700);
            }
        }

        const end = JSON.parse(await ev(`JSON.stringify({view:document.documentElement.getAttribute('data-view'),
            score:JSON.stringify(S.score||S.sc||null),sc:JSON.stringify(S.sc||null)})`));
        console.log('PLAY ' + JSON.stringify({ answered, revealed, marked, log: log.slice(0, 10) }));
        console.log('END ' + JSON.stringify(end));
        await shot(path.join(SHOTS, 'end.png'));

        ok('questions opened offline', answered >= 5, `${answered} questions`);
        ok('every question revealed its answer', revealed === answered, `${revealed}/${answered}`);
        ok('every question was scored صح or غلط', marked === answered, `${marked}/${answered}`);
        ok('the score moved', /[1-9]/.test(end.score || ''), end.score);
        ok('the round reached several questions', answered >= 5, `${answered} questions, ${marked} scored`);
    } catch (e) {
        fail++;
        console.log('FAIL run: ' + ((e && e.message) || e));
    } finally {
        await close();
    }
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})();
