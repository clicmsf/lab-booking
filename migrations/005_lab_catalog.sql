UPDATE clubs SET name = 'Campus Labs' WHERE id = 1 AND name = 'Informatics Club';
UPDATE events SET title = 'Programming Lab · Open Practice', location = 'TU Sofia, Building 1' WHERE id = 1 AND title = 'Web Development Workshop' AND organizer_id IS NULL;
UPDATE events SET title = 'Networking Lab · Practical Session', location = 'TU Sofia, Building 1' WHERE id = 2 AND title = 'Student Club Meetup' AND organizer_id IS NULL;
UPDATE events SET title = 'Electronics Lab · Project Time', location = 'TU Sofia, Library' WHERE id = 3 AND title = 'Project Showcase' AND organizer_id IS NULL;
