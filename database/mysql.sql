-- Select an empty NoteNest database before running. The app also creates these tables on startup.
CREATE TABLE IF NOT EXISTS recoveryKeys (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT NOT NULL,
  sessionVersion INT NOT NULL,keyDigest CHAR(64) NOT NULL UNIQUE,publicKey TEXT NOT NULL,counter BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS passwordResets (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT NOT NULL,
  sessionVersion INT NOT NULL,requestId VARCHAR(36) UNIQUE,digest CHAR(64) UNIQUE,expires BIGINT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pdfClaims (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, digest CHAR(64) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS memberAccess (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, accessMode VARCHAR(12) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS identityClaims (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, regHash VARCHAR(64) UNIQUE, fileHash VARCHAR(64) UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS resaleDeclarations (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  seller VARCHAR(36),
  price INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS avatars (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  photo TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS profiles (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  fullName VARCHAR(100),
  phone VARCHAR(30),
  faculty VARCHAR(100),
  programme VARCHAR(150),
  academicYear INT,
  matchAlerts INT DEFAULT 1,
  saleAlerts INT DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  name VARCHAR(100),
  email VARCHAR(190) UNIQUE,
  password TEXT,
  role VARCHAR(12),
  verification VARCHAR(24),
  identityKey VARCHAR(80),
  registration VARCHAR(90),
  active INT DEFAULT 1,
  demoOpening INT NOT NULL DEFAULT 0,
  sessionVersion INT NOT NULL DEFAULT 0,
  emailVerifiedAt BIGINT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS modules (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  code VARCHAR(32) UNIQUE,
  subject VARCHAR(120),
  faculty VARCHAR(100),
  year INT,
  semester INT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS listings (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  owner VARCHAR(36),
  moduleId VARCHAR(36),
  title VARCHAR(180),
  kind VARCHAR(30),
  description TEXT,
  price INT,
  pickup VARCHAR(180),
  fileKey VARCHAR(80),
  proofKey VARCHAR(80),
  status VARCHAR(20),
  downloads INT DEFAULT 0,
  pageCount INT,
  requestId VARCHAR(36)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS requests (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  buyer VARCHAR(36),
  moduleId VARCHAR(36),
  kind VARCHAR(30),
  title VARCHAR(180),
  status VARCHAR(20),
  matchId VARCHAR(36),
  requestedCode VARCHAR(32)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS alerts (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  recipient VARCHAR(36),
  message TEXT,
  kind VARCHAR(32),
  readAt BIGINT,
  listingId VARCHAR(36)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS demoTransfers (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  buyer VARCHAR(36) NOT NULL,
  seller VARCHAR(36) NOT NULL,
  amount INT NOT NULL,
  buyerAfter BIGINT NOT NULL,
  sellerAfter BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS demoTopups (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  buyer VARCHAR(36) NOT NULL,
  amount INT NOT NULL,
  buyerAfter BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS purchases (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  buyer VARCHAR(36),
  seller VARCHAR(36),
  listing VARCHAR(36),
  title VARCHAR(180),
  amount INT,
  paymentMethod VARCHAR(12),
  moduleCode VARCHAR(32),
  buyerName VARCHAR(100),
  sellerName VARCHAR(100),
  resourceKind VARCHAR(30),
   UNIQUE(buyer,listing)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS bookmarks (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  buyer VARCHAR(36),
  listing VARCHAR(36),
   UNIQUE(buyer,listing)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reports (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  author VARCHAR(36),
  target VARCHAR(36),
  category VARCHAR(20),
  reason TEXT,
  status VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS resourceReviews (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL,stars INT NOT NULL,feedback VARCHAR(500) NOT NULL, UNIQUE(listing,buyer)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS resourceDownloads (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL, UNIQUE(listing,buyer)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS declinedMatches (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, requestId VARCHAR(36) NOT NULL,listing VARCHAR(36) NOT NULL, UNIQUE(requestId,listing)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS siteFlags (
 id VARCHAR(36) PRIMARY KEY, createdAt BIGINT, enabled INT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS approvalLog (id VARCHAR(36) PRIMARY KEY,createdAt BIGINT,subjectId VARCHAR(36),sellerName VARCHAR(100),category VARCHAR(40),title VARCHAR(180),outcome VARCHAR(12),reason TEXT,submittedAt BIGINT,decidedAt BIGINT,reviewerId VARCHAR(36),reviewerName VARCHAR(100),reviewerEmail VARCHAR(190),legacy INT DEFAULT 0) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS paperSubmissions (id VARCHAR(36) PRIMARY KEY,createdAt BIGINT,seller VARCHAR(36)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activityLog (
  id VARCHAR(36) PRIMARY KEY,
  createdAt BIGINT,
  subjectId VARCHAR(36) NOT NULL,
  category VARCHAR(20) NOT NULL,
  summary TEXT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS identityDeletions (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  fileKey VARCHAR(100) NOT NULL UNIQUE,
  attempts INT NOT NULL DEFAULT 0,
  retryAt BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
