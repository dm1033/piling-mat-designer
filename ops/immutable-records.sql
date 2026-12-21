-- Defence in depth. Requires a privileged migrator on some MySQL hosts.
CREATE TRIGGER issued_documents_no_update BEFORE UPDATE ON issued_documents
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Issued documents are immutable';
CREATE TRIGGER issued_documents_no_delete BEFORE DELETE ON issued_documents
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Issued documents are immutable';
CREATE TRIGGER review_events_no_update BEFORE UPDATE ON review_events
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Review events are immutable';
CREATE TRIGGER review_events_no_delete BEFORE DELETE ON review_events
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Review events are immutable';
