# LearnEconomics AI Discovery — Documentation Index

এই `docs/` directory-তে LearnEconomics-এর YouTube discovery, AI classification, staging review এবং publish flow-এর developer/AI-agent documentation রাখা হয়েছে। নথিগুলো বর্তমান repository code দেখে লেখা; পরিকল্পিত বা ভবিষ্যৎ behavior-কে চালু feature হিসেবে বর্ণনা করা হয়নি।

## কীভাবে নথিগুলো পড়বেন

Feature-সংক্রান্ত code পরিবর্তনের আগে এই ক্রম অনুসরণ করুন:

1. এই `README.md`-এর নিয়ম ও business constraint বুঝুন।
2. সম্পূর্ণ flow জানতে [01-ai-discovery-full-lifecycle.md](./01-ai-discovery-full-lifecycle.md) পড়ুন।
3. AI prompt, grouping, teacher extraction বা singleton playlist সমস্যা হলে [02-ai-prompts-and-grouping-logic.md](./02-ai-prompts-and-grouping-logic.md) পড়ুন।
4. MongoDB fields, API request/response, authentication বা cache behavior বদলালে [03-database-schemas-and-apis.md](./03-database-schemas-and-apis.md) পড়ুন।
5. এরপর সংশ্লিষ্ট implementation file এবং route source পুনরায় পরীক্ষা করুন। Documentation source code-এর বিকল্প নয়; code বদলালে একই change-এ প্রাসঙ্গিক নথিও হালনাগাদ করুন।

## নথির মানচিত্র

| ফাইল | বিষয় |
|---|---|
| [01-ai-discovery-full-lifecycle.md](./01-ai-discovery-full-lifecycle.md) | Trigger থেকে publish পর্যন্ত lifecycle, Mermaid flow, stage-by-stage inputs/outputs |
| [02-ai-prompts-and-grouping-logic.md](./02-ai-prompts-and-grouping-logic.md) | Exact prompt, provider fallback/retry, grouping algorithm, singleton playlist ও teacher-name root cause |
| [03-database-schemas-and-apis.md](./03-database-schemas-and-apis.md) | MongoDB document fields, feature routes, payload, auth ও cache invalidation |

## Non-negotiable business rules

- **Subject database lock:** classifier কেবল run শুরুতে MongoDB থেকে পড়া `subjects` catalog-এর `subjectId` বেছে নিতে পারে। Server-side validation ছাড়া result staging হয় না; discovery pipeline কোনো Subject তৈরি করে না। Admin-এর স্বাভাবিক Subject CRUD আলাদা workflow।
- **Academic-year context:** classifier-এর catalog entry-তে `name`, `nameBn`, `academicYear`, `slug`, `description`, `syllabusNotes` পাঠাতে হবে। Year disambiguation-এর জন্য catalog-ই source of truth।
- **Video duration:** discovery এবং existing playlist import—দুই flow-তেই `duration >= 300` seconds হতে হয়; ঠিক 300 seconds গ্রহণযোগ্য।
- **AI-এর আগে deduplication:** live `classes.ytId`, যেকোনো status-এর `stagingPlaylists.classes.ytId`, এবং `rejectedVideoIds.videoId` cross-check করে বাদ দিতে হবে। Run-এর `discoveryCandidates` cache কেবল resume-এর জন্য; staging/live/rejected ID-কে আবার AI-তে পাঠানোর অনুমতি নয়।
- **Batch cap:** discovery classifier-এ একবারে সর্বোচ্চ 25 video পাঠানো হয়।
- **Approximate daily target:** preset `100`, `200`, `300`, `400`, `500` অথবা custom positive integer। Target hard cutoff নয়; দৈনিক reservation/cap সর্বোচ্চ `target + 25` পর্যন্ত, যাতে শেষ batch-এর অল্প অতিরিক্ত eligible video বাদ না পড়ে। উপলব্ধ eligible video কম হলে সব নেওয়া যায়।
- **Chapter-first grouping:** সব batch ও search query-র classification একত্র করে `subject + teacher identity + language + canonical chapter` দিয়ে group করতে হবে; query/source key দিয়ে আলাদা করা যাবে না। Singleton proposal auto-publish নয়—related topic bucket অথবা explicit admin confirmation প্রয়োজন।
- **Description ও Teacher evidence:** staged class description কেবল topic-relevant AI summary; ad/promo/link বাদ দিতে হবে। ব্যক্তিগত Teacher name metadata-তে প্রমাণিত না হলে `channelTitle`-কে fallback হিসেবে label করতে হবে; invented identity নয়।
- **Review before publication:** AI output প্রথমে `stagingPlaylists`-এ যায়। অনুমোদন না পাওয়া পর্যন্ত auto-discovery-র live `playlists` ও `classes` draft/hidden থাকে।
- **Teacher enrichment:** existing Teacher-এর populated admin field overwrite করা যাবে না। Proposed `channelId`, `channelUrl`, `bio` কেবল field খালি থাকলে apply হয়। নতুন Teacher draft-এর `photoUrl` খালি থাকে; UI-তে placeholder/checklist দেখানো হয়।
- **Rejection memory:** reviewer যে video reject করেন সেটি `rejectedVideoIds`-এ unique `videoId` দিয়ে সংরক্ষিত হয় এবং পরের run-এ AI call-এর আগেই বাদ পড়ে।
- **Review controls:** `Remove` হলো persistent rejection; confirmation ছাড়া চালানো যাবে না। `Keep` বর্তমান review proposal-এ video রাখে। Single-video playlist publish-এর আগে reviewer-এর explicit confirmation আবশ্যক।
- **Schedule:** `vercel.json`-এ `/api/cron/youtube-discovery` প্রতিদিন `03:00 UTC`-তে চলে, যা `09:00 Asia/Dhaka`। Discovery settings default-এ disabled; UI-তে enable করতে হয়। Cron route `CRON_SECRET` অনুপস্থিত থাকলেও request deny করে।
- **Secrets:** API key কেবল server environment variable হিসেবে ব্যবহার করতে হবে। Documentation, client component, log, example বা Git-tracked file-এ secret value রাখা যাবে না।

## ভবিষ্যৎ coding agent-এর জন্য

1. আগে উপরোক্ত docs এবং বাস্তবে পরিবর্তন করতে যাওয়া code পড়ুন।
2. API contract, MongoDB fields, UI behavior বা cron schedule পাল্টালে সংশ্লিষ্ট docs একই change-এ আপডেট করুন।
3. AI output এবং YouTube metadata-কে untrusted input হিসেবে ধরুন; client থেকে আসা subject ID, video ID, teacher choice এবং publish action server-side validate করুন।
4. `published` status, cache invalidation, retry/idempotency ও reject-list behavior না বুঝে import বা publish route-এ shortcut যোগ করবেন না।
5. `.env.example`-এ শুধু variable name বা harmless placeholder রাখুন; আসল credential কখনও নয়।

