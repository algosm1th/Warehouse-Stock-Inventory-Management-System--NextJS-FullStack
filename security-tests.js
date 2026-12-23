// security-tests.js
// Member 4 - Automated security tests for the Warehouse Inventory project
// Run from the project folder (app must be running with "npm run dev"):
//     node security-tests.js
//
// Needs: Node 24 (fetch is built in), and the project's own @prisma/client
// (already installed by "npm install"). No extra packages.

const { PrismaClient } = require("@prisma/client");

const BASE_URL = "http://localhost:3000";

// Fake test accounts (create these first - see notes at the bottom)
const STAFF_EMAIL = "staff@test.local";
// The password is NOT written in this file. Give it when running:
//     STAFF_PASSWORD='your-staff-password' node security-tests.js
const STAFF_PASSWORD = process.env.STAFF_PASSWORD || "";

// Routes that a staff user should NOT be allowed to use
const ADMIN_ROUTES = ["/api/users", "/api/audit-logs", "/api/system-config"];

let passed = 0;
let failed = 0;

function report(testName, ok, details) {
  if (ok) {
    passed = passed + 1;
    console.log("PASS  - " + testName + "  (" + details + ")");
  } else {
    failed = failed + 1;
    console.log("FAIL  - " + testName + "  (" + details + ")");
  }
}

// Logs in and returns the session cookie text, or "" if login failed
async function login(email, password) {
  const res = await fetch(BASE_URL + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: email, password: password }),
  });

  if (res.status !== 200) {
    return "";
  }

  const setCookie = res.headers.get("set-cookie");
  if (setCookie === null) {
    return "";
  }

  // Keep only the "session_id=..." part
  const firstPart = setCookie.split(";")[0];
  return firstPart;
}

// ---------------- TEST 1: staff cannot use admin routes ----------------
async function testRoleAccess() {
  console.log("\n=== Test 1: Role access (staff -> admin routes) ===");

  const cookie = await login(STAFF_EMAIL, STAFF_PASSWORD);
  if (cookie === "") {
    report("Staff login", false, "could not log in as staff");
    return;
  }
  report("Staff login", true, "got session cookie");

  for (let i = 0; i < ADMIN_ROUTES.length; i++) {
    const route = ADMIN_ROUTES[i];
    const res = await fetch(BASE_URL + route, {
      headers: { Cookie: cookie },
    });

    if (res.status === 403) {
      report("Block " + route, true, "got 403 Forbidden");
    } else {
      report("Block " + route, false, "expected 403, got " + res.status);
    }
  }
}

// ---------------- TEST 2: login rate limit (Member 1) ----------------
async function testRateLimit() {
  console.log("\n=== Test 2: Login rate limiting ===");

  let blockedAt = 0;

  for (let attempt = 1; attempt <= 10; attempt++) {
    const res = await fetch(BASE_URL + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: STAFF_EMAIL, password: "WrongPassword!" }),
    });

    console.log("  attempt " + attempt + " -> status " + res.status);

    if (res.status === 429 && blockedAt === 0) {
      blockedAt = attempt;
    }
  }

  if (blockedAt > 0 && blockedAt <= 6) {
    report("Rate limit", true, "blocked at attempt " + blockedAt);
  } else if (blockedAt > 6) {
    report("Rate limit", false, "blocked too late, at attempt " + blockedAt);
  } else {
    report("Rate limit", false, "never got 429 in 10 wrong attempts");
  }
}

// ---------------- TEST 3: tamper detection (Member 3) ----------------
async function testTamper() {
  console.log("\n=== Test 3: Tamper detection ===");

  const prisma = new PrismaClient();

  const product = await prisma.product.findFirst();
  if (product === null) {
    report("Tamper test", false, "no products in database - add one first");
    await prisma.$disconnect();
    return;
  }

  const oldPrice = product.price;
  const fakePrice = oldPrice + 1000;

  // Change the price DIRECTLY in the database (like an attacker would),
  // skipping the app, so no new signature is made.
  await prisma.product.update({
    where: { id: product.id },
    data: { price: fakePrice },
  });
  console.log("  changed price of '" + product.name + "' from " + oldPrice + " to " + fakePrice);

  // TODO: replace this with Member 3's real verification check once it exists.
  // For example, it might be an API route like GET /api/products/<id>/verify
  // that returns { valid: true/false }.
  let detected = false;
  const res = await fetch(BASE_URL + "/api/products/" + product.id + "/verify");
  if (res.status === 200) {
    const data = await res.json();
    if (data.valid === false) {
      detected = true;
    }
  }

  report("Tamper detected", detected, detected ? "signature check caught the change" : "change was NOT caught");

  // Put the real price back so the test data stays clean
  await prisma.product.update({
    where: { id: product.id },
    data: { price: oldPrice },
  });
  console.log("  restored original price " + oldPrice);

  await prisma.$disconnect();
}

async function main() {
  console.log("Running security tests against " + BASE_URL);

  await testRoleAccess();
  await testRateLimit();   // run after Test 1, since it may lock the staff account
  await testTamper();

  console.log("\n=== Summary: " + passed + " passed, " + failed + " failed ===");
}

main();

// NOTES
// - Make a staff test user: register at /register with STAFF_EMAIL/STAFF_PASSWORD,
//   then change its "role" field to "staff" in the Atlas web UI (Browse Collections -> User).
//   Right now the app gives every new signup the admin role, so this step matters.
// - Test 2 and Test 3 are expected to FAIL until Member 1 and Member 3 finish their parts.
//   Run once now and screenshot the failures as "before" evidence for the report.
