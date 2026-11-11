USE trustfind;

INSERT INTO organizations (public_id, name, slug, org_type, description, city)
VALUES
  (UUID(), 'TrustFind Campus Hub', 'campus-hub', 'college', 'Default college workspace for local development.', 'Indore'),
  (UUID(), 'Central Library', 'central-library', 'library', 'Library lost-and-found desk.', 'Indore'),
  (UUID(), 'Tech Office Park', 'tech-office', 'office', 'Office building lost-and-found.', 'Indore');
