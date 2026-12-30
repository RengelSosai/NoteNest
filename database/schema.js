const columns = {
  recoveryKeys: "sessionVersion INT NOT NULL,keyDigest CHAR(64) NOT NULL UNIQUE,publicKey TEXT NOT NULL,counter BIGINT NOT NULL",
  passwordResets: "sessionVersion INT NOT NULL,requestId VARCHAR(36) UNIQUE,digest CHAR(64) UNIQUE,expires BIGINT",
  identityDeletions: "fileKey VARCHAR(100) NOT NULL UNIQUE,attempts INT NOT NULL DEFAULT 0,retryAt BIGINT NOT NULL",
  activityLog: "subjectId VARCHAR(36) NOT NULL,category VARCHAR(20) NOT NULL,summary TEXT NOT NULL",
  approvalLog: "subjectId VARCHAR(36),sellerName VARCHAR(100),category VARCHAR(40),title VARCHAR(180),outcome VARCHAR(12),reason TEXT,submittedAt BIGINT,decidedAt BIGINT,reviewerId VARCHAR(36),reviewerName VARCHAR(100),reviewerEmail VARCHAR(190),legacy INT DEFAULT 0",
  paperSubmissions: "seller VARCHAR(36)",
  siteFlags: "enabled INT NOT NULL",
  pdfClaims: "digest CHAR(64) NOT NULL UNIQUE",
  resourceReviews:
    "listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL,stars INT NOT NULL,feedback VARCHAR(500) NOT NULL, UNIQUE(listing,buyer)",
  resourceDownloads:
    "listing VARCHAR(36) NOT NULL,buyer VARCHAR(36) NOT NULL, UNIQUE(listing,buyer)",
  declinedMatches:
    "requestId VARCHAR(36) NOT NULL,listing VARCHAR(36) NOT NULL, UNIQUE(requestId,listing)",
  demoTransfers:
    "buyer VARCHAR(36) NOT NULL,seller VARCHAR(36) NOT NULL,amount INT NOT NULL,buyerAfter BIGINT NOT NULL,sellerAfter BIGINT NOT NULL",
  demoTopups:
    "buyer VARCHAR(36) NOT NULL,amount INT NOT NULL,buyerAfter BIGINT NOT NULL",
  memberAccess: "accessMode VARCHAR(12) NOT NULL",
  identityClaims: "regHash VARCHAR(64) UNIQUE,fileHash VARCHAR(64) UNIQUE",
  // The unique proof file ID binds the declaration to one version of a paper.
  resaleDeclarations: "seller VARCHAR(36),price INT",
  avatars: "photo TEXT",
  profiles:
    "fullName VARCHAR(100),phone VARCHAR(30),faculty VARCHAR(100),programme VARCHAR(150),academicYear INT,matchAlerts INT DEFAULT 1,saleAlerts INT DEFAULT 1",
  users:
    "name VARCHAR(100),email VARCHAR(190) UNIQUE,password TEXT,role VARCHAR(12),verification VARCHAR(24),identityKey VARCHAR(80),registration VARCHAR(90),active INT DEFAULT 1,demoOpening INT NOT NULL DEFAULT 0,sessionVersion INT NOT NULL DEFAULT 0,emailVerifiedAt BIGINT",
  modules:
    "code VARCHAR(32) UNIQUE,subject VARCHAR(120),faculty VARCHAR(100),year INT,semester INT",
  listings:
    "owner VARCHAR(36),moduleId VARCHAR(36),title VARCHAR(180),kind VARCHAR(30),description TEXT,price INT,pickup VARCHAR(180),fileKey VARCHAR(80),proofKey VARCHAR(80),status VARCHAR(20),downloads INT DEFAULT 0,pageCount INT,requestId VARCHAR(36)",
  requests:
    "buyer VARCHAR(36),moduleId VARCHAR(36),kind VARCHAR(30),title VARCHAR(180),status VARCHAR(20),matchId VARCHAR(36),requestedCode VARCHAR(32)",
  alerts: "recipient VARCHAR(36),message TEXT,kind VARCHAR(32),readAt BIGINT,listingId VARCHAR(36)",
  purchases:
    "buyer VARCHAR(36),seller VARCHAR(36),listing VARCHAR(36),title VARCHAR(180),amount INT, paymentMethod VARCHAR(12),moduleCode VARCHAR(32),buyerName VARCHAR(100),sellerName VARCHAR(100),resourceKind VARCHAR(30), UNIQUE(buyer,listing)",
  bookmarks: "buyer VARCHAR(36),listing VARCHAR(36), UNIQUE(buyer,listing)",
  reports:
    "author VARCHAR(36),target VARCHAR(36),category VARCHAR(20),reason TEXT,status VARCHAR(20)",
};
module.exports = columns;
