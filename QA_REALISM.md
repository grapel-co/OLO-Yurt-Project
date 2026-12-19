# Realism release — pre-deployment QA

## Artifact
`public/realism.html` plus 8 WebP renders (1440×1000), linked from the homepage and original studio.
Render matrix: front/side × day/night × TV/projector. Day: v04 PNG masters. Night: revised v05 PNG masters.

## Completed checks before push
- Blender render runs completed on NVIDIA RTX 5090 / OptiX.
- Reviewed all 8 initial renders individually; night was too dark. Revised all 4 night renders and individually reviewed those again.
- Source reference video decoded fully with ffmpeg; 5-frame sequence and two full-size frames reviewed locally. Reference video is NOT included in this release.
- Python release check passed: local HTML links, 72 legacy views, 6 original reference assets, 8 new WebP renders, correct dimensions, no .blend under public.
- All 8 render files have distinct content hashes; combined size 785728 bytes.
- HTTP 200 and expected image/webp content type for all 8 images on local server; homepage and realism page return HTML.
- Inline JavaScript in homepage and realism page passed node --check.
- Browser exercised all 8 combinations via UI controls; exact expected file loaded, width 1440, no error, no stuck loading state.
- Enlarged-image dialog opens and closes via Escape.
- Deliberately rejected the image loader in the browser: visible error, restored loader, reset recovered.
- Rapid mode switches followed by reset resolve to front/day/TV rather than a stale request.
- Mobile viewport 390 px: document scrollWidth 390, no horizontal overflow.

## Fix discovered during QA
Image.decode() could leave the viewer loading in a background browser tab. Replaced it with load/error events, a 12-second timeout and last-request token protection, then reran the full UI matrix successfully.

## Scope / limitations
This is a design proposal, not a measured reconstruction or installation plan. Equipment dimensions, AC capacity, structural supports, service clearances and accessibility require professional verification. Screen content is a generated colour texture, not a projection simulation. Exterior and 72-view legacy studio remain separate.

## Deployment verification
These are local pre-deployment results. Production URL, release marker, asset availability and browser interaction must be checked again after push; see the session report for actual live verification.
