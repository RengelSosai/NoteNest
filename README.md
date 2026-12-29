# NoteNest – Academic Resource Sharing Platform

NoteNest is a web-based academic resource sharing and marketplace
platform designed for undergraduate students at the University of
Vavuniya, Sri Lanka.

The platform allows students to share, discover, purchase and request
academic resources through a centralized and user-friendly system.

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
- Communicate with sellers.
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
- Administrator password recovery through server CMD.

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
- Articles
- Study Materials

## 6. Missing Resource Request System

The request system allows buyers to request academic resources
that are currently unavailable on the platform.

### Workflow

1. Buyer creates a resource request.
2. Buyer selects the relevant academic module.
3. Buyer enters the resource name and description.
4. Sellers receive or view the request.
5. A verified seller selects the request.
6. The upload form automatically fills relevant request details.
7. The seller uploads the requested PDF.
8. The resource becomes available according to platform rules.

## 7. Technology Stack

| Component | Technology |
|-----------|------------|
| Frontend | React.js |
| Build Tool | Vite |
| Backend | Node.js |
| API Framework | Express.js |
| Database | SQL-based database |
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
|-- data/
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
| data | Local application data |
| scripts | Setup, build and maintenance scripts |
| shared | Shared application resources |

## 10. Installation Guide

### Prerequisites

Install the following software:

- Node.js
- npm
- Git (optional)
- A compatible web browser

### Step 1: Download the Project

Download the project ZIP file or clone the GitHub repository.

Extract the project and open CMD inside the project folder.

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Environment Configuration

Create a `.env` file using `.env.example` as a reference.

For Windows CMD:

```cmd
copy .env.example .env
notepad .env
```

Configure the required environment variables according to
the application settings.

Never publish real passwords or API keys.

### Step 4: Start the Application

```bash
npm start
```

### Step 5: Access the Website

Open the following URL in a web browser:

```text
http://localhost:3000
```

## 11. Authentication and Password Recovery

### Normal Authentication

Users can register and log in using their email address
and password.

OTP verification is not required during normal login.

### User Password Recovery

The email recovery interface supports:

- Email verification code (OTP).
- Email password recovery link.

Real email delivery requires a configured email service.

Local demonstration recovery is intended to display recovery
credentials in the server terminal when correctly configured.

### Administrator Password Recovery

The administrator can initiate password recovery using:

```bash
npm run admin:recovery
```

The administrator must have authorized access to the server.

### Planned Improvement

A personal backup recovery code system is proposed as an
alternative to external email-based password recovery.

## 12. Security Considerations

NoteNest is designed to address the following security areas:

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

- Backup password recovery codes.
- Real email notification integration.
- Secure payment gateway integration.
- Mobile application development.
- Advanced resource recommendations.
- Improved contributor analytics.
- Enhanced PDF malware scanning.
- Cloud-based file storage.
- Additional accessibility improvements.
- Expanded academic module support.

## 19. Project Status

Status: Academic Project / Development

The application is intended for academic demonstration and
continued development.

Production deployment requires additional configuration,
security verification and end-to-end testing.

## 20. Developer Information

Name: R. Mary Rengel Sosai

Registration Number: 2022/ICTS/134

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
