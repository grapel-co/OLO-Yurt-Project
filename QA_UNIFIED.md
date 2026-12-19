# Unified OLO journey — local and production QA

Status: DEPLOYED with explicit user authorization. Code release d334b30ffb24135e42329c2ce5932de93690148d at https://oloverceldeploy.vercel.app/ was independently verified after push.

## Production verification
- Exact content hashes matched local root HTML, application JS/CSS, GLB and all six vendored runtime JS files; HTTP 200.
- All six old aliases (/realism, /realism.html, /OLO_Studio, /OLO_Studio.html, /Lab, /Lab/index.html) redirect to `/`, with valid query values preserved.
- Video and GLB byte-range requests returned 206 with the expected bytes.
- Browser video advanced and ended at 10.5 seconds, automatically entering ready live 3D without changing pathname.
- All eight day/night × style combinations, four independent object toggles, three screen modes, three viewpoints and directional look control passed on production.
- Return exterior, direct enter, replay, seeking to 5.2 seconds and video skip passed. At 390px viewport scrollWidth was 390 with 3D controls enabled. No uncaught page errors captured during these interactions.
- A cold first video/model load buffered before playback; it did proceed and complete. Do not promise instant startup on slow connections.
- Browser evidence: olo_unified_live_qa.json in the Hermes browser workspace. Test harness selector/API mistakes were corrected; they were not application failures.

## Artifacts independently checked by parent
- public/index.html, journey.js, journey.css: one shell, exterior → approach → interactive interior.
- GLB binary header/declared length, exact 11 functional group nodes, embedded images, local import-map dependencies, <30MB budget.
- Export: 8,022,448 bytes, 32 material primitives, 114,406 triangles reported by exporter. Parent confirmed the file and structure via check_release.py; actual renderer also draws shadow passes, so renderer call/triangle totals are higher.
- Local pinned Three.js 0.187.0 core/loaders/RoomEnvironment and LICENSE; no runtime external CDN.
- Approach video: 10.5 seconds, 1280x720 H.264, silent, faststart, 8,731,061 bytes after denoise/re-encode.

## Browser tests actually exercised
- Opening photo and direct enter within the same shell.
- Video progressed normally; native seek to 5.2 seconds reached ~5.36; native ended event entered live interior at same pathname `/`, with exactly one header. Model readiness true.
- Return exterior and skip back interior worked.
- Eight day/night × four light-style cases: correct fixture groups/intensities; all eight screenshots had distinct content hashes.
- Independent AC, cabinets, seating and table off/on toggles updated actual group visibility.
- TV/projector/none maintained mutually exclusive display groups.
- Three viewpoints set camera positions. Direction buttons and actual keyboard arrow events changed yaw.
- Actual CDP touch drag changed yaw from 0 to -0.28 and pitch from 0.01 to 0.09.
- At 390px viewport scrollWidth was 390; live canvas and independent controls remained available.
- Blocking the GLB request on the exact browser target produced readiness=fallback, visible error, loaded rendered image, disabled unsupported equipment controls. Unblocking and clicking Retry returned readiness=ready and re-enabled controls.
- 206 Range requests for video beginning, suffix and middle passed; invalid range returned 416. Video was subsequently re-encoded to reduce size; browser playback/seek/end test used that final file.
- Selected-button hover contrast was fixed after review.

## Static checks
`python scripts/check_release.py`: PASS (12 HTML assets, single root/compatibility stubs, video, GLB and 11 groups, local dependencies, 72 retained archive images).
`node --check public/journey.js`: PASS.
`git diff --check` with cr-at-eol, excluding unchanged upstream vendor code: PASS. RoomEnvironment has upstream space-before-tab formatting, preserved as distributed.
A final packaging review caught the generic build/ ignore rule excluding Three.js core modules; explicit vendor exceptions and a --tracked release gate were added before publication.
Vendor dependency checker ignores documentation comments and validates import-map prefixes; initial false-positive test failures were corrected, not waived.

## Evidence
Browser-produced JSON evidence in Hermes browser workspace:
- olo_unified_controls_qa.json
- olo_unified_flow_qa.json
- olo_unified_recovery_qa.json
Local and production reports were copied to `C:\Users\PC\Desktop\OLO_Realism\qa\`, including `olo_unified_live_qa.json`. All four writes were verified. The earlier unattended turn could not copy evidence, but this was completed in the authorized user turn.

## Limits / next release gates
Real-time materials are approximations, not a Cycles bake or photographic fidelity claim. Equipment dimensions and placement are provisional; engineering and accessibility not certified. Exterior tour uses the pre-existing modeled approach and a fade into the new interior. Full source renders and Blender masters remain local.
After authorized publication, independently verify root HTML, all alias redirects, video range/playback/end, exact model asset and live toggles. A successful push is not that verification.
