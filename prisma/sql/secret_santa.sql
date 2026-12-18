CREATE TABLE IF NOT EXISTS secret_santa_events (
  id INT NOT NULL AUTO_INCREMENT,
  bookingId INT NOT NULL,
  title VARCHAR(255) NOT NULL DEFAULT 'Secret Santa',
  editToken VARCHAR(48) NOT NULL,
  slideToken VARCHAR(48) NOT NULL,
  currentIndex INT NOT NULL DEFAULT 0,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE INDEX secret_santa_events_bookingId_key (bookingId),
  UNIQUE INDEX secret_santa_events_editToken_key (editToken),
  UNIQUE INDEX secret_santa_events_slideToken_key (slideToken),
  CONSTRAINT secret_santa_events_bookingId_fkey
    FOREIGN KEY (bookingId) REFERENCES package_bookings(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS secret_santa_pairs (
  id INT NOT NULL AUTO_INCREMENT,
  eventId INT NOT NULL,
  giverName VARCHAR(120) NOT NULL,
  receiverName VARCHAR(120) NOT NULL,
  sortOrder INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  INDEX secret_santa_pairs_eventId_sortOrder_idx (eventId, sortOrder),
  CONSTRAINT secret_santa_pairs_eventId_fkey
    FOREIGN KEY (eventId) REFERENCES secret_santa_events(id)
    ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
