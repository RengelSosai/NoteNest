# NoteNest – Academic Resource Sharing Platform

NoteNest is a web-based academic resource sharing and marketplace
platform designed for undergraduate students at the University of
Vavuniya, Sri Lanka.

The platform allows students to share, discover, purchase and request
academic resources through a centralized and user-friendly system.

## Quick start

Use Node.js 24 LTS and run these commands from the folder containing `package.json`.

```sh
npm ci
npm test
npm start
```

Open <http://127.0.0.1:3000>. The first start creates a private `.env` containing the initial admin login, and a new `data/` directory. Use the Admin login link on the student login page. Change the admin password in Profile and store it privately. The database stores the current password hash. Editing the initial password later does not reset it.

The full application runs on Node.js. The hosted deployment runs the same frontend and Express API using Netlify Server and PostgreSQL. Payments are simulated. Use fictional identities for the demonstration.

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

| Component | Technology |
|-----------|------------|
| Frontend | React.js |
| Build Tool | esbuild |
| Backend | Node.js |
| API Framework | Express.js |
| Database | SQLite locally, PostgreSQL on Netlify, optional MySQL |
| Programming Language | JavaScript |
| Styling | CSS |
| Configuration | Environment Variables |
| Version Control | Git and GitHub |
| Payment System | Simulated Payments |

## 8. System Architecture

```text
                Users
                  |
                  v
          React Frontend
                  |
                  v
           REST API Layer
                  |
                  v
        Node.js / Express Backend
                  |
         +--------+--------+
         |                 |
         v                 v
      Database         PDF Storage
```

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

On a new deployment set a unique `ADMIN_PASSWORD` of at least 16 characters via the hosting provider or set `NOTENEST_ADMIN_HASH` to an existing NoteNest-format scrypt hash. Keep both out of Git. The default administrator email is `admin@notenest.test`. Initial configuration is only used when creating the first admin. Once logged in change the password through Profile. For self-service email recovery see section 11.

The hosted database contains the accounts, requests, session records, transactions and private file bytes. It starts with a single import of 54 study resources generated from the project source. It never imports the local database or local uploads. Review receipts and download tickets are short-lived and may require reopening a document after the server restarts.

**Hosted upload handling.** The Netlify deployment screens PDF structures for active content and rebuilds pages using rendered images. The downloadable copy loses text selection, links and interactive features. PNGs and JPEGs are decoded and re-encoded. Complex files may exceed server time or memory limits. This document processing does not provide signature-based antivirus. Configure `CLAMD_HOST` and `CLAMD_PORT` on a trusted private route to add ClamAV checks. The Windows and standalone Node configurations still require Defender or ClamAV.

**Full application.** Deploy the Dockerfile as one long-running instance behind a trusted HTTPS reverse proxy. Attach persistent storage at `/data`, provide a separate `ADMIN_EMAIL` and a new random `ADMIN_PASSWORD` of at least 16 characters as server secrets, and configure a private ClamAV daemon. Use `/healthz` as the health check and verify the scanner separately. The container drops privileges before serving requests. For a non-container deployment use `npm ci`, `npm run build` and `npm run start:host`, with `DATA_DIR` set to a persistent path outside the web root. Back up the database and stored files together.

## 11. Authentication and password recovery

Students and administrators use an email address and password. Registration does not verify inbox ownership. Administrative login has no second factor in this academic build. Use fictional records until a security and privacy review has been completed.

Use **Forgot password?** on the student login page and enter the account email. On a hosted site without a mail provider, the admin receives an in-app notification. The student sees the same confirmation whether or not the email is registered.

1. Open **Admin → Users → Password reset requests** and choose **Review reset**. Requests stay open for 24 hours.
2. Verify the student’s identity independently. An email address alone does not prove account ownership. Dismiss requests that cannot be verified.
3. Choose **Create reset link**, then **Open email draft**. Send the draft yourself to the registered address, or use **Copy link** to deliver it privately. Creating a link does not send mail. Never forward a link to an alternative address supplied by the requester.

Each link lasts 15 minutes and works once. The database stores only a digest of the token, so a server restart keeps the link valid. Issuing another link, dismissing a request, suspending the account or changing the password invalidates it. Resetting the password signs out existing sessions. Changing it from Profile keeps the current device signed in.

Set `PUBLIC_APP_URL` to the trusted public HTTPS origin for hosted resets. A configured mail provider enables automatic email delivery. Admin accounts cannot use the student review queue. Admin email recovery requires a working sender and a real admin mailbox. Keep the administrator password in a password manager.

**Recovery without inbox access.** On your own device, open **Profile → Account settings → Recovery passkey**, confirm the current password and enroll your device. On the same website, choose **Forgot password? → Can’t access your email? → Use a recovery passkey**. Administrators can use **Other recovery options**. The device verifies the user. NoteNest does not see a PIN or biometric data. A passkey reset signs out all sessions and preserves the key. A password change in Profile, an email reset or account suspension invalidates the existing key. Enroll again to restore this option. If there is no saved passkey, use the email provider’s official recovery page to regain access to the registered address.

For a private local demonstration, the reset link appears in the terminal running NoteNest. Anyone with access to that terminal can reset accounts. Hosted mode disables terminal recovery. For email delivery, configure `PUBLIC_APP_URL` with the HTTPS website address and use a verified Brevo sender or authenticated SMTP. The optional local Gmail setup is `npm run setup:email`. Use a real, separate admin mailbox to receive email. On Netlify set `BREVO_API_KEY` and `BREVO_FROM` privately in production environment variables, using a sender address verified by Brevo, then redeploy. NoteNest only addresses email to the mailbox stored on the account. If the mail provider rejects a student reset, the request moves to the admin queue.

## 12. Security Considerations

The project includes the following security measures.

- Password hashing.
- Authentication and authorization.
- Role-based access control.
- Session management.
- Input validation.
- Student identity verification.
- PDF file validation.
- Secure file access.
- Copyright reporting.
- Protection of sensitive user information.
- Environment variable protection.
- Password recovery credential expiration.
- Single-use recovery credentials.
- Protection against unauthorized administrator access.

Security controls should be tested before public deployment.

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

| Feature | NoteNest | Studocu | Course Hero | Stuvia |
|---------|----------|---------|-------------|--------|
| University-specific focus | Yes | Broad | Broad | Broad |
| Academic resource sharing | Yes | Yes | Yes | Yes |
| Resource marketplace | Yes | Varies | Varies | Yes |
| Local module catalogue | Yes | Varies | Varies | Varies |
| Missing resource requests | Core feature | Varies | Varies | Varies |

NoteNest focuses specifically on the academic requirements of
University of Vavuniya students.

Its main distinguishing features are the local academic module
catalogue, student contributor verification and missing-resource
request workflow.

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

- Optional multi-factor authentication.
- Real email notification integration.
- Secure payment gateway integration.
- Mobile application development.
- Advanced resource recommendations.
- Improved contributor analytics.
- Enhanced PDF malware scanning.
- Automated backup and restoration checks.
- Additional accessibility improvements.
- Expanded academic module support.

## 19. Verification and project status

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
