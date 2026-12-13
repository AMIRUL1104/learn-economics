import { createHash } from "crypto";
import { col, oid } from "@/lib/db";
import { withId } from "@/lib/util";
import { classifyVideos } from "@/lib/ai-classifier";
import { fetchDiscoveryVideos } from "@/lib/youtube-discovery";
import { invalidatePublicData } from "@/lib/cache";

const SETTINGS_KEY = "youtubeDiscovery";
const LOCK_ID = "youtubeDiscovery";
const MIN_DURATION_SECONDS = 300;
const TARGET_OVERAGE = 25;
const DEFAULT_SETTINGS = {
  enabled: false,
  dailyTarget: 200,
  dailyQuotaBudget: 8000,
  seedQueries: [],
  seedChannels: [],
  seedPlaylists: [],
  scheduleTime: "09:00",
  timezone: "Asia/Dhaka",
};

const uniqueLines = (value, limit, maxLength) => {
  const rows = Array.isArray(value) ? value : String(value || "").split(/\r?\n/);
  return [...new Set(rows.map((item) => String(item).trim().slice(0, maxLength)).filter(Boolean))].slice(0, limit);
};

export function normalizeDiscoverySettings(value = {}) {
  const target = Number(value.dailyTarget);
  const quotaBudget = Number(value.dailyQuotaBudget);
  return {
    enabled: value.enabled === true,
    dailyTarget: Number.isSafeInteger(target) && target > 0 ? target : DEFAULT_SETTINGS.dailyTarget,
    dailyQuotaBudget: [1000, 2500, 5000, 8000].includes(quotaBudget) ? quotaBudget : DEFAULT_SETTINGS.dailyQuotaBudget,
    seedQueries: uniqueLines(value.seedQueries, 20, 120),
    seedChannels: uniqueLines(value.seedChannels, 50, 180),
    seedPlaylists: uniqueLines(value.seedPlaylists, 50, 240),
    scheduleTime: "09:00",
    timezone: "Asia/Dhaka",
  };
}

export async function getDiscoverySettings() {
  const saved = await (await col("settings")).findOne({ key: SETTINGS_KEY });
  return { ...normalizeDiscoverySettings(DEFAULT_SETTINGS), ...normalizeDiscoverySettings(saved || {}) };
}

export async function saveDiscoverySettings(value) {
  const requestedTarget = Number(value.dailyTarget);
  if (!Number.isSafeInteger(requestedTarget) || requestedTarget < 1) {
    throw new Error("Daily new-video target must be a positive whole number.");
  }
  const settings = normalizeDiscoverySettings(value);
  const validChannel = (seed) => /^(?:UC[\w-]{20,}|https?:\/\/(?:www\.)?youtube\.com\/channel\/UC[\w-]{20,}\/?)$/i.test(seed);
  const validPlaylist = (seed) => /^(?:PL|UU|OL|FL|LL)[\w-]{10,}$/i.test(seed)
    || /[?&]list=(?:PL|UU|OL|FL|LL)[\w-]{10,}/i.test(seed);
  if (settings.seedChannels.some((seed) => !validChannel(seed))) throw new Error("Enter channel IDs or youtube.com/channel/UC… URLs in the channel seeds.");
  if (settings.seedPlaylists.some((seed) => !validPlaylist(seed))) throw new Error("Enter valid YouTube playlist URLs or playlist IDs.");
  await (await col("settings")).updateOne(
    { key: SETTINGS_KEY },
    { $set: { key: SETTINGS_KEY, ...settings, updatedAt: new Date() } },
    { upsert: true },
  );
  return settings;
}

export async function ensureDiscoveryIndexes() {
  if (global._discoveryIndexes) return global._discoveryIndexes;
  global._discoveryIndexes = Promise.all([
    (await col("classes")).createIndex({ ytId: 1 }),
    (await col("stagingPlaylists")).createIndex({ "classes.ytId": 1, status: 1 }),
    (await col("stagingPlaylists")).createIndex({ status: 1, createdAt: -1 }),
    (await col("stagingPlaylists")).createIndex({ runId: 1, groupKey: 1 }, { unique: true }),
    (await col("rejectedVideoIds")).createIndex({ videoId: 1 }, { unique: true }),
    (await col("settings")).createIndex({ key: 1 }, { unique: true }),
    (await col("playlists")).createIndex({ discoveryStagingId: 1 }, { unique: true, sparse: true }),
    (await col("classes")).createIndex({ discoveryVideoId: 1 }, { unique: true, sparse: true }),
    (await col("teachers")).createIndex({ discoveryStagingId: 1 }, { unique: true, sparse: true }),
    (await col("teachers")).createIndex({ discoveryTeacherKey: 1 }, { unique: true, sparse: true }),
    (await col("discoveryDailyUsage")).createIndex({ day: 1, videoId: 1 }, { unique: true }),
    (await col("discoveryDailyUsage")).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    (await col("discoveryDailyQuota")).createIndex({ day: 1 }, { unique: true }),
    (await col("discoveryDailyQuota")).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    (await col("discoveryCandidates")).createIndex({ runId: 1, videoId: 1 }, { unique: true }),
    (await col("discoveryCandidates")).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return global._discoveryIndexes;
}

export async function createDiscoveryRun(trigger = "manual") {
  await ensureDiscoveryIndexes();
  const settings = await getDiscoverySettings();
  if (trigger === "cron" && !settings.enabled) return { skipped: true, reason: "Discovery is disabled." };
  if (!settings.seedQueries.length && !settings.seedChannels.length && !settings.seedPlaylists.length) {
    throw new Error("Add at least one search query, YouTube channel, or playlist seed before running discovery.");
  }
  const run = {
    trigger,
    status: "queued",
    settingsSnapshot: settings,
    counters: { fetched: 0, alreadyInDb: 0, alreadyStaged: 0, rejected: 0, filtered: 0, newUnique: 0, processed: 0, staged: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const result = await (await col("discoveryRuns")).insertOne(run);
  return { id: String(result.insertedId), ...run };
}

function publicDoc(document) {
  if (!document) return null;
  const { _id, ...rest } = document;
  if (Array.isArray(rest.classes)) rest.classes = rest.classes.slice().sort((a, b) => a.order - b.order);
  return { ...rest, id: String(_id) };
}

export async function getDiscoveryRun(id) {
  const objectId = oid(id);
  if (!objectId) return null;
  return publicDoc(await (await col("discoveryRuns")).findOne({ _id: objectId }));
}

export async function listDiscoveryRuns(limit = 10) {
  const rows = await (await col("discoveryRuns")).find({}).sort({ createdAt: -1 }).limit(limit).toArray();
  return rows.map(publicDoc);
}

export async function listStaging({ skip = 0, limit = 20, status = "pending" } = {}) {
  const query = status === "all" ? {} : { status };
  const collection = await col("stagingPlaylists");
  const [rows, total] = await Promise.all([
    collection.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    collection.countDocuments(query),
  ]);
  return { rows: rows.map(publicDoc), total };
}

export async function pendingStagingCount() {
  return (await col("stagingPlaylists")).countDocuments({ status: "pending" });
}

function normalizeName(value = "") {
  return String(value).toLowerCase().replace(/[^a-z0-9\u0980-\u09ff]/g, "");
}

function matchTeacher(teachers, video, teacherName) {
  const channelUrl = video.channel?.channelUrl || "";
  const channelId = video.channelId || "";
  return teachers.find((teacher) => channelId && teacher.channelId === channelId)
    || teachers.find((teacher) => channelUrl && teacher.channelUrl?.replace(/\/+$/, "").toLowerCase() === channelUrl.replace(/\/+$/, "").toLowerCase())
    || teachers.find((teacher) => teacherName && normalizeName(teacher.name) === normalizeName(teacherName))
    || null;
}

function evidencedTeacher(classification, video) {
  const sourceMap = {
    title: video.title || "",
    description: video.description || "",
    channelDescription: video.channel?.description || "",
  };
  const name = String(classification.teacherName || "").trim().slice(0, 180);
  const source = String(classification.teacherEvidenceSource || "");
  const sourceText = sourceMap[source] || "";
  const normalizedName = normalizeName(name);
  const excerpt = String(classification.teacherEvidence || "").trim().slice(0, 180);
  if (
    name
    && normalizedName.length >= 3
    && normalizeName(sourceText).includes(normalizedName)
  ) {
    return {
      name,
      evidenceSource: source,
      evidence: excerpt && normalizeName(sourceText).includes(normalizeName(excerpt)) ? excerpt : name,
    };
  }
  const channelTitle = String(video.channelTitle || video.channel?.title || "").trim().slice(0, 180);
  return {
    name: channelTitle,
    evidenceSource: channelTitle ? "channelTitle" : "",
    evidence: channelTitle,
  };
}

function teacherProposal(teacher, video, identity) {
  const channel = video.channel || {};
  const channelUrl = channel.channelUrl || (video.channelId ? `https://www.youtube.com/channel/${video.channelId}` : "");
  const channelName = identity.name;
  const evidence = identity.name ? {
    name: identity.name,
    source: identity.evidenceSource,
    excerpt: identity.evidence,
  } : null;
  if (teacher) {
    const updates = {};
    for (const [key, value] of Object.entries({
      channelId: video.channelId,
      channelUrl,
      bio: channel.description,
    })) {
      if (value && !teacher[key]) updates[key] = value;
    }
    if (!teacher.photoUrl) {
      if (!teacher.profileStatus) updates.profileStatus = "placeholder";
      updates.missingFields = [...new Set([...(teacher.missingFields || []), "photoUrl"])];
    }
    return {
      existingTeacherId: teacher.id,
      name: teacher.name,
      evidence,
      updates,
      draft: null,
      missingFields: teacher.photoUrl ? [] : ["photoUrl"],
    };
  }
  const missingFields = [];
  if (!channelName) missingFields.push("name");
  if (!channelUrl) missingFields.push("channelUrl");
  if (!channel.description) missingFields.push("bio");
  missingFields.push("photoUrl");
  return {
    existingTeacherId: "",
    name: channelName,
    updates: {},
    missingFields,
    evidence,
    draft: {
      name: channelName,
      bio: channel.description || "",
      channelId: video.channelId || "",
      channelUrl,
      photoUrl: "",
      profileStatus: "placeholder",
      missingFields,
      discoverySource: "youtube",
      teacherEvidence: evidence,
    },
  };
}

function classProposal(video, classification) {
  const topicDescription = sanitizeDescription(classification.topicDescription);
  return {
    ytId: video.videoId,
    title: video.title,
    description: topicDescription,
    suggestedChapterTitle: String(classification.chapterTitle || "").trim().slice(0, 180),
    order: Math.max(0, Number(video.position) || 0) + 1,
    sourcePosition: Math.max(0, Number(video.position) || 0),
    metadata: {
      channelId: video.channelId,
      channelTitle: video.channelTitle,
      playlistId: video.playlistId || "",
      durationSeconds: video.durationSeconds,
      publishedAt: video.publishedAt || "",
      embeddable: video.embeddable,
      privacyStatus: video.privacyStatus,
      thumbnails: video.thumbnails || {},
      defaultAudioLanguage: video.defaultAudioLanguage || "",
      tags: video.tags || [],
      isNonLecture: classification.isNonLecture === true,
      nonLectureReason: String(classification.nonLectureReason || "").trim().slice(0, 240),
    },
    confidence: Math.max(0, Math.min(1, Number(classification.confidence) || 0)),
  };
}

function sanitizeDescription(value) {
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

function titleTokens(value) {
  return String(value || "").toLowerCase().split(/[^a-z0-9\u0980-\u09ff]+/).filter((token) => token.length > 1);
}

function titleSimilarity(left, right) {
  const a = new Set(titleTokens(left));
  const b = new Set(titleTokens(right));
  if (!a.size || !b.size) return 0;
  const overlap = [...a].filter((token) => b.has(token)).length;
  return overlap / (a.size + b.size - overlap);
}

function lectureNumber(video) {
  const match = String(video.title || "").match(/(?:part|lecture|lec(?:ture)?|lesson|episode|ep|class|পর্ব|লেকচার|ক্লাস)\s*[-:#.]?\s*(\d+)/i);
  return match ? Number(match[1]) : null;
}

function compareClasses(left, right) {
  const leftNumber = lectureNumber(left);
  const rightNumber = lectureNumber(right);
  if (leftNumber !== null && rightNumber !== null && leftNumber !== rightNumber) return leftNumber - rightNumber;
  const leftPlaylist = left.metadata?.playlistId || "";
  const rightPlaylist = right.metadata?.playlistId || "";
  if (leftPlaylist && leftPlaylist === rightPlaylist && left.sourcePosition !== right.sourcePosition) {
    return left.sourcePosition - right.sourcePosition;
  }
  const dateOrder = Date.parse(left.metadata?.publishedAt || "") - Date.parse(right.metadata?.publishedAt || "");
  if (Number.isFinite(dateOrder) && dateOrder !== 0) return dateOrder;
  if (leftNumber !== null && rightNumber === null) return -1;
  if (leftNumber === null && rightNumber !== null) return 1;
  return String(left.title || "").localeCompare(String(right.title || ""));
}

function hashGroup(parts) {
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

async function acquireLock(runId) {
  const locks = await col("discoveryLocks");
  try {
    await locks.insertOne({ _id: LOCK_ID, runId, expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const removed = await locks.deleteOne({ _id: LOCK_ID, expiresAt: { $lte: new Date() } });
    if (!removed.deletedCount) throw new Error("Another discovery run is already in progress.");
    await locks.insertOne({ _id: LOCK_ID, runId, expiresAt: new Date(Date.now() + 30 * 60 * 1000) });
  }
}

async function refreshLock(runId) {
  await (await col("discoveryLocks")).updateOne(
    { _id: LOCK_ID, runId },
    { $set: { expiresAt: new Date(Date.now() + 30 * 60 * 1000) } },
  );
}

async function persistClassifications(runId, videos, classifications) {
  const rowsById = new Map(classifications.map((row) => [String(row.videoId), row]));
  const candidates = await col("discoveryCandidates");
  const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
  if (!videos.length) return;
  await candidates.bulkWrite(videos.map((video) => ({
    updateOne: {
      filter: { runId, videoId: video.videoId },
      update: {
        $setOnInsert: {
          runId,
          videoId: video.videoId,
          video,
          classification: rowsById.get(video.videoId) || null,
          createdAt: new Date(),
          expiresAt,
        },
      },
      upsert: true,
    },
  })), { ordered: false });
}

async function stageClassifications(runId, candidates, subjects, teachers, existingPlaylists) {
  const subjectIds = new Set(subjects.map((subject) => subject.id));
  const valid = [];
  const playlistById = new Map(existingPlaylists.map((playlist) => [playlist.id, playlist]));
  for (const { video, classification } of candidates) {
    if (!video || !classification || !subjectIds.has(String(classification.subjectId))) continue;
    if (!["বাংলা", "English"].includes(classification.language)) continue;
    const chapterTitle = String(classification.chapterTitle || "").trim().slice(0, 180);
    if (!chapterTitle) continue;
    const identity = evidencedTeacher(classification, video);
    const proposal = teacherProposal(matchTeacher(teachers, video, identity.name), video, identity);
    const matched = playlistById.get(String(classification.matchedPlaylistId || ""));
    const relatedPlaylist = matched
      && matched.subjectId === String(classification.subjectId)
      && matched.lang === classification.language
      && (!matched.teacherId || matched.teacherId === proposal.existingTeacherId)
      ? matched
      : null;
    valid.push({
      video,
      classification,
      proposal,
      chapterTitle: relatedPlaylist?.title || chapterTitle,
      relatedPlaylist,
    });
  }

  const groups = new Map();
  for (const item of valid) {
    const identity = item.proposal.existingTeacherId || item.video.channelId || normalizeName(item.proposal.name) || item.video.videoId;
    const keyParts = [
      String(item.classification.subjectId),
      identity,
      item.classification.language,
      item.relatedPlaylist?.id || normalizeName(item.chapterTitle),
    ];
    const groupKey = hashGroup(keyParts);
    const group = groups.get(groupKey) || {
      groupKey,
      teacherIdentity: identity,
      sourcePlaylistIds: new Set(),
      subjectId: String(item.classification.subjectId),
      lang: item.classification.language,
      teacher: item.proposal,
      title: item.chapterTitle,
      description: sanitizeDescription(item.classification.playlistDescription),
      firstPosition: Number(item.video.position) || 0,
      classes: [],
      relatedPlaylists: new Map(),
      groupingReview: null,
    };
    if (item.video.playlistId) group.sourcePlaylistIds.add(item.video.playlistId);
    if (item.relatedPlaylist) group.relatedPlaylists.set(item.relatedPlaylist.id, {
      id: item.relatedPlaylist.id,
      title: item.relatedPlaylist.title,
    });
    if (!group.description) group.description = sanitizeDescription(item.classification.playlistDescription);
    group.firstPosition = Math.min(group.firstPosition, Number(item.video.position) || 0);
    group.classes.push(classProposal(item.video, { ...item.classification, chapterTitle: item.chapterTitle }));
    groups.set(groupKey, group);
  }

  const canonicalGroups = [];
  const orderedGroups = [...groups.values()].sort((left, right) =>
    Number(right.relatedPlaylists.size > 0) - Number(left.relatedPlaylists.size > 0)
    || right.classes.length - left.classes.length
  );
  for (const group of orderedGroups) {
    const compatible = canonicalGroups
      .filter((candidate) => candidate.subjectId === group.subjectId
        && candidate.teacherIdentity === group.teacherIdentity
        && candidate.lang === group.lang
        && (!candidate.relatedPlaylists.size || !group.relatedPlaylists.size
          || [...candidate.relatedPlaylists.keys()].some((id) => group.relatedPlaylists.has(id))))
      .map((candidate) => ({
        candidate,
        score: [...group.relatedPlaylists.keys()].some((id) => candidate.relatedPlaylists.has(id))
          ? 1
          : titleSimilarity(group.title, candidate.title),
      }))
      .sort((left, right) => right.score - left.score)[0];
    if (!compatible || compatible.score < 0.5) {
      canonicalGroups.push(group);
      continue;
    }
    compatible.candidate.classes.push(...group.classes);
    if (!compatible.candidate.relatedPlaylists.size && group.relatedPlaylists.size) {
      compatible.candidate.title = group.title;
    }
    if (!compatible.candidate.description) compatible.candidate.description = group.description;
    for (const [id, playlist] of group.relatedPlaylists) compatible.candidate.relatedPlaylists.set(id, playlist);
    for (const playlistId of group.sourcePlaylistIds) compatible.candidate.sourcePlaylistIds.add(playlistId);
  }

  const fullGroups = canonicalGroups;
  const relatedBuckets = new Map();
  for (const group of fullGroups.filter((candidate) => candidate.classes.length === 1)) {
    const compatible = fullGroups
      .filter((candidate) => candidate !== group
        && candidate.classes.length > 1
        && candidate.subjectId === group.subjectId
        && candidate.teacherIdentity === group.teacherIdentity
        && candidate.lang === group.lang)
      .map((candidate) => ({
        candidate,
        score: [...group.relatedPlaylists.keys()].some((id) => candidate.relatedPlaylists.has(id))
          ? 1
          : titleSimilarity(group.title, candidate.title),
      }))
      .sort((left, right) => right.score - left.score)[0];
    if (compatible && compatible.score >= 0.5) {
      compatible.candidate.classes.push(...group.classes);
      for (const [id, playlist] of group.relatedPlaylists) compatible.candidate.relatedPlaylists.set(id, playlist);
      continue;
    }
    const bucketKey = [group.subjectId, group.teacherIdentity, group.lang].join("|");
    const subject = subjects.find((item) => item.id === group.subjectId);
    const bucket = relatedBuckets.get(bucketKey) || {
      groupKey: "",
      teacherIdentity: group.teacherIdentity,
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
  const multiVideoGroups = fullGroups.filter((group) => group.classes.length > 1);
  const finalGroups = [...multiVideoGroups, ...relatedBuckets.values()];
  for (const group of finalGroups) {
    group.classes.sort(compareClasses);
    group.classes.forEach((video, index) => {
      video.order = index + 1;
    });
    if (group.classes.length === 1) {
      group.groupingReview = {
        reason: "singleton-related-bucket",
        message: "Only one video is available for this chapter. Admin confirmation is required to publish it as a standalone playlist.",
        requiresSingletonApproval: true,
      };
    }
    group.sourceKey = "discovery";
    group.sourcePlaylistId = group.sourcePlaylistIds.size === 1 ? [...group.sourcePlaylistIds][0] : "";
    group.relatedPlaylists = [...group.relatedPlaylists.values()];
    group.groupKey = hashGroup([
      group.subjectId,
      group.teacherIdentity,
      group.lang,
      group.relatedPlaylists[0]?.id || normalizeName(group.title),
    ]);
  }

  const staging = await col("stagingPlaylists");
  for (const group of finalGroups) {
    const subject = subjects.find((item) => item.id === group.subjectId);
    const teacherId = group.teacher.existingTeacherId || "";
    const initial = {
      runId,
      groupKey: group.groupKey,
      status: "pending",
      source: { key: group.sourceKey, playlistId: group.sourcePlaylistId },
      playlist: {
        title: group.title,
        subjectId: group.subjectId,
        teacherId,
        lang: group.lang,
        ytPlaylistUrl: group.sourcePlaylistId ? `https://www.youtube.com/playlist?list=${group.sourcePlaylistId}` : "",
        description: group.description,
        order: group.firstPosition + 1,
        status: "published",
      },
      subjectSnapshot: subject ? {
        id: subject.id,
        name: subject.name,
        nameBn: subject.nameBn || "",
        academicYear: subject.academicYear || "All",
      } : null,
      teacher: group.teacher,
      relatedPlaylists: group.relatedPlaylists,
      groupingReview: group.groupingReview,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    await staging.updateOne(
      { runId, groupKey: group.groupKey },
      { $setOnInsert: { ...initial, classes: [] } },
      { upsert: true },
    );
    for (const item of group.classes) {
      await staging.updateOne(
        { runId, groupKey: group.groupKey },
        { $addToSet: { classes: item }, $set: { updatedAt: new Date() } },
      );
    }
  }
  return { staged: valid.length, unmatched: candidates.length - valid.length, groups: finalGroups.length };
}

export async function executeDiscoveryRun(runId) {
  await ensureDiscoveryIndexes();
  const runObjectId = oid(runId);
  if (!runObjectId) throw new Error("Invalid discovery run ID.");
  const runs = await col("discoveryRuns");
  const run = await runs.findOne({ _id: runObjectId });
  if (!run) throw new Error("Discovery run not found.");
  if (run.status === "completed") return publicDoc(run);

  await acquireLock(runId);
  try {
    await runs.updateOne({ _id: runObjectId }, { $set: { status: "running", startedAt: run.startedAt || new Date(), updatedAt: new Date() } });
    const subjects = (await (await col("subjects")).find({}).toArray()).map(withId);
    if (!subjects.length) throw new Error("Add at least one Subject before running discovery.");
    const teachers = (await (await col("teachers")).find({}).toArray()).map(withId);
    const subjectsById = new Map(subjects.map((subject) => [subject.id, subject]));
    const existingPlaylists = (await (await col("playlists")).find(
      { status: { $ne: "draft" } },
      { projection: { title: 1, subjectId: 1, teacherId: 1, lang: 1 } },
    ).toArray()).map(withId).map((playlist) => ({
      ...playlist,
      teacherName: teachers.find((teacher) => teacher.id === String(playlist.teacherId || ""))?.name || "",
      subjectName: subjectsById.get(String(playlist.subjectId || ""))?.name || "",
    }));
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dhaka",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const quotaLimit = normalizeDiscoverySettings(run.settingsSnapshot).dailyQuotaBudget;
    const quotaCollection = await col("discoveryDailyQuota");
    const discoveryResult = await fetchDiscoveryVideos(run.settingsSnapshot, {
      used: 0,
      limit: quotaLimit,
      reserve: async (units) => {
        try {
          const reservation = await quotaCollection.findOneAndUpdate(
            { day, units: { $lte: quotaLimit - units } },
            {
              $inc: { units },
              $setOnInsert: { day, expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000) },
            },
            { upsert: true, returnDocument: "after" },
          );
          if (!reservation) throw new Error("YouTube daily quota budget has been reached.");
        } catch (error) {
          if (error.code === 11000) throw new Error("YouTube daily quota budget has been reached.");
          throw error;
        }
      },
    });
    const discovered = discoveryResult.videos;
    const eligible = discovered.filter((video) =>
      video.durationSeconds >= MIN_DURATION_SECONDS
      && video.embeddable
      && ["public", "unlisted"].includes(video.privacyStatus)
    );
    const allVideoIds = discovered.map((video) => video.videoId);
    const [existing, alreadyStaged, rejected] = await Promise.all([
      allVideoIds.length ? (await col("classes")).find({ ytId: { $in: allVideoIds } }, { projection: { ytId: 1 } }).toArray() : [],
      allVideoIds.length ? (await col("stagingPlaylists")).find({ "classes.ytId": { $in: allVideoIds } }, { projection: { "classes.ytId": 1 } }).toArray() : [],
      allVideoIds.length ? (await col("rejectedVideoIds")).find({ videoId: { $in: allVideoIds } }, { projection: { videoId: 1 } }).toArray() : [],
    ]);
    const existingIds = new Set(existing.map((item) => item.ytId));
    const stagedIds = new Set(alreadyStaged.flatMap((item) => (item.classes || []).map((video) => video.ytId)));
    const rejectedIds = new Set(rejected.map((item) => item.videoId));
    const unique = eligible.filter((video) =>
      !existingIds.has(video.videoId) && !stagedIds.has(video.videoId) && !rejectedIds.has(video.videoId)
    );
    const target = normalizeDiscoverySettings(run.settingsSnapshot).dailyTarget;
    const dailyCapacity = target + TARGET_OVERAGE;
    const dailyUsage = await (await col("discoveryDailyUsage")).find({ day }).toArray();
    const usageByVideo = new Map(dailyUsage.map((item) => [item.videoId, item.runId]));
    const reservedForRun = unique.filter((video) => usageByVideo.get(video.videoId) === runId);
    const unusedToday = unique.filter((video) => !usageByVideo.has(video.videoId));
    const remainingToday = Math.max(0, dailyCapacity - dailyUsage.length);
    const selected = [...reservedForRun, ...unusedToday.slice(0, remainingToday)];
    const newlyReserved = unusedToday.slice(0, remainingToday);
    if (newlyReserved.length) {
      const expiresAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
      await (await col("discoveryDailyUsage")).bulkWrite(newlyReserved.map((video) => ({
        updateOne: {
          filter: { day, videoId: video.videoId },
          update: { $setOnInsert: { day, videoId: video.videoId, runId, createdAt: new Date(), expiresAt } },
          upsert: true,
        },
      })), { ordered: false });
    }
    const counters = {
      fetched: discovered.length,
      alreadyInDb: existingIds.size,
      alreadyStaged: stagedIds.size,
      rejected: rejectedIds.size,
      filtered: discovered.length - eligible.length,
      newUnique: unique.length,
      processed: 0,
      staged: 0,
      deferredByTarget: Math.max(0, unique.length - selected.length),
      alreadyProcessedToday: unique.filter((video) => usageByVideo.has(video.videoId) && usageByVideo.get(video.videoId) !== runId).length,
      dailyTarget: target,
      dailyCapacity,
      targetOverage: TARGET_OVERAGE,
      selectedThisRun: selected.length,
      quotaEstimate: discoveryResult.quotaEstimate,
    };
    await runs.updateOne({ _id: runObjectId }, { $set: { counters, updatedAt: new Date() } });

    const candidateCollection = await col("discoveryCandidates");
    const selectedIds = selected.map((video) => video.videoId);
    const savedCandidates = selectedIds.length
      ? await candidateCollection.find({ runId, videoId: { $in: selectedIds } }).toArray()
      : [];
    const savedIds = new Set(savedCandidates.map((candidate) => candidate.videoId));
    counters.processed = savedCandidates.length;
    for (let offset = 0; offset < selected.length; offset += 25) {
      const batch = selected.slice(offset, offset + 25).filter((video) => !savedIds.has(video.videoId));
      if (!batch.length) continue;
      const classifications = await classifyVideos(subjects, existingPlaylists, batch);
      await persistClassifications(runId, batch, classifications);
      batch.forEach((video) => savedIds.add(video.videoId));
      counters.processed += batch.length;
      await runs.updateOne(
        { _id: runObjectId },
        { $set: { counters, completedBatches: Math.ceil(counters.processed / 25), updatedAt: new Date() } },
      );
      await refreshLock(runId);
    }
    const candidateRows = selectedIds.length
      ? await candidateCollection.find({ runId, videoId: { $in: selectedIds } }).toArray()
      : [];
    const candidateVideoIds = candidateRows.map((candidate) => candidate.videoId);
    const [lateClasses, lateStaging, lateRejected] = await Promise.all([
      candidateVideoIds.length ? (await col("classes")).find({ ytId: { $in: candidateVideoIds } }, { projection: { ytId: 1 } }).toArray() : [],
      candidateVideoIds.length ? (await col("stagingPlaylists")).find({ "classes.ytId": { $in: candidateVideoIds } }, { projection: { "classes.ytId": 1 } }).toArray() : [],
      candidateVideoIds.length ? (await col("rejectedVideoIds")).find({ videoId: { $in: candidateVideoIds } }, { projection: { videoId: 1 } }).toArray() : [],
    ]);
    const lateKnownIds = new Set([
      ...lateClasses.map((item) => item.ytId),
      ...lateStaging.flatMap((item) => (item.classes || []).map((video) => video.ytId)),
      ...lateRejected.map((item) => item.videoId),
    ]);
    const freshCandidates = candidateRows
      .filter((candidate) => !lateKnownIds.has(candidate.videoId))
      .map((candidate) => ({ video: candidate.video, classification: candidate.classification }));
    const result = await stageClassifications(runId, freshCandidates, subjects, teachers, existingPlaylists);
    counters.staged = result.staged;
    counters.unmatchedSubjects = result.unmatched;
    counters.stagingGroups = result.groups;
    counters.nonLecture = freshCandidates.filter((candidate) => candidate.classification?.isNonLecture === true).length;
    const completedAt = new Date();
    await runs.updateOne({ _id: runObjectId }, { $set: { status: "completed", completedAt, updatedAt: completedAt, counters } });
    return publicDoc(await runs.findOne({ _id: runObjectId }));
  } catch (error) {
    await runs.updateOne(
      { _id: runObjectId },
      { $set: { status: "failed", error: error.message, updatedAt: new Date() } },
    );
    throw error;
  } finally {
    await (await col("discoveryLocks")).deleteOne({ _id: LOCK_ID, runId });
  }
}

export async function updateStagingDocument(id, payload) {
  const stagingId = oid(id);
  if (!stagingId) throw new Error("Invalid staging item ID.");
  const current = await (await col("stagingPlaylists")).findOne({ _id: stagingId, status: "pending" });
  if (!current) throw new Error("This staging item is no longer pending review.");
  const playlist = payload.playlist || {};
  const teacherMode = payload.teacherMode || (playlist.teacherId ? "existing" : current.teacher?.draft ? "draft" : "none");
  if (!["existing", "draft", "none"].includes(teacherMode)) throw new Error("Choose a valid Teacher option.");
  if (teacherMode !== "existing" && playlist.teacherId) throw new Error("Choose an existing Teacher or clear the selection.");
  const classes = payload.classes;
  if (!String(playlist.title || "").trim()) throw new Error("Playlist title is required.");
  if (!Array.isArray(classes) || !classes.length) throw new Error("Keep at least one video in the playlist.");
  const subjectId = String(playlist.subjectId || "");
  if (!(await (await col("subjects")).findOne({ _id: oid(subjectId) }))) throw new Error("Choose an existing Subject.");
  if (teacherMode === "existing" && (!playlist.teacherId || !(await (await col("teachers")).findOne({ _id: oid(playlist.teacherId) })))) {
    throw new Error("Choose an existing Teacher or keep the suggested teacher draft.");
  }
  const knownVideos = new Map((current.classes || []).map((video) => [video.ytId, video]));
  const safeClasses = classes.map((item, index) => {
    const original = knownVideos.get(String(item.ytId || ""));
    if (!original) throw new Error("Only videos in this staging item can be edited.");
    if (!/^[\w-]{11}$/.test(original.ytId)) throw new Error("A video has an invalid YouTube ID.");
    if (!String(item.title || "").trim()) throw new Error("Every class needs a title.");
    return {
      ytId: original.ytId,
      title: String(item.title || "").trim().slice(0, 250),
      description: sanitizeDescription(item.description),
      suggestedChapterTitle: original.suggestedChapterTitle || "",
      order: Number.isFinite(Number(item.order)) ? Math.max(1, Number(item.order)) : index + 1,
      sourcePosition: original.sourcePosition,
      metadata: original.metadata,
      confidence: original.confidence,
    };
  });
  if (new Set(safeClasses.map((item) => item.ytId)).size !== safeClasses.length) {
    throw new Error("A video can only appear once in a playlist.");
  }
  if (!["বাংলা", "English"].includes(playlist.lang)) throw new Error("Choose Bengali or English for the playlist language.");
  let teacher = current.teacher || null;
  if (teacherMode === "none") {
    teacher = { existingTeacherId: "", name: "", updates: {}, draft: null, missingFields: [] };
  } else if (teacherMode === "draft") {
    const incoming = payload.teacher?.draft || teacher?.draft || {};
    const draft = {
      ...incoming,
      name: String(incoming.name || "").trim().slice(0, 180),
      bio: String(incoming.bio || "").trim().slice(0, 2000),
      channelUrl: String(incoming.channelUrl || "").trim().slice(0, 400),
      channelId: String(incoming.channelId || "").trim().slice(0, 80),
      photoUrl: "",
      profileStatus: "placeholder",
      discoverySource: "youtube",
    };
    const missingFields = [];
    if (!draft.name) missingFields.push("name");
    if (!draft.channelUrl) missingFields.push("channelUrl");
    if (!draft.bio) missingFields.push("bio");
    missingFields.push("photoUrl");
    teacher = { ...(teacher || {}), existingTeacherId: "", draft, missingFields, updates: {} };
  } else if (teacher?.existingTeacherId && playlist.teacherId === teacher.existingTeacherId && payload.teacher?.updates) {
    const updates = {};
    for (const key of ["bio", "channelUrl", "channelId"]) {
      if (payload.teacher.updates[key] !== undefined) updates[key] = String(payload.teacher.updates[key]).trim().slice(0, key === "bio" ? 2000 : 400);
    }
    teacher = { ...teacher, updates };
  }
  const doc = await (await col("stagingPlaylists")).findOneAndUpdate(
    { _id: stagingId, status: "pending" },
    {
      $set: {
        allowSingleton: safeClasses.length === 1 && payload.allowSingleton === true,
        playlist: {
          title: String(playlist.title).trim().slice(0, 180),
          subjectId,
          teacherId: String(playlist.teacherId || ""),
          lang: ["বাংলা", "English"].includes(playlist.lang) ? playlist.lang : "বাংলা",
          ytPlaylistUrl: String(playlist.ytPlaylistUrl || "").trim(),
          description: sanitizeDescription(playlist.description).slice(0, 2000),
          order: Number(playlist.order) || 0,
          status: "published",
        },
        teacher,
        ...(current.publish ? { "publish.teacherId": String(playlist.teacherId || "") } : {}),
        classes: safeClasses,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" },
  );
  if (!doc) throw new Error("This staging item is no longer pending review.");
  return publicDoc(doc);
}

export async function rejectStaging(id, videoIds = null) {
  const stagingId = oid(id);
  if (!stagingId) throw new Error("Invalid staging item ID.");
  const staging = await col("stagingPlaylists");
  const item = await staging.findOne({ _id: stagingId, status: "pending" });
  if (!item) throw new Error("This staging item is no longer pending review.");
  const classes = Array.isArray(item.classes) ? item.classes : [];
  const rejectedSet = videoIds ? new Set(videoIds.map(String)) : new Set(classes.map((video) => video.ytId));
  const matches = classes.filter((video) => rejectedSet.has(video.ytId));
  if (!matches.length) throw new Error("Choose at least one video to reject.");
  const rejectedCollection = await col("rejectedVideoIds");
  for (const video of matches) {
    await rejectedCollection.updateOne(
      { videoId: video.ytId },
      { $setOnInsert: { videoId: video.ytId, reason: "admin-rejected", rejectedAt: new Date(), stagingId: String(stagingId) } },
      { upsert: true },
    );
  }
  const remaining = classes.filter((video) => !rejectedSet.has(video.ytId));
  await staging.updateOne(
    { _id: stagingId },
    { $set: { classes: remaining, status: remaining.length ? "pending" : "rejected", updatedAt: new Date() } },
  );
  if (!remaining.length && item.publish?.playlistId) {
    await (await col("classes")).deleteMany({ playlistId: item.publish.playlistId, discoveryVideoId: { $exists: true } });
    await (await col("playlists")).deleteOne({ discoveryStagingId: String(stagingId), source: "ai-discovery" });
    invalidatePublicData();
  }
  return { rejected: matches.length, remaining: remaining.length };
}

async function applyMissingTeacherInfo(collection, teacher, proposed) {
  const updates = {};
  for (const key of ["channelId", "channelUrl", "bio"]) {
    if (proposed[key] && !teacher[key]) updates[key] = proposed[key];
  }
  if (!teacher.photoUrl) {
    if (!teacher.profileStatus) updates.profileStatus = "placeholder";
    const missingFields = [...new Set([...(teacher.missingFields || []), "photoUrl"])];
    if (missingFields.length !== (teacher.missingFields || []).length) updates.missingFields = missingFields;
  }
  if (Object.keys(updates).length) await collection.updateOne({ _id: teacher._id }, { $set: updates });
}

async function applyTeacher(staging) {
  const teacherCollection = await col("teachers");
  const proposal = staging.teacher || {};
  if (staging.playlist?.teacherId && staging.playlist.teacherId !== proposal.existingTeacherId) {
    return staging.playlist.teacherId;
  }
  if (proposal.existingTeacherId) {
    const teacherId = oid(proposal.existingTeacherId);
    const current = teacherId ? await teacherCollection.findOne({ _id: teacherId }) : null;
    if (!current) throw new Error("The matched Teacher no longer exists.");
    const updates = {};
    for (const [key, value] of Object.entries(proposal.updates || {})) {
      if (key === "missingFields" && Array.isArray(value)) {
        const merged = [...new Set([...(current[key] || []), ...value])];
        if (merged.length !== (current[key] || []).length) updates[key] = merged;
      } else if (value && !current[key]) updates[key] = value;
    }
    if (Object.keys(updates).length) await teacherCollection.updateOne({ _id: teacherId }, { $set: updates });
    return String(teacherId);
  }
  if (!proposal.draft) return staging.publish?.teacherId || "";

  const draft = proposal.draft;
  const teacherKey = draft.channelId ? `channel:${draft.channelId}` : `name:${normalizeName(draft.name) || staging._id}`;
  let existing = draft.channelId ? await teacherCollection.findOne({ channelId: draft.channelId }) : null;
  if (!existing) existing = await teacherCollection.findOne({ discoveryTeacherKey: teacherKey });
  if (!existing && draft.name) {
    existing = (await teacherCollection.find({}).toArray()).find((teacher) => normalizeName(teacher.name) === normalizeName(draft.name)) || null;
  }
  if (existing) {
    await applyMissingTeacherInfo(teacherCollection, existing, draft);
    return String(existing._id);
  }

  const doc = { ...draft, discoveryTeacherKey: teacherKey, discoveryStagingId: String(staging._id), createdAt: new Date() };
  try {
    const result = await teacherCollection.insertOne(doc);
    return String(result.insertedId);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const created = await teacherCollection.findOne({ discoveryTeacherKey: teacherKey });
    if (!created) throw error;
    await applyMissingTeacherInfo(teacherCollection, created, draft);
    return String(created._id);
  }
}

export async function approveStaging(id) {
  const stagingId = oid(id);
  if (!stagingId) throw new Error("Invalid staging item ID.");
  const stagingCollection = await col("stagingPlaylists");
  const item = await stagingCollection.findOne({ _id: stagingId });
  if (!item || !["pending", "publishing"].includes(item.status)) throw new Error("This staging item is not available to publish.");
  if (!item.classes?.length) throw new Error("Keep at least one video before publishing.");
  if (item.classes.length === 1 && item.allowSingleton !== true) {
    throw new Error("Confirm that this single video should be published as a standalone playlist.");
  }
  const subjectId = oid(item.playlist?.subjectId);
  if (!subjectId || !(await (await col("subjects")).findOne({ _id: subjectId }))) throw new Error("The selected Subject no longer exists.");
  if (item.playlist?.teacherId && !(await (await col("teachers")).findOne({ _id: oid(item.playlist.teacherId) }))) {
    throw new Error("The selected Teacher no longer exists.");
  }

  if (item.status === "pending") {
    const claim = await stagingCollection.updateOne(
      { _id: stagingId, status: "pending" },
      { $set: { status: "publishing", updatedAt: new Date() } },
    );
    if (!claim.modifiedCount) throw new Error("This staging item is already being published.");
  }

  let publishedPlaylistId = item.publish?.playlistId || "";
  try {
    let currentStaging = await stagingCollection.findOne({ _id: stagingId });
    const playlists = await col("playlists");
    let livePlaylist = await playlists.findOne({ discoveryStagingId: String(stagingId) });
    if (!livePlaylist) {
      const result = await playlists.insertOne({
        ...currentStaging.playlist,
        teacherId: currentStaging.playlist.teacherId || "",
        subjectId: String(subjectId),
        status: "draft",
        source: "ai-discovery",
        discoveryStagingId: String(stagingId),
        createdAt: new Date(),
      });
      livePlaylist = await playlists.findOne({ _id: result.insertedId });
    }
    publishedPlaylistId = String(livePlaylist._id);
    await playlists.updateOne({ _id: livePlaylist._id }, { $set: { status: "draft" } });
    const classesCollection = await col("classes");
    await classesCollection.updateMany(
      { playlistId: publishedPlaylistId, discoveryVideoId: { $exists: true } },
      { $set: { status: "draft" } },
    );
    invalidatePublicData();
    await playlists.updateOne(
      { _id: livePlaylist._id },
      {
        $set: {
          title: currentStaging.playlist.title,
          subjectId: String(subjectId),
          lang: currentStaging.playlist.lang,
          ytPlaylistUrl: currentStaging.playlist.ytPlaylistUrl,
          description: currentStaging.playlist.description,
          order: currentStaging.playlist.order,
        },
      },
    );
    if (currentStaging.publish?.playlistId !== publishedPlaylistId) {
      await stagingCollection.updateOne({ _id: stagingId }, { $set: { "publish.playlistId": publishedPlaylistId } });
    }

    for (const video of currentStaging.classes) {
      let existing = await classesCollection.findOne({ discoveryVideoId: video.ytId });
      if (!existing) {
        const duplicate = await classesCollection.findOne({ ytId: video.ytId });
        if (duplicate) throw new Error(`Video ${video.ytId} was added to the library while this item was under review.`);
        const result = await classesCollection.insertOne({
          title: video.title,
          playlistId: publishedPlaylistId,
          subjectId: String(subjectId),
          ytId: video.ytId,
          discoveryVideoId: video.ytId,
          description: video.description || "",
          tags: (video.metadata?.tags || []).join(", "),
          notePdfUrl: "",
          infographicUrls: [],
          order: video.order,
          status: "draft",
          discovery: video.metadata || {},
          createdAt: new Date(),
        });
        existing = await classesCollection.findOne({ _id: result.insertedId });
      } else if (existing.playlistId !== publishedPlaylistId) {
        throw new Error(`Video ${video.ytId} is already assigned to another discovery playlist.`);
      }
      await classesCollection.updateOne(
        { _id: existing._id, discoveryVideoId: video.ytId },
        {
          $set: {
            title: video.title,
            subjectId: String(subjectId),
            description: video.description || "",
            tags: (video.metadata?.tags || []).join(", "),
            order: video.order,
          },
        },
      );
      await stagingCollection.updateOne(
        { _id: stagingId },
        { $addToSet: { "publish.classIds": { id: String(existing._id), ytId: video.ytId } } },
      );
    }
    const teacherId = await applyTeacher(currentStaging);
    if (teacherId && !currentStaging.publish?.teacherId) {
      await stagingCollection.updateOne({ _id: stagingId }, { $set: { "publish.teacherId": teacherId } });
      currentStaging.publish = { ...currentStaging.publish, teacherId };
    }
    await playlists.updateOne(
      { _id: livePlaylist._id },
      { $set: { teacherId: currentStaging.playlist.teacherId || teacherId } },
    );
    const desiredVideoIds = currentStaging.classes.map((video) => video.ytId);
    await classesCollection.deleteMany({
      playlistId: publishedPlaylistId,
      discoveryVideoId: { $exists: true, $nin: desiredVideoIds },
    });
    await classesCollection.updateMany(
      { playlistId: publishedPlaylistId, discoveryVideoId: { $in: desiredVideoIds } },
      { $set: { status: "published" } },
    );
    await playlists.updateOne({ _id: livePlaylist._id }, { $set: { status: "published" } });
    await stagingCollection.updateOne(
      { _id: stagingId },
      { $set: { status: "approved", "publish.playlistId": publishedPlaylistId, "publish.teacherId": teacherId, publishedAt: new Date(), updatedAt: new Date() } },
    );
  } catch (error) {
    await stagingCollection.updateOne(
      { _id: stagingId, status: "publishing" },
      { $set: { status: "pending", publishError: error.message, updatedAt: new Date() } },
    );
    throw error;
  }
  invalidatePublicData();
  return { playlistId: publishedPlaylistId };
}
