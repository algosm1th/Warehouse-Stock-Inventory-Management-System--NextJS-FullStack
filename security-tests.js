// security-tests.js
// Member 4 - Automated security tests for the Warehouse Inventory project
// Run from the project folder (app must be running with "npm run dev"):
//     node security-tests.js
//
// Needs: Node 24 (fetch is built in), and the project's own @prisma/client
// (already installed by "npm install"). No extra packages.

const { PrismaClient } = require("@prisma/client");
const { execSync } = require("child_process");

const BASE_URL = "http://localhost:3000";

// Fake test accounts (create these first - see notes at the bottom)
const STAFF_EMAIL = "staff@test.local";
// The password is NOT written in this file. Give it when running:
//     STAFF_PASSWORD='your-staff-password' node security-tests.js
const STAFF_PASSWORD = process.env.STAFF_PASSWORD || "";

// Fake email used only for the rate-limit test (Member 1 locks per email)
const RATE_LIMIT_EMAIL = "ratelimit-test@test.local";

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

// Runs Member 3's script (scripts/verify-integrity.js) and returns
// the "Tampered" number from its [products] line, or -1 if not found
function countTamperedProducts() {
  let output = "";
  try {
    output = execSync("npx tsx --env-file=.env scripts/verify-integrity.js", { encoding: "utf8" });
  } catch (err) {
    // The script may exit with an error code when it finds tampering
    output = String(err.stdout || "");
  }

  const lines = output.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.indexOf("[products]") !== -1) {
      const pos = line.indexOf("Tampered:");
      if (pos !== -1) {
        return Number(line.substring(pos + 9).trim());
      }
    }
  }
  return -1;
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
      // A separate fake email, so the real staff account does not get locked
      body: JSON.stringify({ email: RATE_LIMIT_EMAIL, password: "WrongPassword!" }),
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

  // Find a product that Member 3's code has already signed
  const product = await prisma.product.findFirst({
    where: { signature: { not: null } },
  });
  if (product === null) {
    report("Tamper test", false, "no signed products - run: npx tsx --env-file=.env scripts/sign-existing-records.js");
    await prisma.$disconnect();
    return;
  }

  // First check: before tampering, the product should be valid
  const before = countTamperedProducts();
  console.log("  before tampering: " + before + " tampered product(s)");

  const oldPrice = product.price;
  const fakePrice = oldPrice + 1000;

  // Change the price DIRECTLY in the database (like an attacker would),
  // skipping the app, so no new signature is made.
  await prisma.product.update({
    where: { id: product.id },
    data: { price: fakePrice },
  });
  console.log("  changed price of '" + product.name + "' from " + oldPrice + " to " + fakePrice);

  // Second check: run Member 3's verification script again
  const after = countTamperedProducts();
  console.log("  after tampering:  " + after + " tampered product(s)");

  let detected = false;
  if (after > before) {
    detected = true;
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
