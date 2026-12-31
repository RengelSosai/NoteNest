# NoteNest

**A University-Based Academic Resource Sharing and Marketplace Platform**

[Open NoteNest](https://notenest-vavuniya.netlify.app/) · [Download the latest project ZIP](https://github.com/RengelSosai/NoteNest/archive/refs/heads/main.zip) · [Demonstration steps](#demonstration-steps) · [Password recovery](#11-authentication-and-password-recovery)

NoteNest helps students at the University of Vavuniya find notes by module code or subject, preview PDFs and request missing material. Verified student sellers respond to requests. Administrators review student IDs, permissions and complaints.

This is an academic demonstration. Payments use simulated balances in Sri Lankan rupees. The bundled student register is fictional. Use fictional accounts, sample ID documents and materials you have permission to share.

## Run locally on Windows, macOS or Linux

Install [Node.js 24 LTS](https://nodejs.org/) version 24.14.0 or later in the 24.x line. Extract the ZIP first. On Windows, open the **NoteNest-main** folder that contains **package.json**, type `cmd` in File Explorer’s address bar and press Enter.

```sh
node --version
npm ci
npm test
npm start
```

Visit [http://127.0.0.1:3000](http://127.0.0.1:3000) and leave that terminal running. Press Ctrl+C to stop. The development command `npm run dev` runs the same setup and start sequence. The local server serves both React and the API.

The first start creates a private `.env` file with the initial administrator login and a local `data/` directory. Choose **Log in → Admin login** and change the password in Profile. After the first sign-in, the database holds the current password hash. Editing the initial settings does not reset an existing account. Keep these files outside submissions and version control.

### Commands

| Command | Purpose |
| --- | --- |
| `npm ci` | Install the dependencies pinned by the lockfile. |
| `npm test` | Run the Node integration suite in temporary storage. |
| `npm run build` | Bundle the local React application with esbuild. |
| `npm run build:netlify` | Package the web assets and Node server locally. This command does not deploy. |
| `npm run check:av` | Check the configured standalone scanner before trying uploads. |
| `npm run start:mysql` | Run the optional MySQL configuration after setting up the database and `MYSQL_URL`. |

### If something goes wrong

- **ENOENT or missing package.json** — Run `dir package.json` in Command Prompt. If no file appears, open the inner project folder and retry. On macOS or Linux use `ls package.json`.
- **Missing script** — Check `npm run` and confirm you downloaded the current main branch.
- **Uploads blocked** — Check [the scanner configuration](#upload-checks). Browsing and search work without a local upload scanner.
- **A password reset link is plain text** — Put the full link on a separate line in the email body. Keep the subject short. Request a fresh link if it was exposed, expired or already used.

## 1. Problem Statement

University students often face difficulties finding relevant lecture
notes, past papers, ICA papers and other academic resources.

Existing resources are frequently distributed through private groups,
personal contacts and social media platforms. This makes academic
materials difficult to discover, organize and access.

NoteNest addresses these problems by providing a centralized platform
where students can securely share and access academic resources.

## 2. Objectives

- Provide a centralized academic resource marketplace.
- Improve access to educational materials.
- Encourage knowledge sharing among university students.
- Allow students to request unavailable academic resources.
- Support verified student contributors.
- Protect user information and academic resources.
- Provide a simple and accessible user interface.

## 3. Main Features

### Buyer Features

- User registration and login.
- Browse available academic resources.
- Search by module code and subject name.
- Filter academic resources.
- Preview available PDF materials.
- Request missing academic resources.
- Purchase academic materials using simulated payments.
- Access free academic resources.
- Review matches and receive links to requested material.
- Report inappropriate or copyrighted materials.

### Seller Features

- Student identity verification.
- Upload academic PDF resources.
- Set resource prices.
- Manage uploaded materials.
- View academic resource requests.
- Receive request notifications.
- Automatically populate upload details from selected requests.
- Respond to buyer requests by uploading relevant PDFs.
- Manage seller profiles and contributions.

### Administrator Features

- Separate administrator login.
- Manage registered users.
- Review student identity verification requests.
- Manage academic resources.
- Review reported content.
- Monitor platform activities.
- Manage inappropriate content.
- Maintain platform security.
- Review student password resets and create private, single-use links.

## 4. Academic Module Management

NoteNest includes 50 academic modules covering all four academic
years of the BICT (Hons) degree programme.

| Academic Year | Semester 1 | Semester 2 | Total |
|---------------|------------|------------|-------|
| Level 1       | 6          | 7          | 13    |
| Level 2       | 6          | 7          | 13    |
| Level 3       | 7          | 8          | 15    |
| Level 4       | 2          | 7          | 9     |
| Total         | 21         | 29         | 50    |

Both GPA and non-GPA modules are included.

Users can search and filter resources using module codes and
module names.

## 5. Resource Categories

- Lecture Notes
- Past Papers
- ICA Papers
- Books

## 6. Missing Resource Request System

The request system allows buyers to request academic resources
that are currently unavailable on the platform.

### Workflow

1. Buyer creates a resource request.
2. Buyer selects the relevant academic module.
3. Buyer enters the topic and any relevant year or week.
4. Sellers receive or view the request.
5. A verified seller selects the request.
6. The upload form automatically fills relevant request details.
7. The seller uploads the requested PDF.
8. The resource becomes available according to platform rules.

## 7. Technology Stack

| Component | Implementation |
| --- | --- |
| Frontend | React 18, JSX, JavaScript, HTML and CSS, bundled by esbuild |
| API | Node.js 24, Express 5, JSON requests and Formidable multipart uploads |
| Storage | Local SQLite and private files, Netlify PostgreSQL for records and private file bytes, optional MySQL and S3 adapters |
| Documents | PDF.js viewer, pdf-lib previews and PDFium reconstruction on Netlify |
| Accounts | Salted scrypt password hashes, server-side sessions and optional WebAuthn recovery passkeys |
| Testing | Node test runner and Supertest |
| Version control | Git and GitHub |

## 8. System Architecture

```mermaid
flowchart TD
    A[Buyer, seller or administrator] --> B[React in the browser]
    B <-->|JSON, PDF and multipart requests| C[Express API and access checks]
    C <-->|Local| D[SQLite and private files]
    C <-->|Netlify| E[PostgreSQL records and private files]
    C -->|Optional reset email| F[Brevo or SMTP]
```

The browser filters the loaded catalogue. For a missing item it sends `POST /api/request`. The server checks the buyer role and the request fields, stores the request and looks for a matching listing. A match can trigger a private buyer alert. Otherwise, active sellers and administrators receive the request. Sellers joining later can see outstanding requests. A seller can open a request to prefill the upload form. When a targeted response is published, the requester can receive a link and other sellers receive a short notice without a link.

## 9. Project Structure

```text
NoteNest/
|
|-- backend/
|-- frontend/
|-- database/
|-- tests/
|-- scripts/
|-- shared/
|-- netlify/
|-- netlify.toml
|-- Dockerfile
|-- .env.example
|-- .gitignore
|-- package.json
|-- package-lock.json
|-- README.md
```

| Folder | Description |
|--------|-------------|
| backend | Server-side application logic |
| frontend | User interface and client-side functionality |
| database | Database structure and SQL files |
| tests | Automated integration checks with a temporary database |
| scripts | Setup, build and maintenance scripts |
| shared | Shared application resources |
| netlify | Server entry point and hosted PostgreSQL migrations |

## 10. Installation and demonstration

Use the quick start above. On Windows, extract the ZIP and open Command Prompt in the extracted folder. `npm run dev` also starts the application. Local storage is SQLite plus private files under `data/`. A previous installation can be restored locally by stopping its server and copying its private `.env` and `data/` together after making a backup. Never submit either of them.

### Upload checks

Windows uses Microsoft Defender by default. Linux requires a ClamAV daemon with current signatures. Keep its port private and set `CLAMD_HOST` and `CLAMD_PORT` as needed. Run `npm run check:av` before the demo. Uploads are blocked if the scanner is unavailable or cannot clear a file. For large files configure the scanner’s stream and scan size limits to cover the project limits. Text recognition is Windows-specific. Manual ID review is still required.

### Demonstration steps

1. Create a Buyer account. In Requests, open Request missing material. Choose Year 3, Semester 1, TICT3142 and Notes. Enter 2026 as the topic and submit.
2. Register a Seller using a second fictional email. Use a simulated student card matching a fictional record from `database/demoStudents.json`. Never upload a real identity document for a demo.
3. In a separate browser session log in as Admin. In Approvals, open the card, compare it with the fictional record, complete the checks and approve the seller.
4. In the seller inbox, click the request message. Check the prefilled module, title and resource type. Add an original PDF and confirm sharing rights. Papers require separate permission and review.
5. Open the buyer notification to view the resource. Sellers receive a short upload notice. Check the listing in Explore. Repeat the same PDF upload to demonstrate duplicate rejection.
6. Use the Year 4 module filter. Semester 1 has two ICT modules and Semester 2 has seven. Other faculties can appear in the all-faculties view.

### Hosting

**Netlify full application.** The included `netlify.toml` uses `npm run build:netlify` to package the normal React entry point, reader and public artwork into `dist`. The Express API runs at `/api/*` through `netlify/server/index.mjs`. The site requires Netlify Server and Netlify Database. The platform applies the ordered PostgreSQL migrations on deployment. Never publish the source folder or `netlify/server` as static assets.

On a new deployment set a unique `ADMIN_PASSWORD` of at least 16 characters via the hosting provider or set `NOTENEST_ADMIN_HASH` to an existing NoteNest-format scrypt hash. Keep both out of Git. Use a dedicated administrator mailbox for self-service recovery. These settings initialise the first admin. After signing in, change the password through Profile. For self-service email recovery see section 11.

The hosted database contains the accounts, requests, session records, transactions and private file bytes. It starts with a single import of 54 study resources generated from the project source. It never imports the local database or local uploads. Review receipts and download tickets are short-lived and may require reopening a document after the server restarts.

**Hosted upload handling.** The Netlify deployment screens PDF structures for active content and rebuilds pages using rendered images. The downloadable copy loses text selection, links and interactive features. PNGs and JPEGs are decoded and re-encoded. Complex files may exceed server time or memory limits. This document processing does not provide signature-based antivirus. Configure `CLAMD_HOST` and `CLAMD_PORT` on a trusted private route to add ClamAV checks. The Windows and standalone Node configurations still require Defender or ClamAV.

**Full application.** Deploy the Dockerfile as one long-running instance behind a trusted HTTPS reverse proxy. Attach persistent storage at `/data`, provide a separate `ADMIN_EMAIL` and a new random `ADMIN_PASSWORD` of at least 16 characters as server secrets, and configure a private ClamAV daemon. Use `/healthz` as the health check and verify the scanner separately. The container drops privileges before serving requests. For a non-container deployment use `npm ci`, `npm run build` and `npm run start:host`, with `DATA_DIR` set to a persistent path outside the web root. Back up the database and stored files together.

## 11. Authentication and password recovery

Students and administrators use an email address and password. Registration does not verify inbox ownership. Administrative login has no second factor in this academic build. Use fictional records until a security and privacy review has been completed.

Use **Forgot password?** on the student login page and enter the account email. On a hosted site without a mail provider, the admin receives an in-app notification. The student sees a generic confirmation for a valid address.

1. Open **Admin → Users → Password reset requests** and choose **Review reset**. Requests stay open for 24 hours.
2. Verify the student’s identity independently. An email address alone does not prove account ownership. Dismiss requests that cannot be verified.
3. Choose **Create reset link**, then **Open email draft**. Send the draft yourself to the registered address, or use **Copy link** to paste it into the body of a private email to that same address. Creating a link does not send mail. Never forward a link to an alternative address supplied by the requester.

Each link lasts 15 minutes and works once. The database stores only a digest of the token, so a server restart keeps the link valid. Issuing another link, dismissing a request, suspending the account or changing the password invalidates it. Resetting the password signs out existing sessions. Changing it from Profile keeps the current device signed in.

Set `PUBLIC_APP_URL` to the trusted public HTTPS origin for hosted resets. A configured mail provider enables automatic email delivery. Admin accounts cannot use the student review queue. Admin email recovery requires a working sender and a real admin mailbox. Keep the administrator password in a password manager.

**Recovery without inbox access.** On your own device, open **Profile → Account settings → Recovery passkey**, confirm the current password and enroll your device. On the same website, choose **Forgot password? → Can’t access your email? → Use a recovery passkey**. Administrators can use **Other recovery options**. The device verifies the user. NoteNest does not see a PIN or biometric data. A passkey reset signs out all sessions and preserves the key. A password change in Profile, an email reset or account suspension invalidates the existing key. Enroll again to restore this option. If there is no saved passkey, use the email provider’s official recovery page to regain access to the registered address.

With the default private local configuration, the reset link appears in the terminal running NoteNest. Anyone with access to that terminal can reset accounts. Hosted mode disables terminal recovery. For email delivery, configure `PUBLIC_APP_URL` with the HTTPS website address and use a verified Brevo sender or authenticated SMTP. The optional local Gmail setup is `npm run setup:email`. Use a real, separate admin mailbox to receive email. On Netlify set `BREVO_API_KEY` and `BREVO_FROM` privately in production environment variables, using a sender address verified by Brevo, then redeploy. NoteNest only addresses email to the mailbox stored on the account. If the mail provider rejects a student reset, the request moves to the admin queue.

## 12. Security Considerations

- Passwords use Node’s scrypt function and a random salt. Changing a password signs out other devices. Resetting a password invalidates existing sessions.
- The server checks the session, role, resource ownership and purchase status. Hosted sessions use secure, HTTP-only, SameSite cookies and expire after eight hours.
- Reviewed ID files enter a deletion queue. Check the administrator dashboard for pending deletions. The registration number and decision history can remain after the uploaded file is removed.
- Seller sales views hide buyer names and account IDs. Request matches and review responses omit unnecessary personal identifiers. Avoid typing personal details into public requests or feedback.
- Local antivirus checks and hosted PDF reconstruction have different coverage. See [Hosting](#hosting). Duplicate detection cannot prove ownership.
- Email format checks do not verify access to the inbox. The administrator password has no mandatory second factor. A recovery passkey is a separate account recovery option.
- Keep `.env`, real registers, account data, private uploads, reset links, logs and backups out of Git. Rotate any exposed secrets, including those found in older revisions.

## 13. User Interface Design

NoteNest uses a calm and student-friendly visual design.

### Design Principles

- Simple navigation.
- Responsive layout.
- Consistent typography.
- Clear buttons and forms.
- Accessible resource searching.
- Minimal visual distractions.

### Colour Palette

- Terracotta
- Beige
- Cream
- Soft Sage Green
- Dark Brown

The design aims to provide a comfortable academic environment.

## 14. Comparison with Existing Platforms

[Studocu](https://help.studocu.com/hc/en-us/articles/360054732371-How-do-I-find-documents-on-Studocu) supports institution and course filters. [Course Hero](https://www.coursehero.com/) offers document search and expert help. [Stuvia](https://help.stuvia.com/en/) supports document sales. [Kuppi Hub](https://kuppihub.org/) also offers module search by code or name. NoteNest combines the Vavuniya module directory, seller approval and a request-to-upload workflow. The comparison describes each service’s focus without assuming other features are absent.

## 15. Copyright and Academic Integrity

Users must follow academic integrity and copyright regulations.

- Upload only materials that users are authorized to share.
- Do not distribute copyrighted books without permission.
- Do not upload confidential examination materials.
- Do not sell unauthorized lecturer-owned content.
- Respect intellectual property rights.
- Report inappropriate or unauthorized resources.

Administrators can review reported materials and take appropriate
action according to platform rules.

## 16. Payment System

NoteNest uses a simulated payment system for academic
demonstration purposes.

No real financial transactions are processed as part of the
demonstration.

A secure payment gateway may be integrated in the future.

## 17. Project Scope

The initial scope of NoteNest focuses on the University of
Vavuniya.

Student contributors must satisfy the platform's student
verification requirements.

The project primarily supports digital academic resources
rather than physical product delivery.

## 18. Future Enhancements

- Mandatory multi-factor authentication for administrators.
- Verified email ownership and optional email alerts for request matches.
- Payment gateway integration with independently verified transactions and refunds.
- Mobile application development.
- Advanced resource recommendations.
- Improved contributor analytics.
- Enhanced PDF malware scanning.
- Automated backup and restoration checks.
- Additional accessibility improvements.
- Expanded academic module support.

## 19. Verification and project status

The integration suite currently contains 15 tests. A simulated email delivery error is expected during the rejected-delivery test. Use the final pass and fail counts to interpret the result. Run both build commands in the table above when checking a release.

Run `npm test` to check permissions, session revocation, password reset, maintenance, curriculum data, seller review, duplicate detection and request matching. Tests use temporary storage, simulated mail delivery and controlled scanner responses. A real scanner can be checked independently using `npm run check:av`.

Duplicate checks compare the PDF page content and reject matching copies. They cannot establish copyright ownership or detect all modified copies. Paid PDF previews contain at most two pages and always omit some content. An upload scanner reduces risk but cannot guarantee that a document is safe. This project uses sample materials and simulated payments.


Status: Academic Project / Development

The application is intended for academic demonstration and
continued development.

Production deployment requires additional configuration,
security verification and end-to-end testing.

## 20. Developer Information

Name: R. Mary Rengel Sosai

Degree: Bachelor of Information and Communication Technology
(Hons)

Department: Department of ICT

Faculty: Faculty of Technological Studies

University: University of Vavuniya, Sri Lanka

## 21. Acknowledgements

Special thanks to the lecturers, academic staff and students
of the University of Vavuniya for their guidance, feedback
and support throughout the development of this project.

---

**NoteNest – Share Knowledge. Support Learning. Grow Together.**

Developed for academic purposes.
