// ============================================
// LESSON 21 — COMPLETED
// ============================================

const rawPosts = {
  docs: [],
  insertOne(doc) {
    const _id = this.docs.length + 1;
    this.docs.push({ _id, ...doc });
    return { acknowledged: true, insertedId: _id };
  },
  find(query = {}) {
    const keys = Object.keys(query);
    return this.docs.filter((d) => keys.every((k) => d[k] === query[k]));
  },
  findOne(query = {}) {
    return this.find(query)[0] || null;
  },
};

const requestsFromTheInternet = [
  { title: "Hello CommunityHub", content: "My first real post.", author: "amina", likes: 0 },
  { titel: "Typo in the field name", content: "Notice the missing 'l'.", author: "brian" },
  { title: "", content: "Empty title, and likes is a string.", author: "cyrus", likes: "3" },
  { title: "No content and no author at all" },
];

console.log("\n===== PART A — the raw driver =====");
for (const body of requestsFromTheInternet) {
  const result = rawPosts.insertOne(body);
  console.log(`  stored _id=${result.insertedId}  ->`, JSON.stringify(body));
}
console.log(`  documents now in the collection: ${rawPosts.docs.length}  (how many are valid? 1)`);

// A5 ANSWER:
// 1. Check required fields exist (title, content, author)
// 2. Check title length >=3 and <=200, content >=10
// 3. Check types - likes must be a number, not "3"
// 4. Strip unknown fields like 'titel', trim strings, add defaults + timestamps
// If a teammate adds a 5th route and forgets the list, bad data gets in again.
// That is why we need ONE central model, not checks copied in every route.

const postSchemaDef = {
  title:     { type: "string",  required: true, minlength: 3, maxlength: 200, trim: true },
  content:   { type: "string",  required: true, minlength: 10 },
  author:    { type: "string",  required: true },
  likes:     { type: "number",  default: 0 },
  published: { type: "boolean", default: true },
};

// B1
function castValue(value, type) {
  if (value === undefined || value === null) return value;
  if (type === "number") {
    const n = Number(value);
    return Number.isNaN(n) ? undefined : n;
  }
  if (type === "string") return String(value);
  if (type === "boolean") return Boolean(value);
  return value;
}

// B2
function applyDefaults(doc, schema) {
  const out = { ...doc };
  for (const key in schema) {
    if (out[key] === undefined && schema[key].default !== undefined) {
      out[key] = schema[key].default;
    }
  }
  return out;
}

// B3
function validate(doc, schema) {
  const errors = [];
  for (const key in schema) {
    const rule = schema[key];
    const val = doc[key];
    if (rule.required && (val === undefined || val === null || val === "")) {
      errors.push(`${key} is required`);
      continue;
    }
    if (val === undefined) continue;
    if (rule.type === "string" && typeof val !== "string") errors.push(`${key} must be a string`);
    if (rule.type === "number" && typeof val !== "number") errors.push(`${key} must be a number`);
    if (rule.minlength && typeof val === "string" && val.length < rule.minlength) {
      errors.push(`${key} must be at least ${rule.minlength} characters`);
    }
    if (rule.maxlength && typeof val === "string" && val.length > rule.maxlength) {
      errors.push(`${key} must be at most ${rule.maxlength} characters`);
    }
  }
  return errors;
}

// B4
function defineModel(schema, collection) {
  return {
    create(body) {
      // 1. whitelist
      let doc = {};
      for (const key in schema) {
        if (body[key] !== undefined) doc[key] = body[key];
      }
      // 2. trim
      for (const key in schema) {
        if (schema[key].trim && typeof doc[key] === "string") doc[key] = doc[key].trim();
      }
      // 3. cast
      for (const key in schema) {
        if (doc[key] !== undefined) doc[key] = castValue(doc[key], schema[key].type);
      }
      // 4. defaults
      doc = applyDefaults(doc, schema);
      // 5. validate
      const errors = validate(doc, schema);
      if (errors.length > 0) return { ok: false, errors };
      // 6. timestamps
      const now = new Date();
      doc.createdAt = now;
      doc.updatedAt = now;
      // 7. insert
      collection.insertOne(doc);
      return { ok: true, doc };
    }
  };
}

// B5
const cleanPosts = { docs: [], insertOne(doc) { const _id = this.docs.length + 1; this.docs.push({ _id, ...doc }); return { acknowledged: true, insertedId: _id }; } };
const Post = defineModel(postSchemaDef, cleanPosts);
console.log("\n===== PART B — your mini-ODM =====");
for (const body of requestsFromTheInternet) {
  const result = Post.create(body);
  console.log(result.ok ? "  ACCEPTED " : "  REJECTED ", result.ok ? result.doc : result.errors);
}

// B6 ANSWER:
// Lines: ~50 lines. Most annoying: validation - lots of ifs for every rule.
// Nothing protects a route that calls cleanPosts.insertOne() directly -
// it bypasses the model completely. That's why we must never expose raw collection.

// PART C
let mongoose;
try { mongoose = require("mongoose"); } catch { console.log("\n===== PART C — skipped: run `npm install mongoose` ====="); }

if (mongoose) {
  const postSchema = new mongoose.Schema({
    title: { type: String, required: [true, 'Title is required'], minlength: [3, 'Title must be at least 3 characters'], maxlength: [200, 'Title must be at most 200 characters'], trim: true },
    content: { type: String, required: [true, 'Content is required'], minlength: [10, 'Content must be at least 10 characters'] },
    author: { type: String, required: [true, 'Author is required'] },
    likes: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
  }, { timestamps: true });

  postSchema.pre("save", function (next) { this.title = this.title.trim(); next(); });

  const MongoosePost = mongoose.model("Post", postSchema);

  (async () => {
    console.log("\n===== PART C — real Mongoose (offline validation) =====");
    for (const body of requestsFromTheInternet) {
      const doc = new MongoosePost(body);
      try { await doc.validate(); console.log("  ACCEPTED ", doc.toObject()); }
      catch (err) { console.log("  REJECTED ", Object.values(err.errors).map(e => e.message)); }
    }
    // C3
    const typo = new MongoosePost(requestsFromTheInternet[1]);
    console.log("\n  C3 titel bug -> title:", typo.title, "| titel:", typo.titel, " <- dropped silently");

    // C4 - only if MONGODB_URI set
    if (process.env.MONGODB_URI) {
      await mongoose.connect(process.env.MONGODB_URI);
      const saved = await MongoosePost.create({ title: "Hello CommunityHub", content: "My first real post.", author: "amina" });
      const found = await MongoosePost.findById(String(saved._id));
      console.log("  C4 found by STRING id:", !!found);
      const noValidate = await MongoosePost.findByIdAndUpdate(saved._id, { title: "x" }, { new: true });
      console.log("  C4 without runValidators, title 'x' SAVED (bad!):", noValidate.title);
      try { await MongoosePost.findByIdAndUpdate(saved._id, { title: "x" }, { new: true, runValidators: true }); }
      catch (e) { console.log("  C4 WITH runValidators, REJECTED:", Object.values(e.errors).map(x => x.message)); }
      await mongoose.disconnect();
    }
    // BONUS ANSWER:
    // ORM makes WORSE: performance / magic - hard to debug, hides real queries, strict schema slows quick prototypes.
    // Mongoose rules live ONLY in Node. Editing in Compass bypasses them completely.
    // A SQL DB would still enforce NOT NULL / CHECK / FOREIGN KEY at the database level.
  })();
}