-- Բաց սպասարկման սեսիաներ (մուտք / դրամարկղ)
CREATE TABLE IF NOT EXISTS scanner_sessions (
  id INT NOT NULL AUTO_INCREMENT,
  status VARCHAR(20) NOT NULL DEFAULT 'open',
  qrCode VARCHAR(64) NOT NULL,
  refType VARCHAR(20) NOT NULL,
  orderId INT NULL,
  ticketId INT NULL,
  customerName VARCHAR(255) NULL,
  customerPhone VARCHAR(50) NULL,
  movieTitle VARCHAR(255) NULL,
  seatSummary VARCHAR(255) NULL,
  openedById INT NULL,
  openedByName VARCHAR(255) NULL,
  closedAt DATETIME(3) NULL,
  lastSeenAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  INDEX scanner_sessions_status_lastSeenAt_idx (status, lastSeenAt),
  INDEX scanner_sessions_qrCode_status_idx (qrCode, status),
  INDEX scanner_sessions_orderId_status_idx (orderId, status),
  INDEX scanner_sessions_openedById_idx (openedById)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
