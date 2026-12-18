# NextGen: personal data status

Technical implementation is not legal confirmation. This file tracks what is done and what is still open. Not legal advice.

## A. Agency answer (letter No. 01-14/2637, 15.12.2026)
- Registration: not required. The register under art. 90 part 4 only records incidents, checks and penalties.
- Incidents: notify the agency within 72 hours (art. 63 part 5), with the details listed in art. 63 part 7; missing details are sent later as the Code sets.
- Consent: a separate unticked checkbox is fine (art. 79 part 4). Core processing (account, courses, checks, certificates) rests on the contract, not on consent (art. 79 parts 1 and 3).
- Minors: under 14 needs verified consent of a legal representative (art. 81 part 3). From 14, a teen consents only within civil capacity. Information for children must be in plain language (art. 81 part 4).
- Certificates: issuing is allowed; public verification needs its own basis (consent), minimal data. An image of a signature is not a digital signature; the teacher's data on a certificate needs a legal basis.
- Storage: art. 86 (processor contracts), art. 88 (protection by design, operation log), art. 89 (cross-border transfer; know where data is stored and who can access it), protection levels per Cabinet resolution No. 384.

## B. Implemented (branch agency-answer, policy v2026-12-15-v3)
- Platform is 14+ only; under-14 accounts are deleted. Login has two checkboxes: terms + policy, and "I am 14 or older".
- Consent log `consent_log`: user, time, version, purpose, status, withdrawal. Purposes: `terms`, `age_14_plus`, `cert_public_check`.
- Public certificate check is off by default, turned on in the profile, shows first name + surname initial, course, date, status (supabase/012_agency_answer.sql, already applied).
- Certificates carry no teacher name or signature and are not digitally signed.
- Policy: legal basis per purpose, plain-language summary for 14–17, 72-hour incident notice with art. 63 part 7 details, Supabase region (Singapore), art. 89 basis, 30-day deletion, 7 working days for objections (art. 84 part 2).
- Terms: teens 14–17 accept within civil capacity; a paid course for a user under 18 needs parental consent.

## C. Open (owner's decisions or internal work)
- Self-declared "14+" checkbox is not verification. Residual risk; accepted for now.
- Paid courses: before launch, decide how parental consent is obtained and recorded.
- Processor terms (art. 86): check that Supabase, Google, Telegram, GitHub, YouTube and Anthropic terms cover purpose, nature, duration, data categories and access; sign the DPAs where offered (Supabase, Anthropic).
- Protection level under Cabinet resolution No. 384: determine the level and list the measures.
- Incident plan: who detects, who writes the notice, the art. 63 part 7 template.
- Terms section 8 (law and disputes): wording to be checked by a lawyer.
- `guardian_consents` table exists and is unused; keep or drop when under-14 access is decided.

## D. Third-party services that touch personal data
Supabase (database, auth, avatar storage; ap-southeast-1, Singapore), Google (sign-in), Telegram (sign-in), GitHub Pages (hosting, no user data), YouTube (embedded lessons), Anthropic (AI checks of submitted text and screenshots, USA).
