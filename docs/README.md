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
- **Video duration:** AI Discovery-তে `duration >= 300` seconds, embeddable, public/unlisted video-ই নেওয়া হয়। Manual playlist import-এ duration limit নেই; কেবল unavailable/private/deleted video বাদ যায়।
- **AI-এর আগে deduplication:** live `classes.ytId`, যেকোনো status-এর `stagingPlaylists.classes.ytId`, এবং `rejectedVideoIds.videoId` cross-check করে বাদ দিতে হবে। Run-এর `discoveryCandidates` cache কেবল resume-এর জন্য; staging/live/rejected ID-কে আবার AI-তে পাঠানোর অনুমতি নয়।
- **Batch cap:** discovery classifier-এ একবারে সর্বোচ্চ 25 video পাঠানো হয়।
- **Approximate daily target:** preset `100`, `200`, `300`, `400`, `500` অথবা custom positive integer। Target hard cutoff নয়; দৈনিক reservation/cap সর্বোচ্চ `target + 25` পর্যন্ত, যাতে শেষ batch-এর অল্প অতিরিক্ত eligible video বাদ না পড়ে। উপলব্ধ eligible video কম হলে সব নেওয়া যায়।
- **Canonical chapter grouping:** `lectureNumber` playlist identity নয়; একই `subject + teacher identity + language + canonicalChapter`-এর lectures এক group হবে। Explicit seed playlist ID group context এবং completeness signal; multi-chapter subject playlist-কে canonical chapter অনুযায়ী ভাগ করতে হবে। Channel uploads playlist কখনো এক chapter group নয়। Playlist-less ambiguity/singleton review বা `Related lectures`-এ যাবে; unrelated chapter জোর করে merge করা যাবে না।
- **Playlist completeness:** explicit seed playlist-এর সব `nextPageToken` page পড়তে হবে। Daily target-এর capacity-তে seed playlist-এর eligible নতুন video একসাথে না ধরলে সেই playlist cohort defer হবে, partial chapter stage নয়। Quota, duration, deduplication এবং rejected-ID rules বজায় থাকবে; channel uploads expansion/grouping এড়াতে হবে।
- **Description ও Teacher evidence:** staged class description কেবল topic-relevant AI summary; ad/promo/link ও unrelated fluff বাদ দিতে হবে, meaningful summary না থাকলে empty। ব্যক্তিগত Teacher name metadata-তে প্রমাণিত না হলে channel title-কে আলাদা channel fallback হিসেবে দেখাতে হবে—Teacher name/draft হিসেবে ধরে নেওয়া যাবে না।
- **Review before publication:** AI output প্রথমে `stagingPlaylists`-এ যায়। অনুমোদন না পাওয়া পর্যন্ত auto-discovery-র live `playlists` ও `classes` draft/hidden থাকে।
- **Teacher enrichment:** existing Teacher-এর populated admin field overwrite করা যাবে না। Proposed `channelId`, `channelUrl`, `bio` কেবল field খালি থাকলে apply হয়। নতুন Teacher draft কেবল evidenced personal name থাকলে প্রস্তাব করা হবে; channel title একা Teacher তৈরি করে না। নতুন Teacher draft-এর `photoUrl` খালি থাকে; UI-তে placeholder/checklist দেখানো হয়।
- **Manual playlist Save:** playlist form-এ URL দিয়ে Save করলে সব available playlist video paginated, idempotent upsert-এ যোগ হবে; short videos বাদ যাবে না, source position বজায় থাকবে। Draft playlist public site-এ hidden থাকবে এবং successful import cache invalidate করবে।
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

