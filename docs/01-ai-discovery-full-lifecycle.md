# AI Discovery: End-to-End Lifecycle

এই নথিতে বর্তমান LearnEconomics AI Discovery implementation-এর data flow বর্ণনা করা হয়েছে। প্রধান orchestration থাকে [`lib/discovery.js`](../lib/discovery.js); YouTube API adapter [`lib/youtube-discovery.js`](../lib/youtube-discovery.js), classifier [`lib/ai-classifier.js`](../lib/ai-classifier.js), এবং review UI [`components/admin/AdminDiscovery.js`](../components/admin/AdminDiscovery.js)।

## Visual flow

```mermaid
flowchart TD
    M["Admin: Run discovery now"] --> R["Create discoveryRuns record"]
    C["Vercel Cron: 03:00 UTC / 09:00 Asia/Dhaka"] --> S{"CRON_SECRET matches?"}
    S -->|না| D["401 Unauthorized"]
    S -->|হ্যাঁ| E{"Settings enabled?"}
    E -->|না| SK["Skipped"]
    E -->|হ্যাঁ| R
    R --> L["Acquire discoveryLocks lock"]
    L --> SUB["Read full MongoDB subjects catalog"]
    SUB --> PLAYLISTS["Read existing playlist references"]
    PLAYLISTS --> YT["Fetch seed playlists, channel uploads, search results"]
    YT --> PAGE["Paginate playlistItems until no nextPageToken"]
    PAGE --> META["Fetch videos + channel metadata"]
    META --> FILTER["Keep duration >= 300s, embeddable, public/unlisted"]
    FILTER --> DEDUP["Deduplicate against classes, staging, rejectedVideoIds"]
    DEDUP --> LIMIT["Reserve approximate target + up to 25-video overage"]
    LIMIT --> BATCH["Classify in batches of at most 25; persist discoveryCandidates"]
    BATCH --> VALID["Validate videoId, existing subjectId, language, evidence and output fields"]
    VALID --> GROUP["Combine batches/queries; group by subject + teacher + language + canonical chapter"]
    GROUP --> ORDER["Order by lecture/part number, playlist position and publication date"]
    ORDER --> STAGE["Stage playlists, sanitized descriptions and review flags"]
    STAGE --> UI["Admin Discovery Review Queue"]
    UI --> REVIEW{"Admin action"}
    REVIEW -->|Keep / Remove videos| STAGE
    REVIEW -->|Reject playlist| REJECT["Write rejectedVideoIds"]
    REVIEW -->|Approve & Publish| HIDE["Create/update live records as draft"]
    HIDE --> TEACH["Apply only missing Teacher data / create draft profile"]
    TEACH --> LIVE["Set classes and playlist published"]
    LIVE --> CACHE["invalidatePublicData()"]
```

## Lifecycle ধাপে ধাপে

### 1. Trigger ও run record

- Admin page: [`app/admin/(dashboard)/discovery/page.js`](../app/admin/%28dashboard%29/discovery/page.js) Server Component, settings/queue/recent runs/subjects/teachers লোড করে Client Component-এ দেয়।
- Manual button `Run discovery now` [`AdminDiscovery.js`](../components/admin/AdminDiscovery.js)-এ বর্তমান settings আগে `PUT /api/admin/discovery/settings` দিয়ে persist করে, তারপর `POST /api/admin/discovery/runs` করে।
- [`app/api/admin/discovery/runs/route.js`](../app/api/admin/discovery/runs/route.js) `isAdmin()` যাচাই করে `createDiscoveryRun("manual")` ও `executeDiscoveryRun(id)` চালায়। Route-এ `maxDuration = 300` আছে।
- Scheduled trigger [`vercel.json`](../vercel.json)-এর `0 3 * * *` schedule থেকে `GET /api/cron/youtube-discovery`-তে যায়। `03:00 UTC` হলো `09:00 Asia/Dhaka`। Route-এ `CRON_SECRET` অনুপস্থিত বা `Authorization: Bearer <secret>` না মিললে 401 হয়। Settings `enabled: false` হলে run record না করে skip হয়।
- Settings default: `enabled: false`, `dailyTarget: 200`, `dailyQuotaBudget: 8000`, seed list খালি, schedule display `09:00`, timezone `Asia/Dhaka`। Manual run-এ `enabled` check হয় না; seed অন্তত একটি থাকা আবশ্যক।
- Run document `discoveryRuns`-এ `trigger`, `status`, `settingsSnapshot`, `counters`, `createdAt`, `updatedAt` দিয়ে শুরু হয়। একটি `discoveryLocks` record concurrent run ঠেকায়; lock 30 মিনিটের এবং প্রতি batch শেষে refresh হয়।

### 2. Subject catalog lock

`executeDiscoveryRun()` প্রথমে `subjects` collection থেকে সব record পড়ে এবং `withId()` দিয়ে `_id`-কে string `id` বানায়। Subject না থাকলে run ব্যর্থ হয়। একই catalog classifier prompt-এ পাঠানো হয়, যার প্রতিটি entry:

- `subjectId` (MongoDB id),
- `name`, `nameBn`,
- `academicYear`, `slug`,
- `description`, `syllabusNotes`।

AI return করা `subjectId` অবশ্যই ওই read করা catalog-এর ID হতে হবে। `stageClassifications()` পরিচিত ID-তে সীমাবদ্ধ রাখে; নতুন Subject insert করার code এই pipeline-এ নেই। Review API-তেও নতুন/মুছে যাওয়া subject id গ্রহণ করা হয় না।
একই সময়ে non-draft `playlists` থেকে `title`, `subjectId`, `teacherId`, `lang` এবং সংশ্লিষ্ট Subject/Teacher নাম reference context হিসেবে নেওয়া হয়। Playlist reference কেবল canonical title ও সম্ভাব্য match প্রস্তাব করে; approval ছাড়া existing বা নতুন live playlist বদলায় না।

### 3. YouTube sourcing, pagination ও metadata

[`fetchDiscoveryVideos()`](../lib/youtube-discovery.js) settings-এর seed তিন ধরনের source থেকে candidate বানায়:

1. `seedPlaylists`: প্রতিটি playlist ID-র `playlistItems` সব page নেয়; `nextPageToken` না থাকলেই থামে।
2. `seedChannels`: channel metadata থেকে `relatedPlaylists.uploads` নিয়ে uploads playlist সম্পূর্ণ paginate করে।
3. `seedQueries`: প্রতিটি query-তে YouTube `search` API-র এক page, সর্বোচ্চ 50 result নেয়। Search pagination code নেই।

Candidate ID map-এ video dedupe করা হয়; একই video-র playlist source থাকলে সেটি search-only source-কে অগ্রাধিকার দেয়। এরপর সর্বোচ্চ 50 video ID করে `videos` API call এবং channel ID-র জন্য `channels` API call হয়।

সংগ্রহ করা তথ্যের মধ্যে `videoId`, title, description excerpt, `channelId`, `channelTitle`, `playlistId`, position, `durationSeconds`, `publishedAt`, `embeddable`, `privacyStatus`, thumbnails, audio/default language ও tags আছে। Channel record-এ title, description, channel URL, thumbnails, uploads playlist ID থাকে। API request-এ request type অনুযায়ী quota estimate আছে: `search` 100 units, বাকি endpoint call 1 unit; retry-ও reservation নেয়। DB daily quota reservation `discoveryDailyQuota`-তে হয়।

### 4. Availability/duration filter ও AI-পূর্ব dedup

`executeDiscoveryRun()` কেবল এমন video রাখে যেখানে:

- `durationSeconds >= 300`,
- `embeddable === true`,
- `privacyStatus` `public` অথবা `unlisted`।

এরপর AI call-এর আগে:

- `classes` collection-এ `ytId`,
- `stagingPlaylists`-এ একই `classes.ytId` এবং status `pending`, `publishing`, `approved`,
- পাশাপাশি staging collection-এর অন্য status-ও,
- `rejectedVideoIds`-এ `videoId`

দিয়ে বাদ দেয়। Run counters-এ `fetched`, `alreadyInDb`, `alreadyStaged`, `rejected`, `filtered`, `newUnique` দেখায়। Daily target preset 100/200/300/400/500 অথবা custom positive integer; target hard cutoff নয়। Daily usage reservation cap হলো `dailyTarget + 25`, তাই target 200 হলে 202 eligible video পাওয়া গেলে 202-ই নেওয়া যায়। একই Dhaka calendar day-তে অন্য run-এর জন্য reservation করা IDs আবার নেয় না।

### 5. AI classification ও batching

Unique candidate থেকে target/soft-overage অনুযায়ী নির্বাচিত video `slice(..., 25)` করে পাঠানো হয়। Batch-এর classification ও video metadata `discoveryCandidates` collection-এ upsert হয়; একই run resume হলে সংরক্ষিত batch আবার AI-তে পাঠাতে হয় না। সব batch শেষে server নতুন করে classes, staging ও rejected IDs cross-check করে তারপর run-wide grouping করে staging লেখে। Candidate cache 90 দিনের TTL-এ expire হয়। Run-এর `settingsSnapshot` configuration-টি শুরুতে ধরা অবস্থায় রাখে।

Prompt/output এবং provider retry/fallback-এর বিস্তারিত [02-ai-prompts-and-grouping-logic.md](./02-ai-prompts-and-grouping-logic.md)-এ আছে। Server-side validation subject ID, language `বাংলা`/`English`, non-empty `chapterTitle` এবং batch-এর video ID নিশ্চিত করে।

Failed run resume may repeat YouTube fetching, but successfully saved classifications in `discoveryCandidates` are reused and are not sent to AI again for the same run.


### 6. Grouping ও staging

সব batch/seed query একত্র করার পরে প্রতি বৈধ classification-এর group identity SHA-256 hash-এ নেওয়া হয়:

`subjectId + teacherIdentity + language + (matched existing playlist ID or normalizeName(canonical chapterTitle))`

Query/source key grouping-এ অংশ নেয় না, ফলে ভিন্ন query থেকে একই chapter-এর video একই group-এ যেতে পারে। AI catalog-এর existing playlist title/ID reference নেয় এবং canonical `chapterTitle` দেয়। একই context-এর chapter title-এর Jaccard token similarity `>= 0.5` হলে server group canonicalize করে। Group-এর class order explicit part/lecture number, একই YouTube playlist-এর `position`, publication date ও title দিয়ে সাজানো হয়। একাধিক video না মেলা singleton-গুলো একই subject/teacher/language-এর সবচেয়ে কাছের multi-video chapter-এ (title similarity ≥ 0.5) merge হয়; match না থাকলে `Related lectures` bucket-এ stage হয়। Group এক video-তেই থাকলে `groupingReview.requiresSingletonApproval` true হয়; admin explicit checkbox tick না করলে `approveStaging()` publish প্রত্যাখ্যান করে।

`topicDescription` ও `playlistDescription` AI-কে promotional/ad content বাদ দিয়ে লিখতে বলা হয় এবং server-side sanitizer promo-marked lines, URL ও email বাদ দেয়। কেবল বিজ্ঞাপন থাকলে description খালি থাকে; raw YouTube description fallback হয় না। AI `isNonLecture`/`nonLectureReason` flag দিলে reviewer queue-তে সতর্কতা দেখায়।

Group একই `runId` এবং `groupKey` দিয়ে `stagingPlaylists`-এ upsert হয়। Video `classes` array-তে `ytId`, title, ad-free topic description, suggested chapter title, order/sourcePosition, metadata, non-lecture flag ও confidence নিয়ে যোগ হয়। Playlist proposal-তে title, subjectId, teacherId, `lang`, source YouTube playlist URL (থাকলে), topic-only description, display order এবং status field থাকে। Staging record-এর নিজস্ব `status` শুরুতে `pending`।

### 7. Review UI ও reviewer actions

`AdminDiscovery` UI-তে daily settings/seeds/API-quota budget, manual run, recent run counters এবং pending Review Queue আছে। Target control-এ preset ও custom positive whole number আছে; UI সর্বোচ্চ 25 video soft overage জানায়। Review Card-এ playlist title, Subject (Year), Teacher, language, description, display order ও total video count দেখা যায়। Video row-তে thumbnail, title, sanitized description, suggested chapter, non-lecture flag ও order থাকে। প্রতিটি row-এর নিচে `Keep` এবং `Remove` আছে; `Remove` confirmation-এর পরে `rejectedVideoIds`-এ স্থায়ীভাবে লিখে। Single-video group-এর জন্য explicit standalone approval checkbox লাগে। AI-suggested Teacher draft-এর name, evidence source/snippet, channel URL ও bio সাজানোভাবে edit করা যায়। Existing Teacher-এর candidate enrichment UI-তে দেখা যায় এবং populated DB fields publish সময় overwrite হয় না।

- **Save edits:** `PUT /api/admin/discovery/staging/[id]`; `playlist`, `classes`, `teacher`, `teacherMode`, `allowSingleton` payload।
- **Remove video:** `POST` action `reject-videos`, `videoIds` সহ; confirmation-এর পর ID `rejectedVideoIds`-এ upsert হয়।
- **Reject playlist:** `POST` action `reject`; সব staged video rejection memory-তে যায়।
- **Approve & Publish:** UI আগে edits PUT করে, পরে POST action `approve` করে।

### 8. Publish behavior

`approveStaging()`-এ:

1. staging status `pending` থেকে `publishing` claim হয়।
2. Live playlist তৈরি/পাওয়া হয় `source: "ai-discovery"`, `discoveryStagingId` দিয়ে; playlist ও discovery-owned classes draft/hidden রাখা হয়।
3. Staged video ID-র class তৈরি/আপডেট হয় `discoveryVideoId` দিয়ে; existing live `ytId` অন্য record-এ থাকলে publish error হয়।
4. Teacher matching/enrichment বা নতুন Teacher draft apply হয়।
5. Playlist-এ Teacher ID, classes-এ published status, playlist-এ published status সেট হয়; staging status `approved` হয়।
6. শেষে `invalidatePublicData()` হয়। Publish retry idempotency-র জন্য unique sparse `discoveryStagingId`, `discoveryVideoId`, Teacher discovery key এবং `publish` fields ব্যবহৃত হয়; flowটি MongoDB transaction নয়।

Manual playlist import (`/api/admin/sync`) আলাদা legacy route: authenticated Admin live `classes` সরাসরি পায়, 50-item UI page-এ import করে এবং `duration >= 300` filter করে। এটি AI Review staging ব্যবহার করে না। বিস্তারিত [03-database-schemas-and-apis.md](./03-database-schemas-and-apis.md)।

