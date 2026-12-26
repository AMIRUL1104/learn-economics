// Admin Guide text. Both languages keep the same sections in the same order.
export const GUIDE = {
  "en": {
    "title": "Admin Guide",
    "contents": "Guide contents",
    "open": "Open this area",
    "sections": [
      {
        "id": "channels",
        "title": "Add channels and bulk JSON import",
        "href": "/admin/channels",
        "points": [
          "Open Channels, then Add / Import Channels (JSON). Paste one object or an array, at most 25 channels at a time.",
          "Every row needs a title, plus a channelId (UC…), an @handle or a channel URL. Names alone are never searched on YouTube.",
          "The title must match the YouTube channel title closely, a given handle must match too, and a teacherId must belong to an existing teacher. Mismatched rows are not saved.",
          "channelId, handle, url, title, teacherId and notes must be text. tags must be a list of text.",
          "Channels already added, or listed twice in the same paste, are rejected. Fix the listed errors before saving, then read the per-row report."
        ]
      },
      {
        "id": "import",
        "title": "Import all, one or several playlists",
        "href": "/admin/channels",
        "points": [
          "Import All Playlists stages every public playlist of the channel. Nothing is live until you publish.",
          "For one or several playlists, tick only those, then use Analyze Selected and Approve & Publish.",
          "To add a single playlist without a channel, use All Playlists, then New Playlist, with its YouTube playlist URL.",
          "Reopening a channel uses saved data. Force Refresh / Re-scan asks YouTube again: it adds new playlists and re-fetches unanalyzed or failed ones."
        ]
      },
      {
        "id": "actions",
        "title": "Include, Reuse Notes, Skip",
        "href": "/admin/channels",
        "points": [
          "Include publishes the video in this playlist.",
          "Reuse Notes is offered for videos already in the database. It publishes the video and copies the existing notes, infographics, description and tags.",
          "Skip leaves the video out of this import only (saved in skippedYtIds). It never deletes a live video.",
          "Skip All Already in DB applies to the ticked playlists, or to all shown playlists if none are ticked. Reuse Notes choices are kept."
        ]
      },
      {
        "id": "overlaps",
        "title": "Already in DB and publish blockers",
        "href": "/admin/channels",
        "points": [
          "Already in DB is a warning. Included duplicates are added again unless you skip them.",
          "Publishing is blocked by: no analysis, every video skipped, no video assigned to a chapter, or a chapter without a subject or a real title.",
          "It is also stopped if duplicates or rejected videos changed since staging. Review the item and publish again.",
          "Use the fix button next to the reason: Skip All Duplicates, Generate Chapter Titles with AI, Analyze or Open Review."
        ]
      },
      {
        "id": "review",
        "title": "Analyze, tags and review",
        "href": "/admin/playlists",
        "points": [
          "Tick playlists and press Analyze Selected. One AI pass groups videos into chapters and suggests subject(s) and year(s) for each chapter. It reads titles only.",
          "Check every chapter. Publishing confirms the suggestions. A chapter with no year ticked follows its subject's year.",
          "Re-run Analyze replaces your edits for that playlist, and you are asked first.",
          "For a published playlist open its menu in All Playlists: Re-analyze, View public or Hide from site. Re-analyze changes nothing until Apply, and never deletes videos.",
          "If only the subject or year is wrong, use Edit. It costs no AI quota."
        ]
      },
      {
        "id": "recovery",
        "title": "Live updates and safe recovery",
        "href": "/admin",
        "points": [
          "Sidebar counts and reports refresh after publishing, editing and skipping.",
          "Channel, status filter, search and open item are kept in the URL, so reload and Back/Forward restore them.",
          "Unsaved review drafts are kept in this browser tab only. Closing the tab loses them; saved choices are in the database.",
          "If processing is paused or fails (quota or AI limits), reopen the channel and press Resume processing after the time shown."
        ]
      },
      {
        "id": "subjects",
        "title": "Subjects and thumbnails",
        "href": "/admin/subjects",
        "points": [
          "Drag a 16:9 PNG, JPG or WebP onto the image box, or press Choose Image. Nothing is uploaded until you press Save.",
          "Remove Image or Replace Image, then Save, also deletes the old file from storage, unless another record still uses it.",
          "Deleting a subject also deletes its playlists and classes."
        ]
      },
      {
        "id": "discovery",
        "title": "AI Discovery",
        "href": "/admin/channels",
        "points": [
          "AI Discovery is switched off, including its daily job. Import videos through Channels."
        ]
      }
    ]
  },
  "bn": {
    "title": "অ্যাডমিন গাইড",
    "contents": "সূচিপত্র",
    "open": "এই অংশে যান",
    "sections": [
      {
        "id": "channels",
        "href": "/admin/channels",
        "title": "চ্যানেল যোগ ও bulk JSON import",
        "points": [
          "Channels খুলে Add / Import Channels (JSON) চাপুন। একটি object বা array paste করুন, একবারে সর্বোচ্চ ২৫টি চ্যানেল।",
          "YouTube-এর চ্যানেল title-এর সাথে আপনার title প্রায় মিলতে হবে, handle দিলে সেটিও মিলতে হবে, আর teacherId দিলে সেই teacher থাকতে হবে। না মিললে row save হয় না।",
          "প্রতিটি row-তে title এবং channelId (UC…), @handle বা channel URL-এর যেকোনো একটি লাগবে। শুধু নাম দিয়ে YouTube-এ খোঁজা হয় না।",
          "channelId, handle, url, title, teacherId ও notes হবে text; tags হবে text-এর list।",
          "আগে যোগ করা বা একই paste-এ দুবার থাকা চ্যানেল বাতিল হয়। Save-এর আগে error ঠিক করুন, পরে row ধরে report পড়ুন।"
        ]
      },
      {
        "id": "import",
        "href": "/admin/channels",
        "title": "সব, একটি বা কয়েকটি playlist import",
        "points": [
          "Import All Playlists চ্যানেলের সব public playlist staging-এ আনে। Publish না করা পর্যন্ত কিছু live হয় না।",
          "একটি বা কয়েকটি চাইলে শুধু সেগুলো tick করে Analyze Selected, তারপর Approve & Publish চাপুন।",
          "চ্যানেল ছাড়া একটি playlist যোগ করতে All Playlists → New Playlist-এ YouTube playlist URL দিন।",
          "চ্যানেল আবার খুললে saved data দেখায়। Force Refresh / Re-scan নতুন playlist আনে এবং unanalyzed বা failed গুলো আবার fetch করে।"
        ]
      },
      {
        "id": "actions",
        "href": "/admin/channels",
        "title": "Include, Reuse Notes, Skip",
        "points": [
          "Include: video-টি এই playlist-এ publish হবে।",
          "Reuse Notes: DB-তে আগে থেকে থাকা video-র notes, infographics, description ও tags copy করে publish হয়।",
          "Skip: শুধু এই import থেকে বাদ যায় (skippedYtIds-এ থাকে)। Live video কখনো delete হয় না।",
          "Skip All Already in DB tick করা playlist-গুলোতে চলে; কিছু tick না থাকলে দেখানো সবগুলোতে। Reuse Notes বাছাই বদলায় না।"
        ]
      },
      {
        "id": "overlaps",
        "href": "/admin/channels",
        "title": "Already in DB ও publish blocker",
        "points": [
          "Already in DB একটি warning। Skip না করলে duplicate আবার যোগ হবে।",
          "Publish আটকায় যদি: analyze না করা থাকে, সব video skip করা হয়, কোনো video chapter-এ না থাকে, বা chapter-এর subject কিংবা আসল title না থাকে।",
          "Staging-এর পরে duplicate বা rejected video-র অবস্থা বদলালেও আটকাবে। Review করে আবার publish করুন।",
          "কারণের পাশের button ব্যবহার করুন: Skip All Duplicates, Generate Chapter Titles with AI, Analyze বা Open Review।"
        ]
      },
      {
        "id": "review",
        "href": "/admin/playlists",
        "title": "Analyze, tag ও review",
        "points": [
          "Playlist tick করে Analyze Selected চাপুন। AI এক ধাপেই chapter ভাগ করে এবং প্রতি chapter-এর subject ও year suggest করে। এটি শুধু title পড়ে।",
          "প্রতিটি chapter যাচাই করুন। Publish করলে suggestion confirm হয়। কোনো year tick না থাকলে subject-এর year ধরা হয়।",
          "Re-run Analyze আপনার আগের edit বদলে দেয়; তার আগে জিজ্ঞেস করা হবে।",
          "Published playlist-এর জন্য All Playlists-এর menu থেকে Re-analyze, View public বা Hide from site ব্যবহার করুন। Apply না চাপা পর্যন্ত কিছু বদলায় না, video delete হয় না।",
          "শুধু subject বা year ভুল হলে Edit ব্যবহার করুন; AI quota খরচ হবে না।"
        ]
      },
      {
        "id": "recovery",
        "href": "/admin",
        "title": "Live update ও নিরাপদ recovery",
        "points": [
          "Publish, edit বা skip করার পর sidebar count ও report নিজে থেকে refresh হয়।",
          "Channel, status filter, search ও খোলা item URL-এ থাকে, তাই reload বা Back/Forward করলে ফিরে আসে।",
          "Unsaved draft শুধু এই browser tab-এ থাকে। Tab বন্ধ করলে হারাবে; save করা বাছাই database-এ থাকে।",
          "Quota বা AI limit-এ processing থামলে দেখানো সময়ের পরে চ্যানেল খুলে Resume processing চাপুন।"
        ]
      },
      {
        "id": "subjects",
        "href": "/admin/subjects",
        "title": "Subject ও thumbnail",
        "points": [
          "Image box-এ 16:9 PNG, JPG বা WebP drag করুন, অথবা Choose Image চাপুন। Save না চাপা পর্যন্ত upload হয় না।",
          "Remove Image বা Replace Image করে Save দিলে পুরোনো file storage থেকেও মুছে যায়, যদি অন্য কোনো record সেটি ব্যবহার না করে।",
          "Subject delete করলে তার playlist ও class-ও delete হয়।"
        ]
      },
      {
        "id": "discovery",
        "href": "/admin/channels",
        "title": "AI Discovery",
        "points": [
          "AI Discovery ও এর daily job বন্ধ। Channels দিয়ে video import করুন।"
        ]
      }
    ]
  }
};
