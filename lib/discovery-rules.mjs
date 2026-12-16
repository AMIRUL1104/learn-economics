import { createHash } from "crypto";

export function normalizeDiscoveryName(value = "") {
  return String(value).toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, "");
}

export function canonicalChapterTitle(value = "") {
  const original = String(value).trim();
  const normalized = original
    .replace(/\b(?:chapter|ch|part|lecture|lec(?:ture)?|lesson|episode|ep|class)\s*[-:#.]?\s*\d+\b/gi, " ")
    .replace(/(?:অধ্যায়|অধ্যায়|পর্ব|লেকচার|ক্লাস)\s*[-:#.]?\s*[০-৯\d]+/g, " ")
    .replace(/[\u2012-\u2015]/g, " ")
    .replace(/\s*[-:#.]+\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return normalized || original;
}

export function sanitizeDiscoveryDescription(value) {
  const promoPattern = /\b(admission|enroll(?:ment)?|register(?: now)?|course fee|discount|coupon|special offer|limited offer|limited time|deadline|coaching|batch booking|contact us|whatsapp|sponsor(?:ed)?|promot(?:ion|ional)|subscribe now|join now|limited seats)\b|ভর্তি|ফি|ছাড়|ডিসকাউন্ট|অফার|যোগাযোগ|কোর্সে ভর্তি|ভর্তি চলছে|ব্যাচে ভর্তি|রেজিস্ট্রেশন|কোচিং|প্রমোশন|স্পন্সর/i;
  if (typeof value !== "string") return "";
  return value
    .split(/\r?\n/)
    .filter((line) => !promoPattern.test(line))
    .join("\n")
    .replace(/https?:\/\/\S+|www\.\S+|\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|(?:\+?88)?01[3-9](?:[\s().-]?\d){8}|\+\d{1,3}(?:[\s().-]?\d){8,14}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export function lectureNumber(video, classification = {}) {
  const proposed = Number(classification.lectureNumber);
  if (Number.isSafeInteger(proposed) && proposed > 0) return proposed;
  const match = String(video.title || "").match(/(?:part|lecture|lec(?:ture)?|lesson|episode|ep|class|পর্ব|লেকচার|ক্লাস)\s*[-:#.]?\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

export function compareDiscoveryCandidates(left, right) {
  const leftNumber = lectureNumber(left.video, left.classification);
  const rightNumber = lectureNumber(right.video, right.classification);
  if (leftNumber !== null && rightNumber !== null && leftNumber !== rightNumber) return leftNumber - rightNumber;
  if (leftNumber !== null && rightNumber === null) return -1;
  if (leftNumber === null && rightNumber !== null) return 1;
  const leftPlaylist = left.video.sourcePlaylistId || left.video.playlistId || "";
  const rightPlaylist = right.video.sourcePlaylistId || right.video.playlistId || "";
  if (leftPlaylist && leftPlaylist === rightPlaylist && left.video.position !== right.video.position) {
    return (Number(left.video.position) || 0) - (Number(right.video.position) || 0);
  }
  const dateOrder = Date.parse(left.video.publishedAt || "") - Date.parse(right.video.publishedAt || "");
  if (Number.isFinite(dateOrder) && dateOrder !== 0) return dateOrder;
  return String(left.video.title || "").localeCompare(String(right.video.title || ""));
}

export function sortStagedClasses(classes) {
  return [...classes].sort((left, right) => {
    const leftNumber = Number(left.lectureNumber) || lectureNumber({ title: left.title });
    const rightNumber = Number(right.lectureNumber) || lectureNumber({ title: right.title });
    if (leftNumber !== null && rightNumber !== null && leftNumber !== rightNumber) return leftNumber - rightNumber;
    if (leftNumber !== null && rightNumber === null) return -1;
    if (leftNumber === null && rightNumber !== null) return 1;
    const leftPlaylist = left.metadata?.sourcePlaylistId || "";
    const rightPlaylist = right.metadata?.sourcePlaylistId || "";
    const leftPosition = Number(left.metadata?.sourcePlaylistPosition ?? left.sourcePosition);
    const rightPosition = Number(right.metadata?.sourcePlaylistPosition ?? right.sourcePosition);
    if (leftPlaylist && leftPlaylist === rightPlaylist && leftPosition !== rightPosition) return leftPosition - rightPosition;
    const dateOrder = Date.parse(left.metadata?.publishedAt || "") - Date.parse(right.metadata?.publishedAt || "");
    if (Number.isFinite(dateOrder) && dateOrder !== 0) return dateOrder;
    return String(left.title || "").localeCompare(String(right.title || ""));
  });
}

export function selectDiscoveryCandidates(unique, settings, usageByVideo, runId, remainingToday, playlistIdFromInput) {
  const selected = unique.filter((video) => usageByVideo.get(video.videoId) === runId);
  const selectedIds = new Set(selected.map((video) => video.videoId));
  let capacity = remainingToday;
  const explicitPlaylistVideoIds = new Set();
  const seedPlaylistIds = [...new Set((settings.seedPlaylists || []).map(playlistIdFromInput).filter(Boolean))];

  for (const playlistId of seedPlaylistIds) {
    const sourceVideos = unique.filter((video) =>
      (video.sourceMemberships || []).some((membership) =>
        membership.sourceType === "seed-playlist" && membership.playlistId === playlistId
      )
    );
    if (!sourceVideos.length) continue;
    sourceVideos.forEach((video) => explicitPlaylistVideoIds.add(video.videoId));
    if (sourceVideos.some((video) => usageByVideo.has(video.videoId) && usageByVideo.get(video.videoId) !== runId)) continue;
    const additions = sourceVideos.filter((video) => !selectedIds.has(video.videoId));
    if (additions.length > capacity) continue;
    for (const video of additions) {
      selected.push(video);
      selectedIds.add(video.videoId);
    }
    capacity -= additions.length;
  }

  for (const video of unique) {
    if (capacity <= 0) break;
    if (selectedIds.has(video.videoId)
      || explicitPlaylistVideoIds.has(video.videoId)
      || usageByVideo.has(video.videoId)) continue;
    selected.push(video);
    selectedIds.add(video.videoId);
    capacity--;
  }
  return selected;
}

function seedPlaylistId(video) {
  const membership = (video.sourceMemberships || []).find((item) => item.sourceType === "seed-playlist");
  if (membership) return membership.playlistId;
  return video.sourceType === "seed-playlist" ? video.sourcePlaylistId || video.playlistId || "" : "";
}

function hashGroup(parts) {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

export function groupDiscoveryCandidates(valid, subjects) {
  const groups = new Map();
  for (const item of valid) {
    const sourcePlaylistId = seedPlaylistId(item.video);
    const targetPlaylistId = item.relatedPlaylist?.id || "";
    const playlistScope = targetPlaylistId
      ? `target:${targetPlaylistId}`
      : sourcePlaylistId ? `source:${sourcePlaylistId}` : "";
    const teacherIdentity = item.proposal.existingTeacherId
      || item.video.channelId
      || normalizeDiscoveryName(item.proposal.name || item.video.channelTitle)
      || item.video.videoId;
    const groupKey = hashGroup([
      String(item.classification.subjectId),
      teacherIdentity,
      item.classification.language,
      playlistScope,
      normalizeDiscoveryName(canonicalChapterTitle(item.canonicalChapter)),
    ]);
    const group = groups.get(groupKey) || {
      groupKey,
      teacherIdentity,
      sourcePlaylistId,
      targetPlaylistId,
      sourcePlaylistIds: new Set(),
      subjectId: String(item.classification.subjectId),
      lang: item.classification.language,
      teacher: item.proposal,
      title: canonicalChapterTitle(item.canonicalChapter),
      description: "",
      firstPosition: Number(item.video.position) || 0,
      classes: [],
      relatedPlaylists: new Map(),
      groupingReview: null,
    };
    if (sourcePlaylistId) group.sourcePlaylistIds.add(sourcePlaylistId);
    if (item.relatedPlaylist) group.relatedPlaylists.set(item.relatedPlaylist.id, {
      id: item.relatedPlaylist.id,
      title: item.relatedPlaylist.title,
      ytPlaylistUrl: item.relatedPlaylist.ytPlaylistUrl || "",
    });
    if (!group.description) group.description = item.playlistDescription || "";
    group.firstPosition = Math.min(group.firstPosition, Number(item.video.position) || 0);
    group.classes.push(item);
    groups.set(groupKey, group);
  }

  const canonicalGroups = [...groups.values()];

  const relatedBuckets = new Map();
  for (const group of canonicalGroups.filter((candidate) => candidate.classes.length === 1)) {
    const bucketKey = [group.subjectId, group.teacherIdentity, group.lang].join("|");
    const subject = subjects.find((item) => item.id === group.subjectId);
    const bucket = relatedBuckets.get(bucketKey) || {
      groupKey: "",
      teacherIdentity: group.teacherIdentity,
      targetPlaylistId: "",
      sourcePlaylistIds: new Set(),
      subjectId: group.subjectId,
      lang: group.lang,
      teacher: group.teacher,
      title: `${subject?.name || "Subject"} — Related lectures`,
      description: "Related lecture suggestions grouped for admin review.",
      firstPosition: group.firstPosition,
      classes: [],
      relatedPlaylists: new Map(),
      groupingReview: {
        reason: "related-topic-bucket",
        message: "These videos did not form multi-video chapter groups. Review the suggested topics and playlist grouping.",
      },
    };
    bucket.classes.push(...group.classes);
    for (const playlistId of group.sourcePlaylistIds) bucket.sourcePlaylistIds.add(playlistId);
    for (const [id, playlist] of group.relatedPlaylists) bucket.relatedPlaylists.set(id, playlist);
    relatedBuckets.set(bucketKey, bucket);
  }

  const finalGroups = [
    ...canonicalGroups.filter((group) => group.classes.length > 1),
    ...relatedBuckets.values(),
  ];
  for (const group of finalGroups) {
    group.classes.sort(compareDiscoveryCandidates);
    group.classes.forEach((item, index) => {
      item.order = index + 1;
    });
    group.sourcePlaylistId = group.sourcePlaylistIds.size === 1 ? [...group.sourcePlaylistIds][0] : "";
    group.relatedPlaylists = [...group.relatedPlaylists.values()];
    group.groupKey = hashGroup([
      group.subjectId,
      group.teacherIdentity,
      group.lang,
      group.targetPlaylistId,
      group.targetPlaylistId ? "" : group.sourcePlaylistId,
      normalizeDiscoveryName(canonicalChapterTitle(group.title)),
    ]);
  }
  return finalGroups;
}
