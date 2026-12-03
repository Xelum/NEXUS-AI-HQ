# MUSE V0.9 / Worker V5

1. Run migration-v5.sql once in nexus-muse-studio D1 Console.
2. Add Browser Run binding BROWSER to nexus-muse-ai (keep DB, AI, ACCESS_TOKEN).
3. Compatibility date >= 2026-03-24 is required for quickAction.
4. Deploy worker-v5.js. Keep Free plan and existing Cron every 15 min.
5. Connect from MUSE in NEXUS, resume if paused. An old completed, non-archived V4 job with 28/60 games gets two PDF tasks automatically. Existing 7/14-game samples stay HTML. New jobs generate PDFs after all layout tasks.
6. Review interior and full cover, verify dimensions, page count, font embedding, raster resolution, content, rights, and KDP preview. Do not publish without approval. Use black ink/white paper, 8.5 x 11 in, no bleed interior. Cover includes bleed, blank spine and reserved barcode area. No automatic Amazon upload.

Known limitations: Cloudflare production rendering and D1 integration not yet tested. Worker Free has a very small CPU budget; PDF saving can hit it. Max 6 MiB per PDF, 4 PDF attempts per UTC day. Image 300 dpi is checked by display size, not actual image quality. Visual preflight and simple Chromium PDF page dictionary checks do not certify KDP compliance. No additional generative AI interior illustrations yet, vector games only. D1 storage, AI and Browser Run quotas remain account-wide. No KDP account connection.
