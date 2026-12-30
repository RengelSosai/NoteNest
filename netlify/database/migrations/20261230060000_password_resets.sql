CREATE TABLE passwordResets (
  id VARCHAR(36) PRIMARY KEY, createdAt BIGINT NOT NULL,
  sessionVersion INT NOT NULL,requestId VARCHAR(36) UNIQUE,digest CHAR(64) UNIQUE,expires BIGINT
);
