# ديكورات الرياض

موقع عربي لخدمات الدهانات والتشطيبات في الرياض. ملفات القالب هي مصدر المحتوى الذي تُبنى منه صفحات العرض العامة.

## النشر في GitHub Pages

- يبني GitHub Actions نسخة المعاينة في فرع `web-preview` عند الدفع إلى `main` أو عند تشغيل **Publish Riyadh Decor** يدويًا. تفتح النسخة من [معاينة الموقع](https://raw.githack.com/SulaimanAlsanani/riyadh-decor/web-preview/index.html).
- من إعدادات المستودع، اختر **Settings → Pages → Source → GitHub Actions** مرة واحدة.
- تستخدم العملية WordPress وPHP في مرحلة البناء. يستضيف GitHub Pages ملفات HTML وCSS وJavaScript والأصول الناتجة.
- تظل عملية البحث وعارض الصور وتحميل المقالات وتجهيز طلب واتساب متاحة في النسخة المنشورة. لوحة تحرير WordPress تعمل عند تثبيت القالب على WordPress. تحديث نسخة GitHub يبدأ من ملفات المستودع.

## تعديل المحتوى

- الخدمات ونصوص المقالات الأولية والصور المرتبطة في `riyadh-decor/inc/catalog.php`.
- إعداد الصفحات والتصنيفات في `riyadh-decor/inc/setup.php`.
- الهاتف ورقم واتساب الافتراضي في `riyadh-decor/functions.php`، والشعار في `riyadh-decor/assets/logo.png`.
- الواجهات في ملفات القالب، والتنسيق في `riyadh-decor/style.css`.

## البناء محليًا

يتطلب Node.js 22 أو أحدث و`curl` و`unzip`.

```sh
npm ci
npm run build -- http://localhost:8080/
node scripts/check-export.mjs
python3 -m http.server 8080 --directory dist
```

الموقع المعروض في المتصفح المحلي يستخدم المنفذ 8080. لتوليد العناوين الأصلية على نطاق الإنتاج، مرّر عنوان GitHub Pages النهائي إلى الأمر `npm run build`.

## خطة المحتوى المعتمدة V3.0

كان المستهدف الأولي 178 صفحة تحريرية. اعتمدت مرحلة RC10 دمج الصفحات المتداخلة في صفحات الخدمات والمعارض والتواصل مع تحويل الروابط القديمة. تعتمد المراجعة الحالية على سلامة المحتوى والروابط وعدم تكرار الصفحات. المراحل:

| الإصدار | النطاق |
|---|---|
| V2.3.0 | الهيكل والتنقل والرئيسية |
| V2.4.0 | الخدمات الست عشرة والمعارض |
| V2.5.0 | المساحات وأنواع العقارات |
| V2.6.0 | التصميم والخامات والمقارنات |
| V2.7.0 | الحلول وأدلة المشاريع |
| V2.8.0 | مركز المعرفة والمقالات |
| V2.9.0 | الأدوات وتجربة العميل |
| V3.0.0 | التدقيق والاعتماد والنشر |

لا تُعتمد مرحلة قبل نجاح البناء والروابط واختبارات المتصفح ومطابقة revision.txt. الصور الأصلية لا تستبدل، ولا تضاف ادعاءات أو أسعار غير موثقة.

### V2.8 content counting
The export logs published page/post routes separately from category archives, guide pagination and search. The target 178 is editorial, not raw export routes; preserving existing useful pages takes precedence over deleting pages to match the target. The knowledge center preserves 16 existing specialist article URLs and adds 48 unique articles under 8 editorial topics, while retaining specialty categories.

## V3.0 release candidate
Approval requires successful export and browser quality gates, content-audit.json (unique editorial routes, 64 articles across eight topics, and validated legacy redirects), original asset integrity and matching web-preview/revision.txt. The release candidate is not a declaration of visual approval or production deployment. Almarai is bundled; DIN Next Arabic is a CSS preference only unless a licensed font is installed. WhatsApp messages are prepared locally and not sent by automated tests.

## V4.0 development roadmap — V3.1
Homepage and navigation are redesigned in the existing green/orange identity using original assets. Existing editorial URLs and the 64-article gate remain intact. V3.1 adds style discovery and direct planning tools, preserves all quote and gallery interactions, and reduces mobile contact obstruction. Production GitHub Pages still requires repository setup; preview publication is not production approval.

### V3.2 service editorial refresh
All sixteen service detail routes retain their gallery, specifications, advice and FAQ, with distinct commercial preparation/handover guidance and a preselected embedded quote form. No new editorial URLs or image replacements. The service listing includes a needs-first introduction and original asset cards. Production remains subject to Pages setup and security review.

### V3.3 gallery refresh
All sixteen galleries retain original references and images. Facets and similar designs use explicit existing Arabic captions; missing attributes are not guessed. Named collections are browser-local and shareable as copied reference text (not cloud-synchronized collections). The original selected-design quote workflow is retained.

### V3.4 editorial development
The existing 188 editorial routes and 64 article URLs are retained. All article templates gain in-page navigation and service-specific next steps; 12 material pages, 8 comparisons and 6 style guides gain structured editorial facts. The build scans titles and exact article body duplication. This is not a full human line-by-line proofreading audit. Real case studies must have documented client consent, project scope, site conditions, approved materials, actual photographs and verified outcome; do not publish invented projects.

### V3.5 mobile experience
Five-destination mobile navigation uses existing routes and local favorite counts; safe-area padding, compact header, two-column service/gallery cards and touch navigation preserve desktop behavior. Existing editorial page checks remain; 32 additional representative viewport checks cover 320/360/430/1024 widths. No production deployment or independent accessibility certification is implied.

### V3.6 project planning workspace
The existing project-planning route hosts a six-section local planner: property/rooms, style/materials/colors, service suggestions, 16 service quantity lines, favorite design moodboard and requirements/checklist. Drafts use localStorage; the quote handoff uses sessionStorage with a bounded summary, without identity/contact fields. PDF is browser print-to-PDF, not a server-generated document. Quantities are preliminary and never prices. Named cloud projects and independent security validation remain outside this stage.

### V3.7 commercial conversion
Shared quote form includes a structured two-section entry and review, optional property, budget and contact preference, and a visit request that is explicitly unconfirmed. Consent-based local drafts retain only predefined scope choices, not name, neighborhood, free-text or date. Session counters record review and WhatsApp-link opens only; no external analytics or proof of message delivery. No booking backend or invented testimonials.

### V3.8 SEO readiness
Descriptive local service titles, canonical and Open Graph consistency, Article and BreadcrumbList JSON-LD, categorized XML sitemaps and a 188-route SEO report. The audit records duplicate descriptions as warnings, and distinguishes decorative empty alt text from absent alt attributes. Search intent terms are editorial choices, not search-volume research. Before launch set PAGES_URL to the verified final HTTPS domain; verify ownership in Google Search Console, submit sitemap-index.xml, inspect canonical/indexing reports, and separately claim/verify the real business profile using accurate business details. Preview HTML stays noindex. Do not invent reviews, address, opening hours, or FAQ rich-result eligibility. No Google accounts were connected or changed.

### V3.9 / V4.0 RC1 quality candidate
High/critical dependency audit gate, static active-resource/URL checks, untrusted text rendering, Chromium PDF output and representative Firefox/WebKit regression checks. Mobile dock geometry is reserved before hydration to address the measured layout shift. All original assets are retained, with Arabic Almarai font preload (DIN Next Arabic is not bundled). Production deployment requires explicitly setting ENABLE_PRODUCTION_DEPLOY=true after approval and enabling Pages; no V4.0 release tag is created here. These automated checks do not constitute independent penetration testing, complete WCAG certification or actual device Safari verification.

### V4.0 RC2 dependency remediation (pending verification)
RC1 run 46197260897 failed npm audit with 1 high and 6 moderate affected packages; no browser tests ran. Pin isomorphic-git 1.38.6 and qs 6.16.2 via overrides. The build runner resolves the lockfile with lifecycle scripts disabled before npm ci; it uploads resolved-package-lock.json for review and subsequent commit. Local registry access failed with EAI_AGAIN, so the lockfile is not yet regenerated in source. This temporary candidate workflow does not authorize production. Do not use npm audit fix --force to downgrade Playground or lower audit severity. Review the resolved lockfile, commit it, restore plain npm ci, and rerun all gates before release.

### Operations and rollback checklist
- Record the approved commit, matching revision.txt, build logs, dependency audit and browser reports. Keep a separate repository mirror (git clone --mirror) and a copy of the validated static dist artifact; verify checksums. Backup source assets and approved domain/configuration separately; never include secrets or customer drafts.
- For local maintenance use Node 24, npm ci, npm run build -- https://YOUR-VERIFIED-DOMAIN/, node scripts/check-export.mjs, node scripts/preview.mjs; install the pinned Playwright engines and run node scripts/browser-check.mjs. This candidate first requires the reviewed lockfile update above. Verify the actual published revision, canonical URLs, sitemap and HTTPS. Preview is noindex.
- Rollback: keep production disabled; identify the last approved source SHA and artifact, verify them, and use a reviewed revert commit (no force push). Rebuild and test before republishing. Do not overwrite the current stable preview until gates pass. Restore a previous approved production artifact only with explicit operator approval. Last verified preview for this report: 60309dbbc9e0bd6a6d85e0ad541fc80ad07e427f.
- Release gates: reviewed committed lockfile and clean audit (no high/critical, review all remaining findings), full Chromium regression, Firefox/WebKit smoke tests, XSS and privacy, PDF content/visual review, accessibility review, performance comparison, original image checks, SEO report and exact revision match. Verify Pages and final domain independently, then obtain explicit production authorization. No release tag or production activation until all gates pass.

### RC3 reproducible build and print regression
RC2 run 46197694734 passed browser, static, SEO and security gates; npm audit reported zero findings. Adopt the exact generated lockfile from artifact 15284054646 (Git blob 8c6bfa3213f13276885e6ad620907c2f1c644549), restore direct npm ci and require zero audit findings at low threshold. RC2 short project PDF had five pages, four blank; print CSS now removes irrelevant elements from flow, with an explicit one-page regression assertion. Mobile screenshots showed competing floating contacts and quote actions; hide floating contacts while the quote shortcut is visible (contact route remains available). Production remains hard-disabled. RC3 tests and visual review are required before release.

### RC4 release evidence
Adds representative keyboard and accessible-name heuristic audit (not WCAG certification), long 40-line project PDF and draft restoration, Poppler page-by-page text verification, and static export tar backup/restore SHA-256 comparison. Retain RC3 until all gates pass. Actual domain and production approval, full visual inspection and independent accessibility review remain separate requirements.

### RC5 responsive typography
Component-width type scales for cards, viewport-responsive hero and section headings, captions, controls and editorial text. Text can wrap naturally; form inputs retain 1rem and touch buttons retain 44px minimum. Screen-only styling preserves PDF formatting. Added 35 layout samples across 320, 390, 768, 1024 and 1440px with horizontal overflow assertions and recorded element clipping diagnostics. Visual review remains required. Production lock unchanged.

### RC6 typography review
RC5 run 46201553619 passed 35 viewport samples without measured horizontal text clipping. Review of the five contact sheets found compressed navigation at 1024px, narrow-screen actions and weak green-on-green kicker contrast (global !important rule). Refine spacing, weights, text line height, and banner contrast. Give previously aria-hidden redundant card image links descriptive accessible names and keyboard access; enforce the existing visible-control name heuristic and element clipping checks. These are targeted refinements, not complete WCAG certification. RC6 requires its own tests and visual verification. Production lock unchanged.

### RC7 homepage editorial flow
Reorders gallery discovery before the TV feature, establishes shared chapter spacing (32–76px), separates banners from adjacent sections, improves heading hierarchy and rewrites homepage marketing copy without unsupported claims. Preserves existing routes, images, quick quote and contact actions. Adds five viewport gap checks and full-page captures. Production remains locked. RC6 and RC7 tests must be reviewed before approval.

### RC8 homepage visual corrections
RC7 run 46202826740 passed spacing checks. Full-page review identified narrow service action labels and unbalanced service rows. RC8 stacks actions on narrow cards, uses one column below 360px, balances six services in three desktop columns, and strengthens the contact intro panel. Full-page captures eagerly decode images and assert image completeness and action geometry. Missing images in earlier captures do not establish broken assets. Production remains locked; RC8 requires visual confirmation.
