-- A workout can be done on another day than the one it's planned for ("Do it today").
-- null = done on its planned `date`. The calendar slot (and the unique key) stays `date`;
-- its set logs copy `performed_on` so history and progress show the real day.
alter table public.sessions add column performed_on date;
