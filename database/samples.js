const { PDFDocument, StandardFonts, rgb } = require("pdf-lib");
const lessons = [
  [
    "TICT3153",
    "From requirements to test cases",
    [
      [
        "Write a testable requirement",
        "A functional requirement describes what the system does. A quality requirement sets a measurable condition on how well it does it.",
        "A buyer enters TICT3153. The catalogue returns only published listings for that module. With 100 test users, 95% of searches should finish within two seconds.",
        "Which statement can you verify without a timer?",
        "The module and publication status of every returned listing. The response-time target needs timing data.",
      ],
      [
        "Describe the use case",
        "Start with the actor, goal and preconditions. Write the normal flow first, then identify where a user can reach a different outcome.",
        "Actor: buyer. Goal: find revision notes. Precondition: signed in. Enter the module code, choose Notes and open a result. If the catalogue is empty, offer a request form.",
        "Is an empty result a system failure?",
        "No. An empty result is a valid alternative flow. A database timeout is an error and should show a retry option.",
      ],
      [
        "Test the boundaries",
        "Boundary value analysis checks inputs at and around the limits. Include expected outcomes so a second tester can repeat the test.",
        "For an integer price from 0 to 999,999 LKR, try -1, 0, 1, 999,998, 999,999 and 1,000,000. The first and last values must be rejected.",
        "What input tests the integer rule independently of the limits?",
        "Use 12.5. It falls inside the range but should fail the whole-number rule.",
      ],
    ],
  ],
  [
    "TICT2233",
    "Keys, joins and normalization",
    [
      [
        "Identify rows reliably",
        "A primary key uniquely identifies a row. A foreign key refers to a key in another table and can enforce a relationship between records.",
        "Module(code, name) and Note(id, title, moduleCode). Module.code is the primary key. Note.moduleCode refers to it. Many notes may use one module code.",
        "Why is title a poor primary key for Note?",
        "Two students can use the same title. A separate note ID allows both rows and lets a title change without changing its identity.",
      ],
      [
        "Choose the correct join",
        "An INNER JOIN returns matching pairs. A LEFT JOIN also keeps rows from the left table when no matching row exists on the right.",
        "SELECT m.code, COUNT(n.id) FROM Module m LEFT JOIN Note n ON n.moduleCode = m.code GROUP BY m.code",
        "Why use COUNT(n.id) instead of COUNT(*) here?",
        "A module with no notes still produces a row in the left join. Its note ID is NULL, so COUNT(n.id) correctly returns zero.",
      ],
      [
        "Remove repeated facts",
        "In a normalized design, store each module name once. A note refers to its module instead of repeating the name in every row.",
        "Suppose 40 notes contain both moduleCode and moduleName. A rename needs 40 edits. Move the name to Module and use a foreign key to reduce this to one edit.",
        "Should a purchase keep its original price?",
        "Yes. The amount paid is a fact about the transaction. The current listing price may change later.",
      ],
    ],
  ],
  [
    "TICT2222",
    "IPv4 addressing and subnetting",
    [
      [
        "Read a prefix",
        "An IPv4 address has 32 bits. A /24 prefix uses the first 24 bits for the network, leaving 8 host bits and 256 total addresses.",
        "For 192.168.10.42/24 the network is 192.168.10.0. The broadcast address is 192.168.10.255. Ordinary hosts use .1 through .254.",
        "How many addresses are in a /26 block?",
        "There are 32 - 26 = 6 host bits. Two to the power of six gives 64 addresses.",
      ],
      [
        "Find the subnet",
        "A /26 mask is 255.255.255.192. Its block size in the last octet is 256 - 192 = 64. The network boundaries are 0, 64, 128 and 192.",
        "192.168.10.78/26 falls in the 64 to 127 block. The network ends in .64, the broadcast ends in .127 and the usual host range is .65 to .126.",
        "Does 192.168.10.130 belong to the same /26?",
        "No. It belongs to the next block, 192.168.10.128/26.",
      ],
      [
        "Plan for a lab",
        "Choose enough host bits for all interfaces, including the router. For ordinary IPv4 LAN subnets reserve network and broadcast addresses.",
        "A lab needs 28 computers and one gateway. A /28 gives 14 usable addresses. A /27 gives 30, enough for 29 interfaces and one spare.",
        "What if the lab adds two printers?",
        "The total becomes 31 interfaces. A /27 is too small. A /26 provides 62 usable addresses.",
      ],
    ],
  ],
];
lessons.push(
  [
    "TICT3153",
    "UML practice workbook",
    [
      [
        "Use cases",
        "A use case describes a goal that matters to an actor. Define what the actor needs before drawing a diagram.",
        "A buyer requests a missing book. The system records the module, title and request owner. A seller later suggests a matching listing.",
        "Which participant initiates the request?",
        "The buyer. The seller participates in a separate use case that responds to the open request.",
      ],
      [
        "Class relationships",
        "Multiplicity describes how many instances can be connected at each end of a relationship.",
        "One module may have zero or more listings. Each listing must refer to exactly one module. Write 1 at the module end and 0..* at the listing end.",
        "Can a new module exist before any seller uploads a file?",
        "Yes. The lower bound of zero allows a module with no listings.",
      ],
      [
        "Sequence diagrams",
        "Read a sequence diagram from top to bottom. Separate the interface, application logic and database into lifelines.",
        "Buyer selects Buy. The server checks the price against the database, records the order and returns a receipt. The interface displays the receipt.",
        "What should happen if the displayed price is stale?",
        "Use an alternative branch. Return the changed price for confirmation and do not insert an order.",
      ],
    ],
    150,
  ],
  [
    "TICT2233",
    "SQL revision exercises",
    [
      [
        "Filter rows",
        "WHERE selects individual rows before grouping. Use an explicit sort order when ranking results.",
        "SELECT title, price FROM listings WHERE price > 0 ORDER BY price ASC, title ASC;",
        "Which prices appear first from 0, 120, 50 and 180?",
        "The result starts with 50, then 120 and 180. Zero fails the WHERE condition.",
      ],
      [
        "Group results",
        "GROUP BY creates a result for each distinct combination of grouping columns. HAVING filters completed groups.",
        "SELECT seller, COUNT(*) FROM purchases GROUP BY seller HAVING COUNT(*) >= 2;",
        "If Mira has two orders and Anu has one, who appears?",
        "Only Mira. Her count satisfies the minimum of two.",
      ],
      [
        "Handle missing data",
        "Use IS NULL to test for absent values. An empty string is a known value and differs from NULL.",
        "SELECT title FROM listings WHERE pickup IS NULL OR pickup = '';",
        "Why does pickup = NULL fail to find missing values?",
        "Ordinary comparisons involving NULL return unknown. WHERE keeps only true conditions.",
      ],
    ],
    120,
  ],
  [
    "TICT2222",
    "Network planning exercises",
    [
      [
        "Estimate capacity",
        "A network link carries bits per second. Convert file sizes in bytes to bits before dividing by link speed.",
        "A 15 MB file contains 120 megabits using decimal units. At 12 Mbps the ideal transfer time is 10 seconds.",
        "What happens at 6 Mbps?",
        "The ideal time doubles to 20 seconds. Protocol overhead can increase it.",
      ],
      [
        "Calculate propagation delay",
        "Propagation delay depends on path length and signal speed. It is separate from the time needed to transmit the bits.",
        "A 200 km fibre path with a signal speed of 200,000 km/s takes 0.001 seconds, or 1 ms, one way.",
        "What is the minimum round trip propagation delay?",
        "For a symmetric path, 2 ms. This excludes transmission, processing and queueing delays.",
      ],
      [
        "Locate the bottleneck",
        "A flow through several links cannot sustain a higher rate than the slowest available link.",
        "A path contains links rated at 100, 20 and 50 Mbps. With no other traffic the slowest link limits throughput to 20 Mbps.",
        "Which link should you upgrade first?",
        "Upgrade the 20 Mbps link. If it becomes 80 Mbps, the 50 Mbps link becomes the bottleneck.",
      ],
    ],
    180,
  ],
);
const classes = [
  ...require("./notes/tech.json").map((m) => ({
    ...m,
    faculty: "Technological Studies",
  })),
  ...require("./notes/applied.json").map((m) => ({
    ...m,
    faculty: "Applied Science",
  })),
  ...require("./notes/business.json").map((m) => ({
    ...m,
    faculty: "Business Studies",
  })),
];
// Keep module IDs stable so existing requests, orders and bookmarks continue to work.
const corrections = [
  ["TICT2142", "Database Systems", "TICT2233", "Database Management Systems"],
  ["TICT2213", "Computer Networks", "TICT2222", "Computer Networks"],
];
async function ensureModules(sql, insert) {
  const updated = new Set();
  for (const [old, subject, code, replacement] of corrections) {
    const [m] = await sql(
      "SELECT id FROM modules WHERE code=? AND subject=? AND faculty='Technological Studies'",
      old,
      subject,
    );
    if (!m || (await sql("SELECT id FROM modules WHERE code=?", code)).length)
      continue;
    if (
      !(
        await sql(
          "SELECT id FROM listings WHERE moduleId=? AND owner='notenest-samples'",
          m.id,
        )
      ).length
    )
      continue;
    await sql(
      "UPDATE modules SET code=?,subject=?,year=2,semester=2 WHERE id=?",
      code,
      replacement,
      m.id,
    );
    updated.add(code);
  }
  for (const { code, subject, faculty, year, semester } of classes) {
    if (!(await sql("SELECT id FROM modules WHERE code=?", code)).length)
      await insert("modules", { code, subject, faculty, year, semester });
  }
  return updated;
}
async function make(code, title, pages, practice) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor("NoteNest · Independent study notes");
  const text = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.19, 0.26),
    blue = rgb(0.18, 0.36, 0.51),
    light = rgb(0.93, 0.96, 0.98);
  for (let i = 0; i < 3; i++) {
    const p = doc.addPage([595, 842]);
    function line(value, y, size = 14, font = text, color = ink, maxLines = 5) {
      let rows = [],
        row = "";
      for (const word of value.trim().split(/\s+/)) {
        const buf = row ? row + " " + word : word;
        if (font.widthOfTextAtSize(buf, size) > 493) {
          rows.push(row);
          row = word;
        } else row = buf;
      }
      rows.push(row);
      if (rows.length > maxLines && size > 11)
        return line(value, y, size - 1, font, color, maxLines);
      if (rows.length > maxLines)
        throw Error("Text overflow in " + code + ": " + value);
      rows.forEach((t, j) =>
        p.drawText(t, { x: 50, y: y - j * (size + 6), size, font, color }),
      );
    }
    p.drawRectangle({ x: 0, y: 729, width: 595, height: 113, color: light });
    line(
      "NOTENEST     /     " +
        code +
        "     /     " +
        (practice ? "PRACTICE SET" : "STUDY NOTES"),
      796,
      11,
      bold,
      blue,
    );
    line(title, 753, 25, bold, ink, 1);
    if (practice) {
      line(
        ["Try these questions", "Concepts to review", "Worked answers"][i],
        670,
        23,
        bold,
      );
      line(
        [
          "Write your own responses before checking the answers on page 3.",
          "Use these ideas to review your reasoning after your first attempt.",
          "Compare your reasoning and results with each solution.",
        ][i],
        636,
        13,
      );
      for (let j = 0; j < 3; j++) {
        const y = 558 - j * 171;
        line(j + 1 + "   /   " + pages[j][0], y, 15, bold, blue);
        line(
          i === 1 ? pages[j][1] : practice[j][i === 0 ? 0 : 1],
          y - 30,
          14,
          text,
          ink,
          6,
        );
      }
    } else {
      const [topic, idea, example, question, answer] = pages[i];
      line(topic, 667, 22, bold, ink, 1);
      line(idea, 625);
      line("WORKED EXAMPLE", 503, 11, bold, blue);
      line(example, 471);
      line("CHECK YOUR UNDERSTANDING", 339, 11, bold, blue);
      line(question, 306, 14, text, ink, 3);
      line("ANSWER", 218, 11, bold, blue);
      line(answer, 186);
    }
    p.drawLine({
      start: { x: 50, y: 63 },
      end: { x: 545, y: 63 },
      thickness: 1,
      color: light,
    });
    line("Independent sample material    /    " + code, 42, 11, text, blue);
    p.drawText(i + 1 + " of 3", {
      x: 515,
      y: 42,
      font: bold,
      size: 11,
      color: blue,
    });
  }
  return Buffer.from(await doc.save());
}
module.exports = async function seed({ sql, insert, files }) {
  const owner = "notenest-samples";
  if (!(await sql("SELECT id FROM users WHERE id=?", owner)).length)
    await sql(
      "INSERT INTO users (id,createdAt,name,role) VALUES (?,?,?,?)",
      owner,
      Date.now(),
      "NoteNest",
      "Sample",
    );
  const updated = await ensureModules(sql, insert);
  const entries = lessons.map(([code, title, pages, price = 0]) => ({
    code,
    title,
    pages,
    price,
  }));
  for (const m of classes) {
    entries.push({ ...m, price: 0, practice: null });
    if (m.practice)
      entries.push({
        ...m,
        title: m.title + " · Practice",
        price: 80 + 20 * m.year,
      });
  }
  for (const { code, title, pages, price, practice, faculty } of entries) {
    const [m] = await sql("SELECT id,faculty FROM modules WHERE code=?", code);
    if (!m || (faculty && m.faculty !== faculty)) continue;
    const [existing] = await sql(
      "SELECT id FROM listings WHERE owner=? AND moduleId=? AND title=?",
      owner,
      m.id,
      title,
    );
    if (existing && !updated.has(code)) continue;
    const fileKey = await files.put(await make(code, title, pages, practice));
    if (existing) {
      await sql(
        "UPDATE listings SET fileKey=?,pageCount=3 WHERE id=?",
        fileKey,
        existing.id,
      );
      continue;
    }
    const intro = practice
      ? "Three original practice questions, a concept review and worked answers. Simulated purchase only. "
      : price
        ? "Paid sample workbook. Simulated purchase only. "
        : "Free study notes with worked examples and self-check answers. ";
    await insert("listings", {
      owner,
      moduleId: m.id,
      title,
      kind: "Notes",
      description: intro + pages.map((a) => a[0]).join(" · "),
      price,
      status: "Published",
      pageCount: 3,
      fileKey,
    });
  }
};
