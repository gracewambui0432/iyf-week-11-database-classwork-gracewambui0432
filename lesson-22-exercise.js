
// ============================================
// LESSON 22 — COMPLETE CLASSWORK
// Parts A, B, C, D + BONUS
// ============================================

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const JWT_SECRET =
  process.env.JWT_SECRET || "dev-only-not-a-real-secret";

// ============================================
// PART A — HAND-ROLLED AUTHENTICATION
// ============================================

const rawUsers = {
  docs: [],

  insertOne(doc) {
    const _id = this.docs.length + 1;
    this.docs.push({ _id, ...doc });
    return { insertedId: _id };
  },

  findOne(query) {
    const keys = Object.keys(query);

    return (
      this.docs.find((d) =>
        keys.every((k) => d[k] === query[k])
      ) || null
    );
  },
};

function registerNaive({ username, email, password }) {
  const { insertedId } = rawUsers.insertOne({
    username,
    email,
    password,
  });

  return {
    _id: insertedId,
    username,
    email,
    password,
  };
}

function seedAdminNaive() {
  rawUsers.insertOne({
    username: "admin",
    email: "admin@communityhub.io",
    password: "admin123",
  });
}

function loginNaive(email, password) {
  const user = rawUsers.findOne({ email });

  if (!user) {
    return {
      ok: false,
      error: "No account with that email",
    };
  }

  if (user.password !== password) {
    return {
      ok: false,
      error: "Wrong password",
    };
  }

  return { ok: true, user };
}

console.log("\n===== PART A =====");

const apiResponse = registerNaive({
  username: "amina",
  email: "amina@example.com",
  password: "chelsea2024",
});

seedAdminNaive();

console.log("API response:", JSON.stringify(apiResponse));
console.log("Database:", JSON.stringify(rawUsers.docs));

console.log(
  "Wrong email:",
  loginNaive("nobody@example.com", "x").error
);

console.log(
  "Wrong password:",
  loginNaive("amina@example.com", "x").error
);

// A1 ANSWERS:
// 1. Passwords are stored in plaintext.
// 2. Login compares plaintext passwords.
// 3. Registration returns the password in the response.
// 4. Different errors reveal whether an email exists.

// ============================================
// PART B — HASH PASSWORDS
// ============================================

async function registerHashed({
  username,
  email,
  password,
}) {
  const hashedPassword = await bcrypt.hash(password, 10);

  const { insertedId } = rawUsers.insertOne({
    username,
    email,
    password: hashedPassword,
  });

  // Never return the password or password hash.
  return {
    _id: insertedId,
    username,
    email,
  };
}

async function loginHashed(email, password) {
  const user = rawUsers.findOne({ email });

  if (
    !user ||
    !(await bcrypt.compare(password, user.password))
  ) {
    return {
      ok: false,
      error: "Invalid credentials",
    };
  }

  const { password: _password, ...safeUser } = user;

  return {
    ok: true,
    user: safeUser,
  };
}

async function seedAdminHashed() {
  const hashedPassword = await bcrypt.hash(
    "admin123",
    10
  );

  rawUsers.insertOne({
    username: "admin",
    email: "admin@communityhub.io",
    password: hashedPassword,
    role: "admin",
  });
}

// B3 ANSWERS:
// A real app can have many write paths.
// If one forgets to hash, plaintext may be stored.

async function partB() {
  console.log("\n===== PART B =====");

  rawUsers.docs = [];

  const response = await registerHashed({
    username: "amina",
    email: "amina@example.com",
    password: "chelsea2024",
  });

  await seedAdminHashed();

  console.log("Safe response:", response);
  console.log("Stored users:", rawUsers.docs);

  console.log(
    "Correct password:",
    await loginHashed(
      "amina@example.com",
      "chelsea2024"
    )
  );

  console.log(
    "Wrong password:",
    await loginHashed(
      "amina@example.com",
      "wrongpassword"
    )
  );
}

// ============================================
// PART C — MONGOOSE MODEL AND PASSWORD HOOK
// ============================================

let mongoose;
let User;
let hashPassword;

try {
  mongoose = require("mongoose");

  const userSchema = new mongoose.Schema(
    {
      username: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        minlength: 3,
        maxlength: 30,
      },

      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        match: /^\S+@\S+\.\S+$/,
      },

      password: {
        type: String,
        required: true,
        minlength: 6,
        select: false,
      },

      role: {
        type: String,
        enum: ["user", "admin"],
        default: "user",
      },
    },
    {
      timestamps: true,
    }
  );

  // C2 — HASH PASSWORD BEFORE SAVE
  hashPassword = async function hashPassword() {
    if (!this.isModified("password")) return;

    this.password = await bcrypt.hash(
      this.password,
      10
    );
  };

  userSchema.pre("save", hashPassword);

  // C3 — COMPARE PASSWORD METHOD
  userSchema.methods.comparePassword =
    function (candidate) {
      return bcrypt.compare(
        candidate,
        this.password
      );
    };

  User =
    mongoose.models.User ||
    mongoose.model("User", userSchema);

} catch (err) {
  if (err.code === "MODULE_NOT_FOUND") {
    console.log(
      "\nMongoose not installed. Part C skipped."
    );
  } else {
    throw err;
  }
}

// C4 — OFFLINE SAVE DEMONSTRATION
async function offlineSave(doc) {
  await hashPassword.call(doc);

  doc.unmarkModified("password");
  doc.unmarkModified("username");

  return doc;
}

async function partC() {
  console.log("\n===== PART C =====");

  if (!User) return;

  const careless = new User({
    username: "brian",
    email: "b@example.com",
    password: "plaintext123",
  });

  // The developer did not hash the password.
  // The model hook hashes it automatically.
  await offlineSave(careless);

  const firstHash = careless.password;

  console.log(
    "Password after save:",
    careless.password
  );

  console.log(
    "Password is hashed:",
    /^\$2[aby]\$/.test(careless.password)
  );

  // Change another field and save again.
  careless.username = "brian-updated";

  await offlineSave(careless);

  console.log(
    "Hash unchanged:",
    careless.password === firstHash
  );

  // C5 ANSWER:
  // findByIdAndUpdate() does not run pre("save").
  // For password changes, load the user, set the new
  // password, and call save(), or hash the password
  // explicitly before using an update query.
}

// ============================================
// PART D — JWT AND AUTHENTICATION MIDDLEWARE
// ============================================

function generateToken(userId) {
  return jwt.sign(
    { id: userId },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

async function protect(req, res, next) {
  const header = req.headers?.authorization;

  if (
    !header ||
    !header.startsWith("Bearer ")
  ) {
    return res
      .status(401)
      .json({ error: "Not authorized" });
  }

  let decoded;

  try {
    decoded = jwt.verify(
      header.slice("Bearer ".length),
      JWT_SECRET
    );
  } catch (err) {
    return res
      .status(401)
      .json({ error: "Not authorized" });
  }

  const user = rawUsers.findOne({
    _id: decoded.id,
  });

  if (!user) {
    return res
      .status(401)
      .json({ error: "Not authorized" });
  }

  const { password: _password, ...safeUser } = user;

  req.user = safeUser;

  return next();
}

// ============================================
// BONUS — AUTHORIZATION
// ============================================

function canEdit(post, user) {
  return (
    user.role === "admin" ||
    post.author.toString() ===
      user._id.toString()
  );
}

// BONUS ANSWER:
// The ownership/admin authorization check is missing.
// If the user is authenticated but not allowed,
// return HTTP 403 Forbidden.

// ============================================
// TESTING PART D WITH FAKE REQUESTS
// ============================================

function makeFakeRes() {
  return {
    statusCode: null,
    body: null,

    status(c) {
      this.statusCode = c;
      return this;
    },

    json(b) {
      this.body = b;
      return this;
    },
  };
}

async function partD() {
  console.log("\n===== PART D =====");

  const demoUser = {
    _id: "user-123",
    username: "amina",
    email: "amina@example.com",
    role: "user",
  };

  rawUsers.docs.push(demoUser);

  const token = generateToken(demoUser._id);

  console.log("JWT:", token);
  console.log("Decoded payload:", jwt.decode(token));

  // D2 — FORGE A TOKEN
  const [header, payload, signature] =
    token.split(".");

  const forgedPayload = {
    ...jwt.decode(token),
    id: "someone-elses-id",
  };

  const forged = [
    header,
    Buffer.from(
      JSON.stringify(forgedPayload)
    ).toString("base64url"),
    signature,
  ].join(".");

  try {
    jwt.verify(forged, JWT_SECRET);
  } catch (err) {
    console.log(
      "Forged token rejected:",
      err.name,
      err.message
    );
  }

  // D4a — NO AUTHORIZATION HEADER
  let req = { headers: {} };
  let res = makeFakeRes();

  await protect(req, res, () => {
    console.log("ERROR: next should not run");
  });

  console.log("No header:", res.statusCode);

  // D4b — INVALID TOKEN
  req = {
    headers: {
      authorization: "Bearer garbage",
    },
  };

  res = makeFakeRes();

  await protect(req, res, () => {
    console.log("ERROR: next should not run");
  });

  console.log("Garbage token:", res.statusCode);

  // D4c — VALID TOKEN
  req = {
    headers: {
      authorization: `Bearer ${token}`,
    },
  };

  res = makeFakeRes();

  let nextCalled = false;

  await protect(req, res, () => {
    nextCalled = true;
  });

  console.log("Next called:", nextCalled);
  console.log("req.user:", req.user);
}

// ============================================
// MAIN — RUN PARTS IN ORDER
// ============================================

async function main() {
  console.log("\n===== PART A =====");

  // Part A was demonstrated above.

  await partB();
  await partC();
  await partD();

  console.log("\nAll parts completed!");
}

main().catch((err) => {
  console.error(err);
});
