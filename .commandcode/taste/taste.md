# Command Code — user taste

## Engineering integrity
- Never masks a failure to get a green report: no skipping/flaky-marking tests, no raising timeouts, no `any`/ts-ignore to silence TypeScript, no audit exceptions or version pinning hacks. Fixes root causes (e.g. real compatibility migrations) instead. Confidence: 0.9
- Judges success by "a genuinely green release, not a green-looking CI report" — treats a superficially passing CI as a failure. Confidence: 0.9

## Release workflow
- Merges or deploys only after the full verification matrix is green (type-check, lint, unit, integration, all E2E shards, security audit), then verifies the resulting production deployment. Confidence: 0.9
- Verifies the actual repo/remote/CI state before changing anything, and distrusts reported counts (cross-checks shard results, fetches remote branch, reads real CI logs). Confidence: 0.85
- Preserves newer changes already on the target branch when integrating; integration branches are additive and reviewed, never force-merged over main. Confidence: 0.8
