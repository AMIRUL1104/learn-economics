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

Candidate ID map-এ video dedupe হয়, তবে সব source membership ও প্রতিটি playlist-এর position রাখা হয়। Explicit `seed-playlist` provenance, `channel-uploads` provenance এবং search আলাদা থাকে; `UU...` uploads playlist-কে chapter playlist ধরা হয় না। Duplicate video থাকলে explicit seed playlist source-কে search/channel source-এর ওপর অগ্রাধিকার দেওয়া হয়। এরপর সর্বোচ্চ 50 video ID করে `videos` API call এবং channel ID-র জন্য `channels` API call হয়।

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

দিয়ে বাদ দেয়। Run counters-এ `fetched`, `alreadyInDb`, `alreadyStaged`, `rejected`, `filtered`, `newUnique` দেখায়। Daily target preset 100/200/300/400/500 অথবা custom positive integer; target hard cutoff নয়। Daily usage reservation cap হলো `dailyTarget + 25`, তাই target 200 হলে 202 eligible video পাওয়া গেলে 202-ই নেওয়া যায়। Explicit seed playlist-এর eligible নতুন ভিডিও ওই দিনের remaining capacity-তে একসাথে না ধরলে cohort defer হয়; partial playlist run-to-run ভেঙে stage হয় না। অন্য seed/query candidates অবশিষ্ট capacity ব্যবহার করতে পারে। একই Dhaka calendar day-তে অন্য run-এর জন্য reservation করা IDs আবার নেয় না।

### 5. AI classification ও batching

Unique candidate থেকে target/soft-overage অনুযায়ী নির্বাচিত video `slice(..., 25)` করে পাঠানো হয়। Batch-এর classification ও video metadata `discoveryCandidates` collection-এ upsert হয়; একই run resume হলে সংরক্ষিত batch আবার AI-তে পাঠাতে হয় না। সব batch শেষে server নতুন করে classes, staging ও rejected IDs cross-check করে তারপর run-wide grouping করে staging লেখে। Candidate cache 90 দিনের TTL-এ expire হয়। Run-এর `settingsSnapshot` configuration-টি শুরুতে ধরা অবস্থায় রাখে।

Prompt/output এবং provider retry/fallback-এর বিস্তারিত [02-ai-prompts-and-grouping-logic.md](./02-ai-prompts-and-grouping-logic.md)-এ আছে। Server-side validation subject ID catalog-এ থাকা নিশ্চিত করে, language `বাংলা`/`English`, non-empty canonical chapter এবং batch-এর video ID যাচাই করে। Classifier-কে source playlist ID, per-source position, source kind ও membership list পাঠানো হয়। Teacher name metadata-তে ব্যক্তিগত নাম হিসেবে যাচাই না হলে channel title কেবল আলাদা channel fallback।

Failed run resume may repeat YouTube fetching, but successfully saved classifications in `discoveryCandidates` are reused and are not sent to AI again for the same run.


### 6. Grouping ও staging

সব batch/seed query একত্র করার পরে প্রতি বৈধ classification-এর group identity SHA-256 hash-এ নেওয়া হয়:

`subjectId + teacherIdentity + language + (matched existing playlist ID OR explicit seed playlist ID) + normalize(canonicalChapter)`

Prompt/schema `canonicalChapter`/`seriesTitle`-কে per-video `lectureNumber`-ээс আলাদা করে; server chapter key-তে Lecture/Part/Chapter numbering-ийг normalize করে। Explicit seed playlist একই source cohort-কে ধরে রাখে, কিন্তু একমাত্র chapter key নয়: canonical chapter আলাদা হলে একই বড় subject playlist-এর ভিডিও আলাদা group হয়। Channel uploads playlist কখনো source grouping key নয়। Playlist-less videos subject + teacher + language + canonical chapter অনুযায়ী group হয়। Fuzzy title similarity দিয়ে আলাদা chapter force-merge হয় না; ambiguous/singleton proposal `Related lectures` review bucket-এ stage হয়। Group-এর class order `lectureNumber` → playlist position → publication date → title। Singleton হলে `groupingReview.requiresSingletonApproval` true থাকে।

একই deterministic `groupKey`-এর pending staging group পরের run-এ নতুন classes পেলে সেখানেই append হয়; `sourceRuns` originating run-গুলো রাখে। Exact existing playlist match থাকলে approval target-এর ID stage-এ সংরক্ষিত হয় এবং publish-এর সময় Subject/language/Teacher মিলিয়ে নতুন ভিডিও existing playlist-এ append হয়—existing playlist metadata বা আগের classes মুছে/overwrite হয় না। Target না থাকলে AI-owned playlist তৈরি হয়। Seed playlist-এর সব page ইতিমধ্যে fetch হয়; target cap-এ cohort না ধরলে defer হয়, পরের run-এ পুনরায় eligible থাকে। Playlist-less search candidate-এ YouTube parent playlist ID না থাকলে arbitrary playlist reverse-lookup করা যায় না।

`topicDescription` ও `playlistDescription` AI-কে core topic summary হিসেবে লিখতে বলা হয়; server-side sanitizer promo-marked lines, URL, email ও phone pattern বাদ দেয়। কেবল বিজ্ঞাপন বা meaningful topic না থাকলে description খালি থাকে; raw YouTube description fallback হয় না। AI `isNonLecture`/`nonLectureReason` flag দিলে reviewer queue-তে সতর্কতা দেখায়।

Group stable `groupKey` দিয়ে `stagingPlaylists`-এ pending item খোঁজে; নতুন হলে originating `runId` দিয়ে তৈরি হয়, existing pending group হলে classes dedupe করে যোগ হয়। Video `classes` array-তে `ytId`, title, canonical chapter, numeric lecture number, ad-free topic description, order/sourcePosition, metadata, non-lecture flag ও confidence থাকে। Playlist proposal-তে title, subjectId, teacherId, optional `targetPlaylistId`, `lang`, source YouTube playlist URL (থাকলে), topic-only description, display order এবং status field থাকে। Staging record-এর নিজস্ব `status` শুরুতে `pending`।

### 7. Review UI ও reviewer actions

`AdminDiscovery` UI-তে daily settings/seeds/API-quota budget, manual run, recent run counters এবং pending Review Queue আছে। Target control-এ preset ও custom positive whole number আছে; UI সর্বোচ্চ 25 video soft overage জানায়। Review Card-এ playlist title, Subject (Year), Teacher, language, description, display order ও total video count দেখা যায়। Video row-তে thumbnail, title, sanitized description, suggested chapter, non-lecture flag ও order থাকে। প্রতিটি row-এর নিচে `Keep` এবং `Remove` আছে; `Remove` confirmation-এর পরে `rejectedVideoIds`-এ স্থায়ীভাবে লিখে। Single-video group-এর জন্য explicit standalone approval checkbox লাগে। AI-suggested Teacher draft-এর name, evidence source/snippet, channel URL ও bio সাজানোভাবে edit করা যায়। Existing Teacher-এর candidate enrichment UI-তে দেখা যায় এবং populated DB fields publish সময় overwrite হয় না।

- **Save edits:** `PUT /api/admin/discovery/staging/[id]`; `playlist`, `classes`, `teacher`, `teacherMode`, `allowSingleton` payload।
- **Remove video:** `POST` action `reject-videos`, `videoIds` সহ; confirmation-এর পর ID `rejectedVideoIds`-এ upsert হয়।
- **Reject playlist:** `POST` action `reject`; সব staged video rejection memory-তে যায়।
- **Approve & Publish:** UI আগে edits PUT করে, পরে POST action `approve` করে।

### 8. Publish behavior

`approveStaging()`-এ:

1. staging status `pending` থেকে `publishing` claim হয়।
2. `targetPlaylistId` থাকলে existing playlist ID, subject, language ও teacher মিলিয়ে যাচাই হয়; অন্যথায় `source: "ai-discovery"`, `discoveryStagingId` দিয়ে নতুন playlist তৈরি হয়। নতুন playlist ও discovery-owned classes সম্পূর্ণ publish না হওয়া পর্যন্ত draft/hidden থাকে।
3. Staged video ID-র class তৈরি/আপডেট হয় `discoveryVideoId` দিয়ে; existing live `ytId` অন্য record-এ থাকলে publish error হয়।
4. Teacher matching/enrichment (শুধু খালি field) বা explicitly evidenced personal name-এর Teacher draft apply হয়; channel title একা নতুন Teacher তৈরি করে না।
5. Existing playlist target হলে আগের class/playlist fields অপরিবর্তিত থাকে; কেবল অনুমোদিত নতুন class যোগ হয়। New playlist path-এ classes ও playlist `published` হয়। Existing draft target draft-ই থাকে। Staging `approved` হয়।
6. শেষে `invalidatePublicData()` হয়। Publish retry idempotency-র জন্য unique sparse `discoveryStagingId`, `discoveryVideoId`, Teacher discovery key এবং `publish` fields ব্যবহৃত হয়; flowটি MongoDB transaction নয়।

### 9. Manual playlist Save/import

Admin-এর [Add Playlist form](../components/admin/AdminPlaylists.js)-এ YouTube URL দিয়ে Save করলে playlist CRUD সফল হওয়ার পর একই Save flow authenticated `/api/admin/sync`-এ `{ playlistId, all: true }` পাঠায়। Route `playlistIdFrom()` দিয়ে ID বের করে, `playlistVideos()`-এ `playlistItems`-এর সব `nextPageToken` page পড়ে এবং `playlist + ytId` pair-keyed upsert চালায়। `sourcePosition` ও `order` playlist position থেকে আসে; ৫ মিনিটের minimum duration নেই। Private/deleted/unavailable (video details না পাওয়া) item বাদ যায়। Cache invalidate হয়; selected playlist `draft` থাকলে public data layer সেটি hidden রাখে। Import failure স্পষ্ট দেখায় যে playlist save হয়েছে কিন্তু video import ব্যর্থ—retry সম্ভব। Admin Classes page-এর 50-item paged import action-ও রাখা হয়েছে, তবে New Playlist Save-এ সেটি দরকার হয় না। বিস্তারিত [03-database-schemas-and-apis.md](./03-database-schemas-and-apis.md)।

