// In-memory stand-in for the MongoDB calls used by the import pipeline.
export function fakeDb(data = {}) {
  let n = 0;
  const values = (doc, path) => path.split(".").reduce((found, key) => found.flatMap((v) => Array.isArray(v) ? v.map((x) => x?.[key]) : [v?.[key]]), [doc]);
  const match = (doc, query) => Object.entries(query).every(([path, want]) => {
    if (path === "$or") return want.some((q) => match(doc, q));
    const got = values(doc, path);
    if (want?.$in) return got.some((v) => want.$in.includes(v));
    if (typeof want === "object" && want && "$ne" in want) return got[0] !== want.$ne;
    if (want?.$lt) return got[0] < want.$lt;
    if (want?.$regex) return new RegExp(want.$regex).test(got[0] || "");
    return got.includes(want);
  });
  const col = async (name) => {
    const rows = (data[name] ||= []);
    return {
      createIndex: async () => {},
      find: (q = {}) => {
        const cursor = { sort: () => cursor, toArray: async () => structuredClone(rows.filter((d) => match(d, q))) };
        return cursor;
      },
      findOne: async (q) => structuredClone(rows.find((d) => match(d, q)) || null),
      insertOne: async (doc) => { const _id = `${name}${++n}`; rows.push({ _id, ...structuredClone(doc) }); return { insertedId: _id }; },
      updateOne: async (q, u, o = {}) => {
        let doc = rows.find((d) => match(d, q));
        if (!doc && o.upsert) rows.push((doc = { _id: `${name}${++n}`, ...structuredClone(q), ...structuredClone(u.$setOnInsert || {}) }));
        else if (!doc) return { modifiedCount: 0 };
        Object.assign(doc, structuredClone(u.$set || {}));
        for (const [k, v] of Object.entries(u.$inc || {})) doc[k] = (doc[k] || 0) + v;
        return { modifiedCount: 1 };
      },
      deleteMany: async (q) => { data[name] = rows.filter((d) => !match(d, q)); },
    };
  };
  return { data, col, oid: String };
}
