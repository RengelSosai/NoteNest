# NoteNest

A student project for University of Vavuniya study resources with simulated payments. See [the classroom hosting and sharing guide](HOSTING.md) for an optional online demo.

## Start on Windows

1. Extract the ZIP and open the extracted folder containing `package.json`. If upgrading, follow **Updating a local installation** below before you start.
2. With Node.js 24 installed, type `cmd` in the File Explorer address bar and press Enter.
3. Run `npm ci` once to install the dependencies, then run `npm start`.
4. Open http://127.0.0.1:3000. Stop the server with Ctrl+C before restarting.

You can also open NoteNest.code-workspace in VS Code and use Run and Debug → Run NoteNest after installing dependencies.

**Read [Security setup](SECURITY-SETUP.md) before signing in.** Admin login requires your admin email, your NoteNest password and a new six-digit code each time. The same steps work in maintenance mode. New students and older unverified accounts need a code once.

**Practice on Windows.** Use a fictional student address such as `mary@example.test`. The default local admin uses `admin@notenest.test`. Find the initial admin password in the private `.env` on new installations. After requesting a code, check the Command Prompt where you ran `npm start`.

**Real email.** Stop the server, run `npm run setup:email` to configure Gmail and restart with `npm start`. For other mail providers and antivirus settings see [Security setup](SECURITY-SETUP.md). Uploads require a working scanner. Run `npm run check:av` to check it.

## Public home page

Start with **Find study notes**. Try TICT3153 or search by title or subject. Browse shows published resources from active accounts. Filter by type, price, faculty, year and semester. On mobile, More filters opens the academic filters. Sort by newest, lowest price or highest price. Clear filters resets the search.

Visitors can open previews, download free PDFs or report an issue. The public catalogue excludes seller account fields, pickup details, private file keys, student IDs and permission documents. Tap Verified seller or focus the badge and press Enter or Space for an explanation. Escape closes it. An admin checks the student ID. Review the preview for accuracy. Each Preview button has an accessible name that includes the resource title and module code. The sample collection is labelled separately. Guest reports enter the admin queue without automatically hiding a resource. Reports by signed-in members hide the item pending review.

Student login uses one email and password with no role menu. Dual-role accounts open in Buyer mode for browsing and Seller mode for uploads. Use the role switch to sell or browse after login. Single-role accounts keep their existing access. If a task needs another role, NoteNest asks before enabling it. Sellers need verification to publish. Admin login opens a separate workspace. Profile → Sign out returns to the public home page.

Guests see a button such as Log in to request TICT3153. Student login displays the selected module code, its subject when known and the selected resource type. Sign in to resume the prefilled request. Signed-in buyers can use Request this resource directly. A code outside the directory can be requested before Admin adds the module. Adding the same code connects those requests. Pending means the request is waiting for a match. Responded means a matching listing is available. The requester can select Mark fulfilled or Decline match. Declining returns the request to Pending. The same listing cannot be suggested again on that request, but a different match can still arrive. My Library groups purchases, free resources and My requests. A download made as a guest stays on that device and has no account history.

The footer links to About NoteNest (#about) and the Copyright and Academic Integrity Policy (#policy) before and after sign-in. The policy is also linked from Upload and Requests. Choose Back to NoteNest to return to an unfinished form with its file selections intact.

## Try the main workflow

Choose Buyer only, Seller only, or Buyer and Seller at registration. An existing member without a saved choice is asked once after sign-in. Profile → Add Buyer role or Add Seller role enables the second role later. Each email can be registered only once. The role switch appears only when both are enabled. Admin remains separate.

1. Create one account and enable both roles to try the full workflow. In Buyer mode, add a free sample to your library and save another resource.
2. Switch to Seller. Open Dashboard or Profile → Account settings → Seller verification. Enter a fictional registration number and choose a sample ID in PDF, JPG/JPEG or PNG format, up to 10 MB. Never upload a real ID to this local prototype. You can return to Buyer immediately.
3. In a separate browser profile, sign in as Admin. Open Approvals → Review ID. Compare the private full name and registration number with the ID, check the card layout, photo and trusted record, then tick each applicable confirmation and select Confirm ID review. Approve the matching submission or reject it with a reason. The app queues the ID file for deletion with either decision and retries if storage is unavailable. Registration numbers are locked during review and after approval. Rejected members can correct their details and resubmit.
4. The member receives a private message in Notifications in either mode. An open, visible tab checks for messages every five seconds in Buyer and Seller modes. The number beside Notifications counts unread messages, including approvals, request matches and sales. Opening Notifications clears the count and keeps the messages in the account. Once approved, use Seller mode to upload a resource PDF up to 100 MB. Released past papers and ICA papers require a written permission PDF up to 10 MB. For a paid paper, separately confirm that written permission explicitly permits resale. As Admin, open Approvals → Permission. Check the document, confirm distribution and any paid resale rights, then select Confirm permission review. Return to Approvals to approve or reject.
5. Use a second member with a different email to try buying the listing. Members cannot purchase their own listings. Library shows purchases while Sales shows simulated earnings and sales.
6. Open Profile from either mode to update the shared profile. Select Sign out at the bottom of Profile to end your session.

## ID checks and rejection

In Approvals choose Reject on a student ID or paper, enter a short reason without private information and select Confirm rejection. The seller receives the reason in Notifications. A rejected student can submit a replacement from Dashboard. The seller can edit a rejected paper and attach new permission.

Use only fictional IDs in this demo. Upload one or two PDF pages or a readable JPG or PNG of at least 320 by 160 pixels in either orientation. The upload limit is 10 MB. The server checks the file format, rejects duplicate registration numbers and prevents exact file reuse across pending and approved submissions. It deletes the ID file after a decision. A file fingerprint and a normalized registration fingerprint are retained for approvals and released on rejection. Previously deleted files cannot be checked for reuse.

On Windows, a local helper uses Windows OCR at upload and again during private review. If the reader finds no text or no recognizable student ID details, the submission stops before file storage. Partial matches and an unavailable reader require manual review. It builds on demand with the .NET Framework compiler and sends no file to an external service. Compare the university, student heading, name and registration number, and inspect the photo and card layout. Text recognition may make mistakes. It cannot establish identity or detect all edits. When OCR is unavailable, review manually.

The built-in demo checks the profile full name and registration number against three fictional examples in database/demoStudents.json. For example, use Nila Perera with 2025/DEMO/001 on a clearly labelled fictional test document. A different name for that number blocks submission. An unlisted number goes to manual review. Even a perfect match requires an admin decision. There is no connection to a university register.

To test a separate, exhaustive list, create data/student-register.json under the private data directory. Use this format with fictional entries.

```json
[{"registration":"2022/TEST/001","fullName":"Example Student"}]
```

Set STUDENT_REGISTER=1 in your private .env and restart. The private register replaces the sample list and is checked during upload, review and approval. A missing or unreadable list, unknown number, duplicate entry or mismatched name blocks approval while this option is enabled. The private register stays out of the source package. Never add real student records to this prototype.

## Student reviews, uploads and admin charts

Open Student reviews on a resource page. Visitors can read ratings and comments without seeing account names. In Buyer mode, a completed signed-in free download or a paid simulated purchase qualifies you to post a rating from 1 to 5 and an optional public comment up to 500 characters. You can edit your own review. Previewing, saving to Library and requesting an unused download link do not qualify. Older free downloads were not tracked by account. Download again while signed in to qualify. Reviews from suspended accounts are hidden.

During an upload, the percentage measures bytes sent to the server. A separate checking message appears at 100% while NoteNest validates and saves the submission. Wait for the success message or Listings page.

Admin → Dashboard shows registered student accounts, total downloads, simulated sales and up to five modules ranked by downloads. Dual-role accounts count once. The two monthly charts cover the current month and five previous months in Sri Lanka. Sales include completed paid orders only. Demo top-ups are excluded. Historical download totals from earlier releases include issued links. Newly completed downloads include guest downloads of free PDFs. Reading a preview does not increase the counter.

## Reading notes

From Browse, Explore or Saved, choose Preview. In Library or Seller → Listings, select Read PDF. Scroll through the pages in the resource page. Use the arrows beside the page number, or type a page number and press Enter. The minus and plus buttons change zoom. Select the percentage to fit the page width again.

Signed-in members can read all pages of free PDFs, their own uploads in either mode and resources they have purchased. For a free PDF, Download PDF works immediately and a signed-in buyer gets a library entry. Add to library also works without downloading. Before checkout, paid previews show up to two pages and hold back the final page of multi-page files. A one-page paid file shows only a rendered image of its upper half. Select Buy for LKR, add demo funds if needed, choose a simulated payment method, check the order summary and select Confirm simulated purchase. Cancel creates no order. The receipt lets you read or download the full PDF. The file also stays in Library. The original uploader and Admin retain access for management and review. Physical books show campus pickup details.

The reader uses PDF.js served locally from the installed pdfjs-dist package. It renders nearby pages on demand and uses authenticated byte ranges for large files in local storage. The optional S3 adapter reads a full object for viewing. The reader does not send files to an external viewer.

## Email and password checks

Sign-in, registration and password recovery check the email format when submitted. University and other valid email domains are accepted. The demo checks the format only and does not verify mailbox ownership.

Use 8–128 characters for a new password. For 8–11 characters, include a letter and a number. Longer passphrases are welcome. Avoid repeated characters, predictable passwords and your email address. Spaces at the ends do not count toward the minimum length. Passwords are case-sensitive and spaces are preserved at sign-in.

Enter the same new password twice when registering, resetting a password or changing it in Profile. The confirmation is checked in the browser. The server independently checks the new password. Existing passwords continue to work.

## Profile and privacy

Use Edit profile to update your full name, display name, phone number, faculty, degree programme and academic year. The email address you use for login is read-only. Other members see your display name on listings. Select the camera icon to add a profile photo. Admin profiles omit student details.

Purchased counts paid mock orders. Uploaded counts your current listings. Saved counts available resources you bookmarked. In Account settings, change your password or choose which request matches and sales appear in your notifications.

Only administrators can review pending student ID files. Review links are single-use and expire after 60 seconds. Study materials and permission documents still require PDF files.

The server checks that the current Admin session opened and confirmed the relevant document before approval. Replacing a permission file, changing the name under review or signing in again requires a fresh review. Rejection remains available with a reason. An older pending paid paper without a separate resale confirmation must be edited and submitted again. Existing published listings are unchanged.

The checks record a human decision. Admin is responsible for checking authenticity and the actual permission terms. This student demonstration uses fictional IDs and simulated transactions only.

## Reviewing a member as Admin

Choose Users, search by name or email and select the member's name. Back to Users restores the search. You can also select a member name from Approvals or an uploaded resource. Selecting your own admin name opens Profile.

User details shows the display name, email, join date, account status, seller verification and any academic details the member has entered. Buyer activity shows library orders and resource requests. Seller activity shows current listings and orders received. Both sides use the same account. Free orders are counted separately, and all spending and earnings are simulated.

Under Buyer activity, choose Requests and select Open beside a request. Review its status, module, submission date and any linked resource. Select Read PDF on a linked digital resource to view the document inside NoteNest. Back to User details returns to the same request. Close the details window or press Escape to return to the list. Viewing a request leaves its status unchanged.

Opening a member is read-only. Suspend and Enable remain separate actions in the directory. The member view excludes private full names, phone numbers, profile photos, bookmarks, passwords, registration numbers and ID files. Registration and ID review remain in Approvals for pending submissions.

Local storage includes 27 sample modules, 27 free study guides and 27 simulated paid workbooks. Each PDF has three pages. The sample set covers both semesters of Years 1 through 4 in all three faculties. Set SAMPLE_NOTES=0 before first launch to skip seeding. Profile photos are private to each account and resized to 192 by 192 pixels. Request matching uses module and resource type, without text or exam-year matching. Filters use the academic details assigned to each module. Seller download statistics count links issued.

## MySQL

SQLite is the local default under data/. To switch, create a dedicated empty MySQL database with utf8mb4 encoding and a database user with schema creation and read/write privileges limited to that database. In .env set MYSQL_URL=mysql://username:encodedPassword@127.0.0.1:3306/notenest and restart. Percent-encode special characters. Tables and sample modules are created on startup. SQLite data is not migrated automatically. The MySQL driver was tested on MariaDB 10.4.

## Files and checkout

Files are private under data/ by default, outside frontend/public/. Local download links are bound to the requesting account, single-use and expire after 60 seconds. For private AWS S3 storage, install the optional AWS SDK packages with npm.cmd install --include=optional, configure AWS_REGION, S3_BUCKET and credentials through the AWS default credential provider chain, then restart. Keep bucket public access blocked. Grant only object read, write and delete permissions for a dedicated private bucket. Student downloads from cloud storage stream through NoteNest with the same single-use 60-second ticket so that reviews unlock on completion. Untracked management links use S3 signed URLs that expire after 60 seconds. Configure lifecycle policies for previous versions and backups if retention matters. Switch storage only with a fresh database or migrate existing objects first.

## Demo balance transfers

New buyers and sellers start at LKR 0. Existing buyers keep their previous balance and transaction history. These are separate balances under one member account. Use two different members to demonstrate a purchase. You cannot buy your own listing.

1. As a verified Seller, publish an original PDF for LKR 125.
2. In a second browser profile, sign in as a different Buyer and select Buy for LKR 125. With a new account, confirm the LKR 125 demo top-up before choosing a payment method. Check the recipient and the projected balance.
3. Confirm once. The new buyer now has LKR 0 and can download the file. View the receipt in Transactions.
4. As the Seller, open Sales or select Refresh balance. The Seller has received LKR 125. No commission is deducted. Admin sees the completed transfer without the members’ private balances.

All three simulated methods use the same Buyer funds. Add demo funds from Transactions or cover a shortfall during checkout. Top-ups carry no cash value. Seller earnings cannot be withdrawn or used as Buyer funds. A free resource, cancellation or rejected payment changes neither balance. Earlier orders stay in history and do not change the starting balances.

A new paid purchase and its single transfer record are saved together in one database transaction. Each transfer uses the purchase ID, debits the Buyer and credits the Seller for the same amount. The database calculates balances from the stored opening balance, completed transfers and demo top-ups.

Checkout offers a simulated card, mobile wallet or bank transfer. Select a method to enable confirmation. No provider is connected, no money moves and no card or banking credentials are requested. Books use campus pickup.

Buyer → Transactions lists paid purchases. Search by title, module code or transaction ID, filter by payment method and select View receipt to print a copy or open the resource. Library keeps free and paid resources. Seller → Sales and Admin → Transactions also show free library additions, which do not contribute to payment totals.

The server records the method, amount in LKR, title, module code, resource type and buyer and seller display names at checkout. Earlier purchases remain accessible. Unknown historical methods show as “Method not recorded”. Starting the app adds the missing receipt fields to the existing purchases table.

## Tests and limits

Run npm.cmd test for isolated Jest integration tests. TEST_MYSQL_URL optionally points to a disposable empty database for the same tests. Never point tests at a working database. Tests create records there. Use a fresh database for each run.

Local and hosted sessions expire on restart. The hosted configuration expects HTTPS, sets secure cookies, limits repeated sign-in attempts and disables terminal password recovery. File previews cannot prevent copying. Use only fictional IDs and permitted sample materials. The cloud deployment and private S3 storage still need live verification.

## Source map

| Folder | Contents |
| --- | --- |
| frontend/src | React screens, login, profile photos, forms and API client |
| frontend/public | HTML, CSS and the book illustration. The build generates app.js. |
| backend | Express routes, authentication, sessions and upload handling |
| backend/storage | Private S3 and local file adapters with 60-second links |
| backend/payments | Simulated checkout and purchase records. No gateway or PayHere dependency. |
| database | MySQL table definitions, database adapter, sample PDF generator |
| tests | Jest and Supertest integration tests |
| scripts | First-run configuration and React build |
| shared | Validation rules, payment methods and PDF size limits |
| .github/workflows | GitHub Actions build and tests on SQLite and MySQL 8.4 |

Run all npm commands from the NoteNest folder containing package.json. Both frontend and backend share one package.json. The original local data remains in data/. To use MySQL, set MYSQL_URL in the generated .env file, stop the existing server, then use npm.cmd run start:mysql. The command refuses to start without a MySQL URL. The optional database/mysql.sql file lets you create the tables manually in a selected database. Startup populates missing initial modules automatically when the modules table is empty.

The browser icon uses frontend/public/nest.svg.

The shared colours in frontend/public/style.css are terracotta (#C65D3B) for the logo, icons and highlights, dark terracotta (#A7472A) for primary buttons with white text, warm beige (#F5E6D3) for banners, ivory (#FFFAF5) for the main background, dark brown (#3D2C29) for text, white (#FFFFFF) for resource cards and sage green (#52796F) for verified sellers and success messages.

For GitHub, the local repository already contains the workflow. Configure your own private repository as a remote before publishing. Never add .env or data/ to Git.




## Sample study materials

Independent revision material is in database/notes and database/samples.js. Course codes are based on the published [Technological Studies handbook](https://fts.vau.ac.lk/wp-content/uploads/2024/07/HB-2022.pdf#page=34), [Applied Science handbook](https://fas.vau.ac.lk/wp-content/uploads/2026/01/FAS-Handbook-2022-2023.pdf#page=60) and [Business Studies prospectus](https://fbs.vau.ac.lk/wp-content/uploads/2024/06/Prospectus-BBM-Honours-2022-2023.pdf#page=75). This is a selection of modules across different programmes and cohorts. The sample PDFs are original practice materials, not official lecture notes, past exam papers or active assessments. Prices are fictional.

Buyers can use Explore to find notes by module code, topic, faculty, year and semester. Suggestions do not add bookmarks or purchases automatically. Verified sellers can upload a note directly from a resource page or respond to an open request using its module and type.

## Duplicate PDF uploads

New resource uploads are checked by hashing a normalized copy of all PDF pages against saved listing PDFs, including pending and deleted listings. The first startup after upgrading indexes existing files. Missing files are logged and skipped. Renaming the file or changing its document title or author does not change the result. Proof documents and physical books are separate. Edit the existing listing to change its title or price.

Admins can open Notifications to see blocked uploads, the matching listing, and whether a paid order was found for the uploader. Review permissions before taking action. A match alone does not establish infringement. Edited or re-exported copies can evade exact matching.

## Modules and new uploads

In **Requests** and **Upload**, search by subject or code, or open the module dropdown. It starts with all faculties. A full code such as TICT-3153 selects the module automatically. Buyers can post requests with a new code. Verified sellers can choose **Ask admin to add** for an unlisted code. Under **Modules**, an admin selects a requested code and adds its details. The app connects waiting requests to the module. Keep the upload form open to retain any entries while the module is being added.

Published uploads appear in **Explore**. In **Listings**, use **View in Explore** to find a specific publication. The app checks for catalogue changes every five seconds and on window focus. If a paper is pending, it becomes visible after admin approval. If an antivirus error prevents publishing, run `npm run check:av` and see SECURITY-SETUP.md.

## Missing material notifications

Use **Requests → My requests** to track your own requests. When you post, NoteNest checks published materials for the same module, resource type and topic. If an item matches, review it before choosing **Mark fulfilled**. Use **Decline match** to keep looking. Use **Check again** on an older pending request to search current listings, excluding declined items.

A request that still needs a response sends one in-app notification to each active seller and admin except the requester. Dual-role accounts receive it in either mode. The message includes the module code, type and title. Sellers can open the specific request from the alert. The inbox checks for updates every five seconds while the tab is visible.

Choose **Requests → Upload for this request** to answer one buyer. The upload form keeps that request’s module and type and lets you change the listing title. The response goes out only when the listing is published, including after any required paper review. For a standard upload without a selected request, NoteNest compares the module, type and title, ignoring case, common punctuation, a repeated module code and labels such as “lecture notes”. Topic words, years and week numbers must still match. A different title can be linked by suggesting the published resource from Requests.

The requester gets one in-app message with **View notes** or **View material**, subject to the match preference in Profile. This opens the standard listing, so the usual purchase and preview rules still apply. Other active sellers, including the uploader, receive one short text update with the title and no link or buyer details. A buyer with both roles receives the buyer message once. Switch to Buyer to open it. A buyer can still decline a match or mark it fulfilled.

## Activity history

Choose **View history** on the relevant page. Only saved activity is shown. Search by keyword, filter by status or choose a range of local dates. On a phone, use **Filters** to show the additional fields.

| Account | History |
| --- | --- |
| Admin | Transactions, Notifications, Reports |
| Buyer | Requests, Notifications, Transactions including demo top-ups |
| Seller | Uploads including deleted listings, Sales, Notifications |

Open **View timeline** for recorded changes or **View receipt** for a simulated payment. Notifications remain in the account after reading. Viewing History leaves unread messages alone. Student accounts with both roles share their inbox. Orders, requests and uploads follow the selected role. The approval log remains under **Approvals → All History**.

Upgrading keeps existing records. Older records show the dates and current statuses saved by the previous version. Detailed change timelines start with this version.

## Updating a local installation

Stop the old app with Ctrl+C and back up the entire old folder. Extract the new version into a separate folder. Copy your old data folder (including notenest.db and all uploaded files) and private .env into the new NoteNest folder beside package.json before starting. If DATA_DIR or MySQL is configured, retain the same storage configuration. Run npm ci followed by npm start.

At startup the app checks saved PDF fingerprints and reads unindexed files. The first upload by creation time is retained, with listing ID breaking ties. Later matching listings are marked Deleted and removed from sale. Existing purchases retain access, and the original files stay in storage. The seller and active admins receive a notification for each newly removed listing. Missing files are skipped and logged. This cannot establish authorship or reliably match modified scans.

## Maintenance mode

Open the Admin dashboard and select Turn on maintenance mode. Confirm to pause visitor and student access. The setting persists across restarts. Admins can sign in through Admin login on the maintenance page to turn it off. Active student sessions can resume when the site reopens. The page checks for changes every five seconds.

## New seller notifications

When a seller registers, signs in, adds Seller access or switches to Seller mode, NoteNest checks for open requests without a proposed match. Each request appears once in Notifications. Requests posted by the same account are excluded. Earlier inbox entries keep their read status.
