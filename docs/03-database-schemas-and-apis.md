# Database Schema ও API Reference

এই reference-এ field list বর্তমান code path থেকে এসেছে। MongoDB collections-এর জন্য project-এ centralized validator/schema declaration নেই; `subjects`, `playlists`, `classes`, `teachers` field-এর অনেকগুলো [`lib/schema.js`](../lib/schema.js)-এর admin form schema দিয়ে নির্ধারিত, আর discovery-specific record [`lib/discovery.js`](../lib/discovery.js)-এ তৈরি হয়। Extra metadata তাই source অনুসারে ভিন্ন হতে পারে।

## Collection এবং document reference

### `subjects`

Admin entity `subjects`; primary fields:

| Field | অর্থ / ব্যবহার |
|---|---|
| `_id` / serialized `id` | MongoDB ObjectId; admin payload-এ `id` string |
| `name` | Subject-এর প্রধান নাম; required |
| `nameBn` | Bangla Name; optional |
| `slug` | lowercase English/numbers/hyphens; required, unique check API-তে |
| `academicYear` | `All`, `Honours 1st Year`, `Honours 2nd Year`, `Honours 3rd Year`, `Honours 4th Year`, `Masters` |
| `icon`, `color`, `imageUrl` | Subject display fields |
| `description` | Admin description |
| `syllabusNotes` | Syllabus Notes; optional |
| `order` | display ordering |
| `createdAt` | generic entity POST-এ তৈরি হয় |

Discovery catalog-এ পাঠায়: `id`-কে `subjectId` নাম দিয়ে, `name`, `nameBn`, `academicYear`, `slug`, `description`, `syllabusNotes`। Discovery কোনো Subject create করে না।

### `playlists`

Generic form/API-র fields:

`title`, `subjectId`, `teacherId`, `lang` (`বাংলা` অথবা `English`), `ytPlaylistUrl`, `description`, `order`, `status` (`published`/`draft`), `createdAt`।

AI publish path-এ অতিরিক্ত fields:

| Field | ব্যবহার |
|---|---|
| `source` | `"ai-discovery"` |
| `discoveryStagingId` | সংশ্লিষ্ট staging ObjectId-এর string; retry lookup |
| `createdAt` | playlist create time |

নতুন AI playlist approval চলাকালে `draft`, সব classes প্রস্তুত হওয়ার পরে `published` হয়। Staging-এর optional `targetPlaylistId` exact existing playlist approval-এ ব্যবহার হয়; existing playlist-এর metadata বা আগের classes overwrite/delete হয় না। Subject ও Teacher ID string হিসেবে রাখা হয়।

### `classes`

Generic class form-এর input: `title`, `playlistId`, optional `subjectId`, YouTube URL (`yt` input থেকে `ytId` তৈরি), optional `description`, `notePdfUrl`, `status`; `order` field class form-এ নেই।

Discovery publish-এ class fields:

| Field | ব্যবহার |
|---|---|
| `title` | reviewer-edited video title |
| `playlistId`, `subjectId` | live playlist ও locked Subject |
| `ytId` | YouTube video ID |
| `discoveryVideoId` | discovery idempotency/unique sparse index |
| `description` | reviewer-edited description |
| `tags` | metadata tags comma-joined |
| `notePdfUrl` | initial empty string |
| `infographicUrls` | initial empty array |
| `order` | reviewer-edited display order |
| `lectureNumber`, `canonicalChapter`, `seriesTitle` | Discovery ordering and canonical topic/series metadata; lecture number is kept separate from chapter grouping |
| `status` | insert-এর সময় `draft`, successful publish শেষে `published` |
| `discovery` | source YouTube metadata snapshot |
| `createdAt` | insert time |

Manual YouTube playlist import অতিরিক্ত `views`, `duration`, `statsAt`, `sourcePosition`, `source: "youtube-playlist-import"` store করে; `order = sourcePosition + 1`. Manual importer short video duration filter করে না; unavailable/private/deleted item বাদ দেয়। `classes` schema code path-ভেদে বাড়তে পারে; উপরোক্ত list একটিমাত্র MongoDB-enforced schema নয়।

### `teachers`

Generic Teacher form: `name` (required), `bio`, `channelUrl`, `photoUrl`। Discovery-related/অন্যান্য দেখা fields:

| Field | ব্যবহার |
|---|---|
| `channelId` | YouTube channel match |
| `profileStatus` | নতুন draft-এর `"placeholder"`; admin edit-এ checklist সম্পূর্ণ হলে `"complete"` |
| `missingFields` | যেমন `name`, `channelUrl`, `bio`, `photoUrl` |
| `discoverySource` | নতুন Teacher draft-এ `"youtube"` |
| `discoveryStagingId` | draft provenance / unique sparse identity |
| `discoveryTeacherKey` | channel-based বা normalized-name-based retry/dedupe key |
| `subscribers`, `statsAt` | existing statistics refresh workflow |

Discovery-র new profile `photoUrl: ""` রাখে; UI fallback avatar icon ব্যবহার করে। Existing Teacher enrichment কেবল empty `channelId`, `channelUrl`, `bio` fill করে; populated field overwrite করে না। Staging-এ `channelName` আলাদা fallback; verified personal name ছাড়া channel title থেকে Teacher draft তৈরি হয় না।

### `discoveryRuns`

| Field | অর্থ |
|---|---|
| `_id` / `id` | Run identity |
| `trigger` | `"manual"` অথবা `"cron"` |
| `status` | `queued`, `running`, `completed`, `failed` |
| `settingsSnapshot` | run শুরুতে ব্যবহৃত normalized settings |
| `counters` | `fetched`, `alreadyInDb`, `alreadyStaged`, `rejected`, `filtered`, `newUnique`, `processed`, `staged`, `deferredByTarget`, `quotaEstimate`; execution চলাকালে `unmatchedSubjects`, `stagingGroups`, `dailyTarget`, `dailyCapacity`, `targetOverage`, `selectedThisRun`, `nonLecture` |
| `completedBatches` | সর্বশেষ counter update অনুযায়ী processed 25-video batch সংখ্যা |
| `error` | failure message |
| `createdAt`, `updatedAt`, `startedAt`, `completedAt` | lifecycle times |

Run counter-এ actual fetch count; “newUnique” হলো eligible এবং live/staging/rejected থেকে বাদ-পড়া ID-র সংখ্যা।

### `stagingPlaylists`

| Field | অর্থ |
|---|---|
| `_id` / `id` | Staging identity |
| `runId` | originating discovery run string ID |
| `groupKey` | subject + teacher + language + exact target/source playlist scope + canonical chapter থেকে deterministic, run-independent hash |
| `status` | `pending`, `publishing`, `approved`, `rejected` |
| `source.key`, `source.playlistId` | `source.key: "discovery"`; group-এর সব video একই explicit seed playlist থেকে হলে ID, channel uploads/query হলে empty |
| `sourceRuns[]` | একই pending group-এ class যোগ করা originating run IDs |
| `playlist` | proposed live playlist fields: `title`, `subjectId`, `teacherId`, optional staging-only `targetPlaylistId`, `lang`, `ytPlaylistUrl`, `description`, `order`, `status` |
| `subjectSnapshot` | review snapshot: `id`, `name`, `nameBn`, `academicYear` |
| `teacher` | `existingTeacherId`, verified personal `name`, separate `channelName`, missing-field-only `updates`, optional evidenced personal-name `draft`, `missingFields`, `evidence: { name, source, excerpt }` |
| `classes[]` | `ytId`, `title`, sanitized topic-only `description`, `canonicalChapter`, `seriesTitle`, `suggestedChapterTitle`, `lectureNumber`, `order`, `sourcePosition`, `metadata`, `confidence` |
| `classes[].metadata` | YouTube metadata plus source kind/memberships, source playlist ID/position, `isNonLecture`, `nonLectureReason` |
| `relatedPlaylists[]` | সম্ভাব্য existing playlist reference `{ id, title, ytPlaylistUrl }`; exact matched target থাকলে reviewer approval-এ নতুন classes সেখানে append হয় |
| `groupingReview` | related-topic bucket/singleton warning; singleton-এর জন্য `requiresSingletonApproval: true` |
| `allowSingleton` | reviewer-এর explicit confirmation; classes একটিমাত্র হলে approval API এটি require করে |
| `publish.playlistId` | created live playlist ID |
| `publish.teacherId` | resolved Teacher ID |
| `publish.classIds[]` | `{ id, ytId }` retry mapping |
| `publishError` | last publish attempt error |
| `createdAt`, `updatedAt`, `publishedAt` | staging timestamps |

Staging row-তে `classes` array-এর items `order` অনুযায়ী response serialization-এ sort হয়। Playlist field-এর inner `status` initial proposal-তে `"published"` value হতে পারে; staging queue state আলাদা outer `status` field দ্বারা নির্ধারিত।

### `rejectedVideoIds`

প্রতি rejected video-র unique `videoId`, `reason: "admin-rejected"`, `rejectedAt`, `stagingId` থাকে। `videoId`-তে unique index আছে; upsert-এ আগের rejection reason overwrite হয় না।

### `discoveryCandidates`

Batch classification durable করে run resume-এ একই video-কে পুনরায় AI-তে না পাঠানোর intermediate collection:

| Field | অর্থ |
|---|---|
| `runId`, `videoId` | Origin run ও YouTube ID; pair-এ unique index |
| `video` | Classification-এ ব্যবহৃত YouTube/channel metadata snapshot |
| `classification` | AI output row; output না এলে `null` |
| `createdAt`, `expiresAt` | Candidate record 90 দিনের TTL-এ expire হয় |

এ collection staging/live content নয়; future-run dedupe-এর source of truth হলো `classes`, `stagingPlaylists` ও `rejectedVideoIds`।

### `settings`

Discovery config document-এর selector `{ key: "youtubeDiscovery" }`:

| Field | default / সীমা |
|---|---|
| `enabled` | default `false`; cron run বন্ধ/চালু করে; manual trigger এতে বাধা পায় না |
| `dailyTarget` | default 200; preset 100, 200, 300, 400, 500 অথবা custom positive safe integer |
| target allowance | `discoveryDailyUsage`-এর daily reservation cap `dailyTarget + 25`; target hard cutoff নয় |
| `dailyQuotaBudget` | default 8000; allowed 1000, 2500, 5000, 8000 |
| `seedQueries` | সর্বোচ্চ 20, প্রতিটি 120 character পর্যন্ত |
| `seedChannels` | সর্বোচ্চ 50, channel ID বা `/channel/UC…` URL |
| `seedPlaylists` | সর্বোচ্চ 50, playlist ID বা `list=` URL |
| `scheduleTime` | normalized fixed string `"09:00"` |
| `timezone` | normalized fixed string `"Asia/Dhaka"` |
| `updatedAt` | last settings save |

একই `settings` collection-এ statistics cron `{ key: "youtubeStatsSync", completedAt }` লেখে। Provider keys settings document-এ থাকে না; environment variables-এ থাকে।

### অতিরিক্ত discovery collections

কোড প্রথম discovery request-এর আগে indexes বানায়:

- `discoveryLocks`: `_id: "youtubeDiscovery"`, `runId`, `expiresAt`; lock lease 30 minutes।
- `discoveryDailyUsage`: `day` (Asia/Dhaka date), `videoId`, `runId`, `createdAt`, `expiresAt`; `(day, videoId)` unique এবং TTL index 90 দিনের expiry set করে। Daily target reservation/দৈনিক পুনঃprocessing ঠেকায়।
- `discoveryDailyQuota`: `day`, accumulated `units`, `expiresAt`; day unique ও TTL index। Request-এর আগে quota cost reserve করে।
- `classes`: `{ playlistId, ytId }` unique partial index কেবল `source: "youtube-playlist-import"` docs-এ প্রয়োগ হয়; existing class docs index-এ বাধা দেয় না।

## Admin ও Cron API routes

সব `/api/admin/discovery/*` route `isAdmin()` cookie/session check করে। Unauthorized response সাধারণত `401 { "error": "Unauthorized" }`। Cron discovery route admin cookie নয়, strict Bearer secret নেয়।

### Discovery settings

`/api/admin/discovery/settings`

| Method | Request | Success response |
|---|---|---|
| `GET` | নেই | `{ settings, providers: { gemini: boolean, openRouter: boolean } }` |
| `PUT` | `enabled`, `dailyTarget`, `dailyQuotaBudget`, `seedQueries`, `seedChannels`, `seedPlaylists` | `{ settings }` |

`PUT` `dailyTarget` positive whole number এবং seed count/length/format validate করে। `scheduleTime` ও `timezone` fixed; client value দিয়ে schedule বদলায় না। Errors `400 { error }`; GET read error `500`।

### Runs

`/api/admin/discovery/runs`

| Method | Request | Success response |
|---|---|---|
| `GET` | নেই | `{ runs: [...] }`, সর্বোচ্চ 10 recent |
| `POST` | body নেই | `{ run: completedRun }`; failure-এ `500 { error, run }` (run create হয়ে থাকলে) |

`/api/admin/discovery/runs/[id]`

| Method | Request | Success response |
|---|---|---|
| `GET` | path `id` | `{ run }`, না থাকলে 404 |
| `POST` | body নেই | `{ run }`; failure-এ `{ error, run }` |

`POST` completed ছাড়া যেকোনো run-কে execute/resume করার চেষ্টা করে; completed run অপরিবর্তিত ফিরিয়ে দেয়। Route `maxDuration = 300` ঘোষণা করে।

### Staging list ও actions

`GET /api/admin/discovery/staging?status=pending&skip=0&limit=20`

- Allowed status: `pending`, `approved`, `rejected`, `publishing`, `all`; invalid/missing status default `pending`।
- `skip` minimum 0; `limit` 1–50, default 20।
- Response `{ rows: [...], total }`, newest-first।

`/api/admin/discovery/staging/[id]`

| Method | Body | Response / behavior |
|---|---|---|
| `PUT` | `{ playlist, classes, teacher, teacherMode, allowSingleton }` | `{ item }`; pending item update করে; classes একটিমাত্র হলে `allowSingleton: true` explicit confirmation save করতে হয় |
| `POST` | `{ "action": "approve" }` | `{ playlistId }`; publish flow |
| `POST` | `{ "action": "reject" }` | `{ rejected, remaining }`; playlist-এর video reject |
| `POST` | `{ "action": "reject-videos", "videoIds": ["..."] }` | `{ rejected, remaining }`; নির্বাচিত video reject |

PUT-এ playlist title, existing `subjectId`, language এবং at least one valid class required। `teacherMode` হলো `existing`, `draft`, `none`; classes staging-এর existing IDs-এর subset, duplicate IDs নয়। Video descriptions server-side ad/promo/link sanitizer পার হয়ে save হয়। Draft Teacher-এ `name`, `bio`, `channelUrl`, `channelId` edit হয়; `photoUrl` empty-তেই থাকে। Per-video `Remove`-এর জন্য `reject-videos` action আগের মতোই `rejectedVideoIds`-এ permanent rejection লেখে; UI confirmation দেখায়।

### Scheduled discovery Cron

`GET /api/cron/youtube-discovery`

- Header: `Authorization: Bearer <CRON_SECRET>`।
- `CRON_SECRET` unset/empty হলে 401—এটি fail-closed।
- Enabled না হলে `{ skipped: true, reason }`।
- Successful execution `{ run }`; error `500 { error }`।
- `dynamic = "force-dynamic"`, `maxDuration = 300`।
- `vercel.json`: daily cron `0 3 * * *` UTC.

### Existing stats Cron (context)

`GET /api/cron/sync-stats`

- `CRON_SECRET` **set** থাকলে Bearer match check হয়; unset থাকলে route secret check bypass করে—Discovery Cron-এর থেকে আলাদা legacy behavior।
- 72 hours-এর মধ্যে আগে complete হলে `{ skipped: true }`।
- অন্যথায় classes এবং Teacher channel subscribers refresh করে; response `{ classes, teachers }`; `settings`-এ `youtubeStatsSync.completedAt` লেখে ও public cache invalidate করে।
- `vercel.json` schedule `0 0 */3 * *`।

## Existing Admin CRUD/import routes ও cache

- `/api/admin/[entity]` authenticated Admin-এর generic entity `GET`/`POST`; `entity` `lib/schema.js`-এ registered হতে হয়। Subject POST duplicate slug প্রত্যাখ্যান করে। Successful POST `invalidatePublicData()` চালায়।
- `/api/admin/[entity]/[id]`: authenticated `PUT`/`DELETE`; Subject/playlist delete সংশ্লিষ্ট live classes delete করতে পারে। Successful update/delete cache invalidate করে।
- Admin-এর New Playlist form-এ URL দিয়ে Save করলে playlist CRUD response-এর ID নিয়ে `/api/admin/sync`-এ `{ playlistId, all: true }` POST হয়; আলাদা Import action আর দরকার হয় না। URL না থাকলে শুধু playlist save হয়। Import failure হলে playlist save সফল হলেও failure আলাদা করে UI-তে দেখায় এবং retry করা যায়।
- `/api/admin/sync` authenticated `POST { playlistId, all?: true, offset?, limit? }`; playlist URL থেকে সব `playlistItems` page (`nextPageToken`) পড়ে এবং `videos` API-তে available items যাচাই করে। Manual import-এ `duration < 300s` বাদ যায় না; private/deleted/unavailable item বাদ, `playlistId + ytId` pair-keyed upsert, source position/order সংরক্ষণ, classes `published`, এবং import write শেষে public cache invalidate হয়। `all: true` হলে একবারে সব available videos; response `{ added, total, offset: total, hasMore: false }`। `all` বাদ থাকলে Classes page-এর compatibility action 50-item window (`offset`, `limit`) নেয় এবং `{ added, total, offset, hasMore }` ফেরত দেয়। **এটি AI staging workflow নয়।**
- `invalidatePublicData()` [`lib/cache.js`](../lib/cache.js)-এ Next cache tag `public-data` revalidate করে। Discovery success publish শেষে এবং partially published record লুকানোর সময় এটি call হয়; complete published-content edit-এর cache refresh তাই live public data update-এর অংশ।
- `components/admin/AdminNav.js`-এর AI Discovery badge count `adminCounts()`-এ `stagingPlaylists` status `pending` count থেকে আসে।

## Environment variable reference

Variable name documentation-এ রাখা নিরাপদ; **বাস্তব value কখনো docs-এ কপি করবেন না**:

- `MONGODB_URI`, `MONGODB_DB`
- `ADMIN_PASSWORD`, `SESSION_SECRET`
- `YOUTUBE_API_KEY`, `CRON_SECRET`
- `GEMINI_API_KEY`, optional `GEMINI_MODELS`
- `OPENROUTER_API_KEY`, `OPENROUTER_FREE_MODELS`

`GEMINI_MODELS` ও `OPENROUTER_FREE_MODELS` comma-separated model identifiers। `.env.example`-এ credential value থাকা উচিত নয়।

