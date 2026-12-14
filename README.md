# Shipment tracking proof of concept
Run: `npm start`, then open http://localhost:3000. Test: `npm test`. Needs Node 18+, no installs.

## 1. Approach
**Understanding.** References already captured from documents must be tracked across LSPs, and users must know how far to trust each answer.

**Questions.** Which 27 LSPs, and what share of volume does each carry? Which offer APIs or written permission for automated access? How fresh must data be? Who acts on exceptions?

**Assumptions.** Provider and reference are known. 24 hours counts as stale (should vary by transport mode).

**Solution.** One adapter per provider behind a common interface; a core that validates, retries, times out and labels results VERIFIED, STALE, UNVERIFIED or UNAVAILABLE; a log of every check with the raw response. Prefer official APIs, then aggregators, then permitted browser automation.

**Trade-offs.** Adapters give control but need upkeep per provider. An aggregator is faster to cover many carriers but costs money and hides the source. Browser automation is flexible but fragile. A file log keeps the demo simple but does not scale.

**Success measures.** Share of shipments with a verified update within the freshness target, accuracy on a manually checked sample, failure rate per provider, time to detect a broken adapter.

## 2. What works
Three simulated providers with different raw formats, AWB and container check digits, 3 attempts with 2s timeout, last known result on failure, history in history.jsonl, a small web page and 7 tests.

## 3. What remains
No real carrier is called, so real accuracy is untested. Missing: BOL references, authentication, database, scheduled polling, queue and rate limits, backoff, alerts, provider monitoring, AI assistance.

Priority: (1) confirm the highest-volume LSPs and access rights; (2) two real integrations with contract tests; (3) PostgreSQL and a job queue; (4) monitoring and alerts; (5) more providers.

Risks: terms of service, CAPTCHAs, page changes, inconsistent event meanings, rate limits.
