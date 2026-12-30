-- NoteNest academic marketplace. Only the backend receives database credentials.
CREATE TABLE identityDeletions (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  fileKey VARCHAR(100) NOT NULL UNIQUE,attempts INT NOT NULL DEFAULT 0,retryAt BIGINT NOT NULL
);
CREATE TABLE activityLog (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  subjectId VARCHAR(36) NOT NULL,category VARCHAR(20) NOT NULL,summary TEXT NOT NULL
);
CREATE TABLE approvalLog (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  subjectId VARCHAR(36),sellerName VARCHAR(100),category VARCHAR(40),title VARCHAR(180),outcome VARCHAR(12),reason TEXT,submittedAt BIGINT,decidedAt BIGINT,reviewerId VARCHAR(36),reviewerName VARCHAR(100),reviewerEmail VARCHAR(190),legacy INT DEFAULT 0
);
CREATE TABLE paperSubmissions (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  seller VARCHAR(36)
);
CREATE TABLE siteFlags (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  enabled INT NOT NULL
);
CREATE TABLE pdfClaims (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  digest CHAR(64) NOT NULL UNIQUE
);
CREATE TABLE resourceReviews (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL,stars INT NOT NULL,feedback VARCHAR(500) NOT NULL, UNIQUE(listing,buyer)
);
CREATE TABLE resourceDownloads (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL, UNIQUE(listing,buyer)
);
CREATE TABLE declinedMatches (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  requestId VARCHAR(36) NOT NULL,listing VARCHAR(36) NOT NULL, UNIQUE(requestId,listing)
);
CREATE TABLE demoTransfers (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  buyer VARCHAR(36) NOT NULL,seller VARCHAR(36) NOT NULL,amount INT NOT NULL,buyerAfter BIGINT NOT NULL,sellerAfter BIGINT NOT NULL
);
CREATE TABLE demoTopups (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  buyer VARCHAR(36) NOT NULL,amount INT NOT NULL,buyerAfter BIGINT NOT NULL
);
CREATE TABLE memberAccess (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  accessMode VARCHAR(12) NOT NULL
);
CREATE TABLE identityClaims (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  regHash VARCHAR(64) UNIQUE,fileHash VARCHAR(64) UNIQUE
);
CREATE TABLE resaleDeclarations (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  seller VARCHAR(36),price INT
);
CREATE TABLE avatars (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  photo TEXT
);
CREATE TABLE profiles (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  fullName VARCHAR(100),phone VARCHAR(30),faculty VARCHAR(100),programme VARCHAR(150),academicYear INT,matchAlerts INT DEFAULT 1,saleAlerts INT DEFAULT 1
);
CREATE TABLE users (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  name VARCHAR(100),email VARCHAR(190) UNIQUE,password TEXT,role VARCHAR(12),verification VARCHAR(24),identityKey VARCHAR(80),registration VARCHAR(90),active INT DEFAULT 1,demoOpening INT NOT NULL DEFAULT 0,sessionVersion INT NOT NULL DEFAULT 0,emailVerifiedAt BIGINT
);
CREATE TABLE modules (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  code VARCHAR(32) UNIQUE,subject VARCHAR(120),faculty VARCHAR(100),year INT,semester INT
);
CREATE TABLE listings (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  owner VARCHAR(36),moduleId VARCHAR(36),title VARCHAR(180),kind VARCHAR(30),description TEXT,price INT,pickup VARCHAR(180),fileKey VARCHAR(80),proofKey VARCHAR(80),status VARCHAR(20),downloads INT DEFAULT 0,pageCount INT,requestId VARCHAR(36)
);
CREATE TABLE requests (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  buyer VARCHAR(36),moduleId VARCHAR(36),kind VARCHAR(30),title VARCHAR(180),status VARCHAR(20),matchId VARCHAR(36),requestedCode VARCHAR(32)
);
CREATE TABLE alerts (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  recipient VARCHAR(36),message TEXT,kind VARCHAR(32),readAt BIGINT,listingId VARCHAR(36)
);
CREATE TABLE purchases (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  buyer VARCHAR(36),seller VARCHAR(36),listing VARCHAR(36),title VARCHAR(180),amount INT, paymentMethod VARCHAR(12),moduleCode VARCHAR(32),buyerName VARCHAR(100),sellerName VARCHAR(100),resourceKind VARCHAR(30), UNIQUE(buyer,listing)
);
CREATE TABLE bookmarks (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  buyer VARCHAR(36),listing VARCHAR(36), UNIQUE(buyer,listing)
);
CREATE TABLE reports (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT,
  author VARCHAR(36),target VARCHAR(36),category VARCHAR(20),reason TEXT,status VARCHAR(20)
);
CREATE INDEX userAlerts ON alerts(recipient,createdAt);
CREATE INDEX moduleRequests ON requests(moduleId,status);
CREATE INDEX ownerListings ON listings(owner,status);
CREATE TABLE privateFiles (fileKey VARCHAR(100) PRIMARY KEY, content BYTEA NOT NULL);
CREATE TABLE webSessions (digest CHAR(64) PRIMARY KEY, uid VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, mode VARCHAR(12) NOT NULL, version INT NOT NULL, expires BIGINT NOT NULL);
CREATE INDEX sessionOwner ON webSessions(uid);
