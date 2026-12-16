# Learn Economics: শিক্ষার্থীর শেখার যাত্রা

## উপস্থাপনার মূল কথা

Learn Economics-কে শুধু ভিডিওর তালিকা হিসেবে নয়, বরং অর্থনীতি শেখার জন্য সাজানো একটি উন্মুক্ত learning journey হিসেবে দেখানো যায়: নিজের বিষয় খুঁজে নেওয়া, উপযুক্ত ক্লাস বেছে দেখা, সঙ্গে থাকা নোট বা infographic কাজে লাগানো, আর পরে আবার পড়ায় ফিরে আসা। নিচের বর্ণনাটি repository-তে থাকা public/student-facing UI ও interaction দেখে তৈরি; কোনো কল্পিত সুবিধা এতে যোগ করা হয়নি।

## শিক্ষার্থীর কাজে লাগে—এমন বাস্তব সুবিধা

### ১. এক জায়গায় বিষয়, playlist ও সাম্প্রতিক ক্লাস

`/` Home-এ শিক্ষার্থী Subject, Playlists এবং Latest Classes—এই তিন ধরনের প্রবেশপথ পায়। Subject ও playlist-এর কার্ডে প্রাসঙ্গিক শিরোনাম, শিক্ষক, ভাষা, ক্লাসের সংখ্যা বা ভিডিওর দৈর্ঘ্যের মতো তথ্য দেখা যায়; ক্লাস কার্ড থেকে সরাসরি সেই ক্লাসে যাওয়া যায়। `See All` দিয়ে সম্পূর্ণ Subject বা Playlist তালিকায় যাওয়া এবং `Load More` দিয়ে ধাপে ধাপে আরও উপকরণ দেখা যায়।

**কেন কাজে লাগে:** আজ কী পড়বে তা ঠিক না থাকলেও বিষয় ধরে শুরু করা যায়; আবার নির্দিষ্ট বিষয় না ভেবে সাম্প্রতিক ক্লাস থেকেও নতুন কিছু আবিষ্কার করা যায়। ধাপে ধাপে তালিকা লোড হওয়ায় শুরুতেই বিশাল তালিকার ভিড় হয় না।

### ২. নিজের শিক্ষাবর্ষ অনুযায়ী Home সাজানো

`Profile` প্যানেলের `Student Preferences`-এ শিক্ষার্থী `All`, `Honours 1st Year` থেকে `Honours 4th Year`, অথবা `Masters` বেছে নিতে পারে। পছন্দটি বর্তমান browser-এ রাখা হয়। Home-এ সংশ্লিষ্ট শিক্ষাবর্ষের Subject ও playlist আগে দেখানো হয়, আর Latest Classes-ও সেই বছরের সঙ্গে মেলে এমন বিষয়ের ভিডিও দিয়ে সাজানো/ফিল্টার করা হয়। কোনো নির্দিষ্ট বছরের সঙ্গে মেলা ভিডিও না থাকলে Home সব ভিডিও দেখানোর fallback রাখে।

ঐচ্ছিক `Study notes or preferences` ঘরে নিজের focus area বা department লিখে রাখা যায়; এটি browser-এ সংরক্ষিত ব্যক্তিগত নোট—এটি দিয়ে কনটেন্ট recommendation বা search বদলায় না। Preference মুছতে `Clear Preferences` আছে।

**কেন কাজে লাগে:** প্রথম বর্ষের শিক্ষার্থীকে Masters-এর উপকরণ পেরিয়ে নিজের স্তরের কাছাকাছি বিষয় খুঁজতে কম পরিশ্রম করতে হয়। তবে এটি account-ভিত্তিক নয়, অন্য browser/device-এ নিজে থেকে যাবে না।

### ৩. বিষয় ধরে সাজানো পাঠ্যসামগ্রী

`/subjects`-এ সব উপলভ্য Subject দেখা যায়। একটি Subject খুললে `/subject/{slug}` পৃষ্ঠায় বিষয়টির নাম, পরিচিতি এবং content view পাওয়া যায়:

- `Classes`: বিষয়টির ক্লাস।
- `Playlists`: বিষয়ভিত্তিক সম্পূর্ণ playlist।
- `Notes`: নোট-সহ ক্লাস খুঁজে দেখা।
- `Infographics`: infographic-সহ ক্লাস খুঁজে দেখা।

প্রাসঙ্গিক পৃষ্ঠায় `Teacher` ও `Language` নির্বাচন করে তালিকা সংকুচিত করা যায়; active filter মুছতেও `Clear filters` আছে। দীর্ঘ class তালিকায় `Load More` দিয়ে পরের অংশ আনা যায়। কোনো বিষয়, playlist বা class এখনো না থাকলে UI-তে খালি অবস্থা/`Coming Soon` দেখানো হয়—সব বিষয়ে উপকরণ আছে ধরে নেওয়া ঠিক নয়।

**কেন কাজে লাগে:** Microeconomics, Macroeconomics বা অন্য কোনো বিষয়ের মতো নিজের পড়ার অধ্যায় ধরে শেখা যায়; ভাষা ও শিক্ষক বেছে নেওয়ায় নিজের শেখার পছন্দের সঙ্গে উপকরণ মেলানো সহজ হয়।

### ৪. দ্রুত Search এবং ফলাফল বাছাই

Header-এর Search box-এ লেখা শুরু করলে অল্প বিরতির পর Subject, Playlist ও Class-এর suggestion আসে। `/` চাপলে input-এ focus যায় (যদি অন্য কোনো input-এ টাইপ না করা হয়)। Suggestion থেকে সরাসরি ফলাফলে যাওয়া যায়, অথবা `All results and filters` বেছে `/search?q=...` পৃষ্ঠায় সম্পূর্ণ ফল দেখা যায়।

Search results-এ Subjects, Playlists ও Classes আলাদা ভাগে আসে। Subject, Language, Teacher এবং `Includes`-এর `Notes`/`Infographics` filter প্রয়োগ করা যায়। Filter করা তালিকায় `Load More`-ও আছে।

**কেন কাজে লাগে:** “চাহিদা”, “মুদ্রাস্ফীতি” বা কোনো শিক্ষকের নাম মনে থাকলে পুরো সাইট ঘেঁটে না গিয়ে খোঁজ শুরু করা যায়; দরকার হলে নোট বা infographic-সহ ক্লাসে ফল সীমিত করা যায়।

### ৫. Playlist ধরে ধারাবাহিক ভিডিও ক্লাস

Playlist কার্ডে ক্লাসের সংখ্যা, শিক্ষক, বিষয় ও ভাষার মতো পরিচায়ক থাকে। Playlist-এ গেলে তার প্রথম ক্লাস থেকে Watch view খোলে (`/watch/{playlistId}/{classId}`)। Watch পৃষ্ঠায় পাশে (ছোট পর্দায় নিচে) playlist-এর ক্লাস-তালিকা থাকে; সেখান থেকে অন্য ক্লাসে যাওয়া, `Previous Class`/`Next Class` দিয়ে এগোনো যায়।

ভিডিও player প্রথমে thumbnail ও Play বোতাম দেখায়; শিক্ষার্থী নিজে Play চাপলে embedded video শুরু হয়। ক্লাসের title, description, Subject, views এবং উপলভ্য থাকলে Teacher পরিচিতিও দেখা যায়।

**কেন কাজে লাগে:** একেকটি বিচ্ছিন্ন ভিডিও খোঁজার বদলে একটি playlist ধরে ধারাবাহিকভাবে শেখা যায়। নিজের গতিতে থামা, আগের/পরের ক্লাসে যাওয়া এবং ক্লাসের বিবরণ পড়ে বিষয়টি বোঝা সহজ।

### ৬. দেখা ক্লাস চিহ্নিত করা ও অগ্রগতি বোঝা

Watch view-তে `Mark as watched` চাপলে ক্লাসটি দেখা হয়েছে বলে চিহ্নিত হয়; playlist-এর পাশে কতটি ক্লাস দেখা হয়েছে এবং তার অনুপাতের progress bar দেখা যায়। Playlist বদলালে সর্বশেষ খোলা ক্লাসটি browser-এ মনে রাখা হয়। এই তথ্য থেকে `/saved`-এর `Continue Watching` অংশে ওই playlist-এর সর্বশেষ খোলা ক্লাসের কার্ড পাওয়া যায়।

**মনে রাখুন:** ভিডিও চালানো মাত্রই watched হিসেবে চিহ্নিত হয় না—এটি শিক্ষার্থীকেই বোতাম চেপে করতে হয়। Progress ও Continue Watching browser-local; login বা cloud sync-এর দাবি UI-তে নেই।

**কেন কাজে লাগে:** লম্বা playlist-এ কোথায় ছিলেন তা মনে রাখা এবং নিজের পড়ার ধারাবাহিকতা দৃশ্যমান রাখা সহজ হয়।

### ৭. দরকারি ক্লাস Save করে রাখা

কোনো ক্লাসের Watch view-তে `Save` চাপলে সেটি bookmark হয়। `/saved` পৃষ্ঠার `Saved Classes` অংশে সংরক্ষিত ক্লাসগুলো পাওয়া যায়। আবার প্রয়োজন না হলে `Saved` বোতাম চাপলেই bookmark তুলে দেওয়া যায়।

**কেন কাজে লাগে:** পরীক্ষার আগে পুনরাবৃত্তি, কঠিন কোনো ধারণা পরে দেখা, বা পছন্দের ক্লাসে দ্রুত ফিরে আসার জন্য ব্যক্তিগত shortlist তৈরি হয়। তালিকাটি একই browser-এর local storage-এ থাকে—অন্য device-এ sync হয় না।

### ৮. ক্লাসের সঙ্গে থাকা PDF নোট

Watch view-র `📄 Notes` tab-এ থাকলে সংশ্লিষ্ট ক্লাসের approved PDF নোট দেখা যায়। PDF expand করে পৃষ্ঠার ভেতর preview করা, `Open in new tab` দিয়ে আলাদা করে পড়া, অথবা `Download` করা যায়। নোট না থাকলে সেটিও স্পষ্ট করে দেখায়।

একই tab-এ শিক্ষার্থী `Submit a PDF Note` form দিয়ে সর্বোচ্চ ৪ MB-এর PDF review-এর জন্য জমা দিতে পারে। জমা সফল হলে সেটি সঙ্গে সঙ্গে সবার কাছে প্রকাশিত হয় না; UI জানায় admin approval-এর পর দেখা যাবে।

**কেন কাজে লাগে:** ভিডিওর সঙ্গে লিখিত উপকরণ মিলিয়ে পড়া, পরে দ্রুত revise করা, এবং নিজের তৈরি উপযোগী নোট সহপাঠীদের জন্য জমা দেওয়ার পথ পাওয়া যায়। তবে জমা দেওয়া মানেই প্রকাশ পাওয়া নয়।

### ৯. Infographic দিয়ে ধারণা দেখা ও ডাউনলোড

কোনো ক্লাসে infographic যুক্ত থাকলে Watch view-তে `🖼 Infographics` tab আসে। ছবি বড় করে খোলা যায় এবং `Download` দিয়ে সংরক্ষণ করা যায়। Search ও Subject view থেকেও infographic-সহ ক্লাস আলাদা করে খোঁজা যায়।

**কেন কাজে লাগে:** অর্থনীতির ধারণা, সম্পর্ক বা তুলনা ছবি দিয়ে বোঝার সুযোগ তৈরি হয়; দ্রুত পুনরালোচনা বা presentation প্রস্তুতিতেও infographic উপকারী হতে পারে—যদি সংশ্লিষ্ট ক্লাসে সেটি দেওয়া থাকে।

### ১০. শিক্ষক পরিচিতি, পাঠ-পরিবেশ ও navigation

শিক্ষকের তথ্য যুক্ত থাকলে Watch view-তে Teacher tab-এ নাম, bio, ছবি বা subscriber সংখ্যা দেখা যেতে পারে; `View YouTube channel` দিয়ে তাঁর channel-এ যাওয়া যায়। Header-এর theme বোতামে Light/Dark mode বদলানো যায় এবং নির্বাচন browser-এ মনে রাখা হয়। Desktop-এ sidebar এবং mobile-এ bottom navigation দিয়ে Home, Subjects, Saved, Feed ও Profile-এ যাওয়া যায়; sidebar ছোট বা বড় করাও যায়।

**কেন কাজে লাগে:** কোন শিক্ষকের পাঠ দেখছেন তা বোঝা ও তাঁর আরও উপকরণে যাওয়া যায়। নিজের আলো-পরিবেশে পড়ার UI বেছে নেওয়া এবং ফোন/কম্পিউটারে সহজে নেভিগেট করাও সুবিধাজনক।

## ১০-slide-এ বলার storytelling arc

**মূল গল্প:** পরীক্ষার চাপের মধ্যে কোন অধ্যায় থেকে শুরু করব, উপযুক্ত ভাষার ক্লাস কোথায় পাব, গুরুত্বপূর্ণ নোট কীভাবে রাখব—এসব নিয়ে দ্বিধায় থাকা একজন Economics শিক্ষার্থী ধীরে ধীরে নিজের পড়ার পথ খুঁজে পায়। Learn Economics তাকে এক বসায় সব সমস্যার জাদুকরি সমাধান দেয় না; বরং বিষয় খোঁজা, ক্লাস বাছা, শেখা, আবার ফিরে আসা—এই কাজগুলো সহজ করে।

1. **চ্যালেঞ্জ — “কোথা থেকে শুরু করব?”**  
   শিক্ষার্থী syllabus খুলে দেখে, কিন্তু ছড়িয়ে থাকা ভিডিও ও উপকরণের মধ্যে কোনটি নিজের স্তরের তা ঠিক করতে পারে না। এই দৈনন্দিন সমস্যাটিই গল্পের শুরু।
2. **প্রথম দরজা — Home**  
   Learn Economics খুলে Subject, Playlists ও Latest Classes একসঙ্গে দেখে। নানা ধরনের শুরু করার পথ আছে—বিষয় জানা থাকলে Subject, না থাকলে সাম্প্রতিক ক্লাস।
3. **নিজের স্তর চিনে নেওয়া — Student Preferences**  
   শিক্ষার্থী নিজের Academic Year বেছে নেয়। Home-এ তার স্তরের সঙ্গে মেলা বিষয় ও ক্লাস আগে আসে; সে বুঝতে পারে পড়ার জায়গা নিজের প্রয়োজন অনুযায়ী গুছিয়ে নিতে পারে।
4. **একটি অধ্যায় বেছে নেওয়া — Subject page**  
   Subject তালিকা থেকে নিজের প্রয়োজনের বিষয় খোলে; Classes, Playlists, Notes বা Infographics view দেখে এবং Teacher/Language filter দিয়ে উপযুক্ত পথ বেছে নেয়।
5. **খুঁজে পাওয়া — Search**  
   অধ্যায় বা শিক্ষকের নাম মনে থাকলে Search ব্যবহার করে। Suggestion থেকে ক্লাসে যায়, অথবা Notes/Infographics-সহ ফল filter করে।
6. **শেখা শুরু — Playlist ও Watch**  
   Playlist খুলে প্রথম ক্লাস দেখে, অথবা class list থেকে নির্দিষ্ট পাঠ বেছে নেয়। Description পড়ে এবং Previous/Next দিয়ে ধারাবাহিকভাবে এগোয়।
7. **ভিডিওর বাইরে শেখা — Notes ও Infographics**  
   একই ক্লাসের PDF note preview/download করে; infographic থাকলে দেখে বা download করে। নিজের কাছে উপযোগী PDF থাকলে review-এর জন্য জমা দেয়।
8. **নিজের অগ্রগতি — Watched ও Saved**  
   শেষ করা ক্লাস `Mark as watched` করে; playlist progress দেখে। গুরুত্বপূর্ণ ক্লাস Save করে, ফলে পরে `/saved` থেকে ফিরতে পারে।
9. **বিরতির পর ফেরা — Continue Watching**  
   পড়া থামিয়ে দেওয়ার পর `/saved`-এর Continue Watching থেকে শেষ খোলা ক্লাসে ফিরে আসে। Browser-local progress তাকে নিজের ধারাবাহিকতা ধরে রাখতে সাহায্য করে।
10. **সমাপনী — শেখার নিজের পথ তৈরি**  
    শিক্ষার্থী বুঝতে পারে, প্ল্যাটফর্মটি তাকে নির্দিষ্ট এক নিয়মে বেঁধে দেয় না: বিষয় ধরে, Search দিয়ে, বা Playlist ধরে শুরু করা যায়। পরের পদক্ষেপ—আরেকটি ক্লাস দেখা, নোট revise করা, বা কঠিন ধারণায় ফেরত যাওয়া—তার নিজের হাতে।

## Screenshot ও live demo guide

উপস্থাপনায় screenshot নিলে আগে বাস্তব data-সহ একটি subject, playlist এবং class বেছে নিন। কোনো view-তে content না থাকলে সেটিকে বাস্তব ফল হিসেবে দেখান; অন্য কোনো feature আছে এমন ভান করবেন না। নিচের ক্রমে audience-কে একই শিক্ষার্থীর যাত্রায় নিয়ে যাওয়া যায়।

| Slide | যে view-টি ধারণ করবেন | শ্রোতাকে কী দেখাবেন |
|---|---|---|
| 1 | `/` Home-এর উপরের অংশ | Subject, Playlist, Latest Classes—“কোথা থেকে শুরু করব?” প্রশ্নের কয়েকটি বাস্তব পথ। |
| 2 | Header-এর `Profile` dialog | Academic Year বাছাই; বলুন এটি বর্তমান browser-এ থাকে, আর Study notes/preferences কেবল ব্যক্তিগত local note। |
| 3 | `/subjects` | বিষয়ভিত্তিক তালিকা; তারপর নির্বাচিত `/subject/{slug}`-এর banner ও content tabs। |
| 4 | Subject page-এর `Notes` বা `Infographics` view এবং Teacher/Language filter | উপকরণের ধরন ও filter-এর বাস্তব ব্যবহার। Demo-র জন্য এমন subject নিন যেখানে ফল আছে। |
| 5 | Header Search-এর suggestion dropdown, তারপর `/search?q=...` | দ্রুত suggestion, `/` keyboard shortcut, এবং full results-এ Subject/Language/Teacher/Includes filter। |
| 6 | Playlist থেকে খোলা `/watch/{playlistId}/{classId}` | Player, playlist class list, Description এবং Previous/Next। ভিডিও শুরু করতে Play চাপুন। |
| 7 | Watch view-র `📄 Notes` tab | Approved PDF preview, Open in new tab/Download; ঐচ্ছিকভাবে submission form ও approval notice দেখান। |
| 8 | Watch view-র `🖼 Infographics` tab (যদি থাকে) | ছবিটি এবং Download action। ক্লাসে infographic না থাকলে অন্য বাস্তব ক্লাস বেছে নিন। |
| 9 | Watch view-তে `Mark as watched` ও `Save` চাপার পর playlist sidebar | Progress bar ও watched indicator; বোঝান watched state manual। |
| 10 | `/saved` | Continue Watching ও Saved Classes—গল্পের শুরুতে শেখা শিক্ষার্থী কীভাবে পরে আবার ফিরে আসে। |

### উপস্থাপকের জন্য নির্ভুলতার নোট

- `/feed` বর্তমানে **Coming Soon** পৃষ্ঠা। সেখানে notes share, economics blog বা discussion-কে চালু সুবিধা হিসেবে দেখাবেন না; সেগুলো পৃষ্ঠায় ভবিষ্যৎ পরিকল্পনা হিসেবে উল্লেখ আছে।
- `Profile` dialog-এ student account/profile creation-ও **Coming Soon**। Academic Year ও preference text browser-এ localStorage-এ থাকে; account sync নেই।
- Save, watched progress, last-opened class, theme ও Student Preferences এই browser-এ সংরক্ষিত। উপস্থাপনার আগে একই browser-এ demo প্রস্তুত করুন এবং audience-কে local-only সীমাবদ্ধতা জানান।
- Notes/Infographics কেবল যেসব ক্লাসে যুক্ত আছে সেখানেই দেখা যাবে; submitted PDF review/approval-এর আগে Approved Notes-এ দেখা যায় না।
- Home-এ কোনো Subject বা playlist-এর কার্ড/ফল নেই মানেই সব বিষয় অসম্পূর্ণ নয়—কনটেন্ট উপলভ্যতা একেক বিষয়ের জন্য আলাদা হতে পারে।
