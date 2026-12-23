# Split Point

## What It Is

Split Point is an interactive implementation of the two-party distributed point function (DPF) from Boyle, Gilboa, and Ishai and its application to two-server XOR private information retrieval (PIR). A client splits the function “return 1 only at index α” into two compact keys. Each server expands one key over the public shelf, folds the selected record shares, and returns one answer; XORing the answers recovers `shelf[α]` without either non-colluding server receiving α.

Its Challenge lets students write a short Python program that guesses which of two public targets, 3 or 12, a fresh pair of keys hides. With the key of one server, no program should do better than a fair coin (this rests on AES). With both keys, as when the two servers collude, the program finds the target in every game.

The teaching implementation supports domains from $2^4$ through $2^{16}$. Its pseudorandom generator uses real AES-128-CTR from the [`@noble/ciphers`](https://github.com/paulmillr/noble-ciphers) library — pinned `^2.0.1`, a major version past its latest independent audit ("at version 1.0.0, in Sep 2024, independently, by [cure53]", scope "everything"), so the release this lab ships is not the audited one. The synchronous library API keeps every tree step inspectable in the browser; it is not simulated math. This is not production cryptography: the TypeScript favors inspection over side-channel resistance, has not received a security audit, and keeps ephemeral keys only in browser memory.

## Exhibits

1. **Tree Microscope** — step two real DPF evaluations level by level, inspect their seed/control state, and XOR the leaf rows into one lit point at α. The headline verdict reports the index the two shares actually reconstruct, read back from `EvalAll`, not the index the slider asked for.
2. **Private Shelf** — generate two fresh keys, have two independent server functions scan 65,536 deterministic 16-byte records, and compare the reconstructed record with `shelf[α]`. An empty record index is refused; entering 0 requests the first record. Each server tile reports its own party, its key length, and how many of the 65,536 records its share actually selected into the fold.
3. **Query Scale** — compare one measured serialized DPF key with the full-domain Chor XOR query and verify that the displayed key parts sum to the measured total.
4. **Collusion** — deliberately give both keys to one server and watch α become visible inside that server’s view. With one key, the panel reports how many leaves its share lights. Even when only one leaf is lit, its position can differ from α. The two leaf rows together reconstruct α. The server receipts check the count of selected records against the fold.
5. **Tampering** — flip one bit in a server answer. Every privacy condition still passes, but the client retrieves the wrong record because this PIR does not authenticate answers. The page names the damage from that run: how many bytes of the record differ, and that reconstruction raised nothing.
6. **Challenge** — write `def adversary(oracle) -> int:` in Python. First guess the target from one server’s key and share, then find it from both keys, as colluding servers could.

Every verdict the page renders carries a `data-verdict` marker and turns on a value the page computed, and every number it renders **in a result region** carries a `data-claim` marker with the measurement behind the words in `data-value`. One figure sits outside that rule on purpose: the elapsed time in `#fetch-status`, which reports how long this device took rather than anything the protocol determines, and which `verdict-scan.ts` excludes by scanning result regions rather than status prose. The scope is written into the checker, not assumed. None of the marked claims is a fixed string, and the key-size meter states the parts it measured for the domain actually selected, not the default one.

## When to Use It

Use a DPF when two non-colluding parties need compact additive or XOR shares of a point function, including two-server PIR and some private measurement protocols. The construction trades communication for server work: each server still evaluates over the full domain.

Do **not** use this demo as a cryptographic library or deploy this exact PIR where servers may collude. Answer integrity requires a separate protocol. Verifiable FSS checks that client-provided shares represent an allowed function. The ordinary server returns the configured record width, while the generic XOR helper accepts any equal nonzero lengths. It also does not implement multi-point, interval, comparison, incremental, verifiable, batched, single-server, or three-party FSS/PIR.

## Live Demo

[Open Split Point on GitHub Pages](https://systemslibrarian.github.io/crypto-lab-split-point/).

Move α and regenerate the two trees, step backward through their expansion, fetch a record from the full 65,536-record shelf, compare key sizes, and turn on the collusion or tamper fixtures.

## What Can Go Wrong

- **Server collusion:** the DPF security definition hides α from a server holding one key. The lit count illustrates one expanded share. Both keys together reconstruct the point function and reveal α.
- **Malicious answers:** a server can corrupt the record without triggering a protocol failure. The page’s `shelf[α]` comparison is an external teaching oracle, not a PIR authentication mechanism, and it reports the corrupted byte count from the run that produced it.
- **Malformed inputs:** out-of-domain α, invalid in-memory or serialized key fields, a shelf with the wrong shape, and mismatched server-answer lengths are rejected with named causes rather than coerced into a different key.
- **Implementation leakage:** this inspectable TypeScript does not claim constant-time execution or side-channel resistance.
- **Work remains linear:** compact queries do not make the server scan sublinear; both servers evaluate the entire shelf.

## Real-World Usage

Distributed point functions are a compact foundation for two-server PIR and function secret sharing. The line of work starts with Gilboa and Ishai’s DPF formulation and PIR application, continues through Boyle, Gilboa, and Ishai’s FSS constructions and improved early-termination DPF, and appears as a building block in private telemetry and measurement systems. The VDAF draft’s incremental DPF is a different construction and is not implemented here.

## Primary Sources

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Exhibit 1 — Tree Microscope, Exhibit 3 — Query Scale, Exhibit 4 — Trust Boundary, Challenge.** Elette Boyle, Niv Gilboa and Yuval Ishai, “Function Secret Sharing,” Proceedings of the 2016 ACM SIGSAC Conference on Computer and Communications Security, 2016, pp. 1292–1303. [doi:10.1145/2976749.2978429](https://doi.org/10.1145/2976749.2978429). Exhibit 1 — Tree Microscope: The optimized tree construction explains the seed correction, control bits and full-domain evaluation shown here. Exhibit 3 — Query Scale: The optimized construction and full-domain evaluation distinction explain compact query keys alongside linear server work. Exhibit 4 — Trust Boundary: The verifiable-key discussion checks whether client keys encode an allowed function; it does not authenticate a server answer. Challenge: One key alone hides the point function, and the outputs of the two keys add up to it. The construction is built from a pseudorandom generator (here AES), so the hiding rests on AES.
- **Exhibit 2 — Private Shelf, Exhibit 4 — Trust Boundary, Challenge.** Niv Gilboa and Yuval Ishai, “Distributed Point Functions and Their Applications,” Lecture Notes in Computer Science, 2014, pp. 640–658. [doi:10.1007/978-3-642-55220-5_35](https://doi.org/10.1007/978-3-642-55220-5_35). Exhibit 2 — Private Shelf: The DPF definition and two-server PIR reduction explain why each server can fold its own share without receiving the target index. Exhibit 4 — Trust Boundary: The privacy definition is explicitly a one-key view, so giving one server both keys leaves that model. Challenge: The first definition of a DPF and its use for two-server PIR: why one server’s key should not show the index.
- **Exhibit 1 — Tree Microscope, Challenge.** Elette Boyle, Niv Gilboa and Yuval Ishai, “Function Secret Sharing,” Lecture Notes in Computer Science, 2015, pp. 337–367. [doi:10.1007/978-3-662-46803-6_12](https://doi.org/10.1007/978-3-662-46803-6_12). Exhibit 1 — Tree Microscope: Algorithms one and two give the earlier tree-construction lineage and the formal function-sharing syntax. Challenge: Its security game: two functions are chosen, and the adversary must tell which one a key was made for. The first exercise plays this game with targets 3 and 12.
- **Exhibit 2 — Private Shelf, Exhibit 3 — Query Scale.** B. Chor, O. Goldreich, E. Kushilevitz and M. Sudan, “Private information retrieval,” Proceedings of IEEE 36th Annual Foundations of Computer Science, 1995, pp. 41–50. [doi:10.1109/SFCS.1995.492461](https://doi.org/10.1109/SFCS.1995.492461). Exhibit 2 — Private Shelf: The basic two-database protocol supplies the full-length random-subset XOR baseline used by this comparison. Exhibit 3 — Query Scale: The basic protocol gives one query bit per database position for each server before later communication improvements.
- **Exhibit 2 — Private Shelf, Exhibit 4 — Trust Boundary.** Ian Goldberg, “Improving the Robustness of Private Information Retrieval,” 2007 IEEE Symposium on Security and Privacy (SP ’07), 2007, pp. 131–148. [doi:10.1109/sp.2007.23](https://doi.org/10.1109/sp.2007.23). Exhibit 2 — Private Shelf: Its Byzantine-robust PIR protocol lets the user still compute the correct result when some of the responding servers return incorrect information; the tamper toggle here shows a two-server scheme with no such protection. Exhibit 4 — Trust Boundary: The same protocol keeps the query information-theoretically private against coalitions of up to all but one of the responding servers, and an extension keeps computational protection even if all of them collude, whereas one server holding both keys here sees α.
- **Exhibit 2 — Private Shelf.** Bar Alon and Amos Beimel, “On the Definition of Malicious Private Information Retrieval,” 6th Conference on Information-Theoretic Cryptography (ITC 2025), LIPIcs vol. 343, 2025, pp. 8:1–8:23. [doi:10.4230/lipics.itc.2025.8](https://doi.org/10.4230/lipics.itc.2025.8). Exhibit 2 — Private Shelf: Defines security for multi-server PIR when some servers are malicious and do not follow the protocol, and shows that some PIR protocols with error detection that meet the earlier property-based definition can still be attacked through selective abort. The tampered fetch here has no error detection at all, so the corrupted record comes back without any failure.
- **Exhibit 2 — Private Shelf, Exhibit 3 — Query Scale.** Pranav Shriram Arunachalaramanan, Yue Chen and Ling Ren, “Private Information Retrieval: A Tutorial and Survey,” Proceedings of the IEEE, vol. 114, no. 6, 2026, pp. 809–835. [doi:10.1109/jproc.2026.3716615](https://doi.org/10.1109/jproc.2026.3716615). Exhibit 2 — Private Shelf: A tutorial for readers new to PIR that describes schemes with information-theoretic or computational security, with a single server or with several non-colluding servers, the setting of this lab. Exhibit 3 — Query Scale: It characterizes the concrete efficiency of the main PIR design paradigms and gives guidance on choosing one in practice, beyond the two query sizes compared here.

<!-- END GENERATED FURTHER READING -->

The list lives in `src/reading.json` and is written here and into the page by `npm run reading:write`; `docs/doi-verification.json` holds one bibliographic record per DOI.

**Sources reviewed 15 November and rechecked 12 December 2026:** every paper above was read in the Crypto Papers library, and each DOI’s title, authors, venue and pages were checked against Crossref. The first two historical DOI repairs remain in place — both had pointed at a different chapter of the right proceedings volume (`…55220-5_26` opens Durvaux, Standaert & Veyrat-Charvillon, “How to Certify the Leakage of a Chip?”, and `…46803-6_20` opens Chen, Gay & Wee, “Improved Dual System ABE in Prime-Order Groups via Predicate Encodings”). The CCS citation uses Crossref’s published title while the library copy is the saved 2018 full version titled “Function Secret Sharing: Improvements and Extensions.”

## How to Run Locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Vite prints the local development URL. To exercise the production artifact and all gates:

```bash
npm test
npm run build
npx playwright install --with-deps chromium
npm run test:a11y
```

The Challenge lazy-loads shared component release `2026.12.10.1` from immutable commit `b70969fc88ded0ca8c983a9d1874f720072fbbd8` and self-hosted Pyodide `314.0.8` only on the first Run. The dependency-free `python/` kit plays the same games at home (Python 3.10 or newer): `run_game.py` runs the student’s program in a separate process, and every game makes fresh keys with `labkit/dpf.py`, the lab’s DPF with the same AES-128-CTR steps, written in plain Python for this classroom game only. The kit also holds the starters, the worked programs, the shared helpers, fixtures and tests; `python/README.md` explains it.

## Related Demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Shelf Oracle](https://systemslibrarian.github.io/crypto-lab-shelf-oracle/)
- [Oblivious Shelf](https://systemslibrarian.github.io/crypto-lab-oblivious-shelf/)
- [Patron Shield](https://systemslibrarian.github.io/crypto-lab-patron-shield/)

<!-- END GENERATED RELATED DEMOS -->

## Build & Verify

The repository has **51 Vitest unit/property tests, 19 Python-kit tests and 36 Playwright browser/accessibility tests**, plus nine build-enforced maintenance checks and 21 Tier A Challenge source mutations. Unit tests cover every supported domain size with a rejection-sampled α that is uniform for any bound rather than only for the divisors of its draw width, independent point-vector reconstruction, single-point versus full-domain evaluation, strict serialization, rejection of malformed in-memory keys, server API isolation, progressive and synchronous PIR reconstruction, the measured fold count each server's own share produces, the single-key view, record widths beyond one AES block, malformed inputs, collusion, answer tampering, the Challenge oracle contract and the shared reading data. Browser tests also prove completed and in-flight evidence is retired when any controlling input changes. Current measured core coverage is 96.69% statements, 98.26% lines, 98.07% functions, and 93.33% branches.

There are **0 published known-answer tests** for this exact randomized BGI tree-DPF variant: a search of the primary paper and appendices found proofs and algorithms but no fixed seed/key/output vectors. No vectors were invented. Correctness instead uses randomized properties at every supported domain size plus an independent naive point vector compared leaf by leaf. The Python kit’s `vectors.json` is explicitly an oracle-adapter fixture; it pins the cross-runtime schema and point-vector relation, not a cryptographic KAT. Its `dpf-keys.json` holds two real key pairs made from fixed seeds with the `cryptography` package and a separate program (computed, not published); the TypeScript tests and the kit’s plain-Python DPF both reproduce them, and the kit’s AES is checked against the published FIPS 197 and NIST SP 800-38A vectors.

The Playwright suite builds before serving and checks the production bundle on the fleet-unique port `4698`. It includes rendered mathematical claims, honest/tampered/colluding flows, retirement and no-op behavior, `[hidden]` containment, desktop/mobile reflow, axe WCAG 2.1 A/AA, arithmetic text contrast, and per-side non-text control contrast.

A separate **verdict coverage** gate walks the page through every state that can render an outcome and derives coverage from the DOM rather than from a list. The walk visits every option of every control that changes what renders — each control on its own, never the cross-product — because that walk is the denominator both coverage rules and both stray scans enumerate over: anything reachable only at a setting it never visits is outside the set they judge.

It fails when a `data-verdict` verdict or a `data-claim` measurement has no mutation recorded in `e2e/verdict-mutations.json`, when a registered mutation names a marker the page never renders, when a marker renders without a status or without a numeric value, and when verdict wording, verdict styling or a rendered measurement appears outside a marker — the raw banner, or the stray number, a careless builder adds later. It injects both and asserts the scans catch them, so neither scan can pass by being blind.

Every recorded mutation must also be killed through `expectVerdict`/`expectClaim`, and that is asserted over the run rather than over the spec's source. Those helpers assert a marker's words, its machine-readable state or value, and its painted plate in one call — the plate **derived** from the asserted outcome, never supplied beside it, because a reader is never shown an alarm outcome on the success plate. Text alone is not an assertion of state: a mutation that pinned the record verdict's plate green while its words read RETRIEVED — AND WRONG used to pass the whole suite.

Each helper appends the `(spec, test, marker)` triple of every call it executes to a run-scoped ledger, cleared once per run, and `e2e/verdict-ledger.spec.ts` reads those back and fails when a record's triple is not among them. It is its own Playwright project with `dependencies:` on the specs that write the ledger, because Playwright runs tests in separate worker processes and a module-level set cannot aggregate across them. `npm run test:verdicts` runs that project, and its dependency with it.

The rule this replaces was a regex over spec source naming a FILE, and a regex over source cannot tell a live assertion from one commented out, from one in an unrelated test elsewhere in the same file, or from one handed the page's own values. All three shipped a live mutation green here. Each record therefore also declares the outcome and one text fragment its killing assertion must require, which is what an expectation lifted out of the marker it judges fails against: on an unmutated tree a tautological expectation and an honest one are the same values, so only something decided before the run can separate them.

Each entry in that file names a mutation that has been applied and watched to turn its own assertion red, with the unmutated baseline passing in the same run.

That gate is its own job in `deploy.yml` and a required check on `main`, and both `deploy` and `dependabot-auto-merge` declare `needs: [build, verdict-coverage]`, so nothing ships past it. GitHub Pages deploys only after the unit, build, browser, and verdict-coverage gates pass.

## Performance

At $N = 65{,}536$, one serialized key is 290 bytes in this teaching encoding:

$$
17 + 17\log_2 N + 1 = 290\text{ bytes}
$$

The basic Chor XOR baseline sends one bit per record per server. At 65,536 records that is 8,192 bytes per server and 16,384 bytes total in queries. The 16-byte records take 1,048,576 bytes to store. DPF communication grows as $O(\lambda \log N)$ while each server’s `EvalAll` and shelf fold remain $O(N)$. Exact browser timing depends on the device and is reported after every fetch rather than presented as a benchmark.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
