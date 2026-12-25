import { test } from "node:test";
import assert from "node:assert/strict";
import { homeSubjectData, pickHomeSubjects } from "../lib/home-subjects.mjs";

const Y1 = "Honours 1st Year", Y2 = "Honours 2nd Year", Y4 = "Honours 4th Year", M = "Masters";
const s = (id, academicYear, name = id) => ({ id, name, academicYear });
const p = (subjectId, count = 1) => ({ subjectId, count });
const ids = (list) => list.map((x) => x.id);

test("no preference: at most 8, most videos first, none without videos", () => {
  const subjects = Array.from({ length: 25 }, (_, i) => s(`s${i}`, Y1));
  const out = pickHomeSubjects(subjects, subjects.slice(0, 12).map((x, i) => p(x.id, i + 1)));
  assert.deepEqual(ids(out), ["s11", "s10", "s9", "s8", "s7", "s6", "s5", "s4"]);
  assert.equal(pickHomeSubjects(subjects, []).length, 0);
});

test("enough matches: only the preferred year and All, up to 8", () => {
  const subjects = [...Array.from({ length: 9 }, (_, i) => s(`a${i}`, Y1)), s("other", Y2)];
  const out = pickHomeSubjects(subjects, subjects.map((x) => p(x.id)), Y1);
  assert.equal(out.length, 8);
  assert.ok(out.every((x) => x.academicYear === Y1));
});

test("backfill to 6: related family by nearest year, Masters last", () => {
  const subjects = [
    s("mine", Y1, "Microeconomics-I"), s("empty", Y1, "Macroeconomics-I"),
    s("adv", M, "Advanced Microeconomics"), s("macro4", Y4, "Macroeconomics IV"), s("micro2", Y2, "Microeconomics-II"),
    s("urban", Y2, "Urban Economics"), s("public", Y4, "Public Finance"), s("trade", M, "Trade"),
  ];
  const playlists = subjects.filter((x) => x.id !== "empty").map((x) => p(x.id));
  assert.deepEqual(ids(pickHomeSubjects(subjects, playlists, Y1)), ["mine", "micro2", "macro4", "adv", "urban", "public"]);
});

test("fewer than 6 video-backed subjects shows what exists", () => {
  const subjects = [s("a", M), s("b", Y1)];
  assert.deepEqual(ids(pickHomeSubjects(subjects, [p("a"), p("b")], M)), ["a", "b"]);
});

test("client payload holds only picked subjects without long text", () => {
  const data = homeSubjectData([{ ...s("a", Y1), description: "long" }, s("b", Y1)], [p("a")], ["All", Y1]);
  assert.deepEqual(Object.keys(data.cards), ["a"]);
  assert.equal(data.cards.a.description, undefined);
});
