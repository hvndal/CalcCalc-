# Custom product pages

One JSON per page: `cooking`, `diy-build`, `lab`, `money-split`, `school-fractions`.

Fields: `reference_name`, `deep_link` (`calccalc://<route>`, iOS 18+), `screenshots` (slot ids, upload in this order), `promotional_text` (12 locales), `organic_keywords_en-US`, `search_ads_theme`.

Images come from `store/screenshots/<asc-locale>/iphone-6.9/<slot-id>.png`. Slots 08-13 exist only for the 12 locales that have promotional text here (en-US, en-GB, de-DE, fr-FR, es-ES, es-MX, pt-BR, it, ja, ko, zh-Hans, ru). Slots 01 and 07 are shared with the default page.

Create them in ASC only after the app is live or in pre-order; see `store/UPLOAD_RUNBOOK_FOR_LLM.md` section 5 and `docs/STORE_UPLOAD.md` section 3.8.
