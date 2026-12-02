-- Breaks in a program ("Resume from week N on …"): a JSON array of
-- { "week": n, "date": "yyyy-MM-dd" }, each moving that week and the rest of the
-- program to a later Monday. null (older rows) = no breaks. The calendar is
-- still computed on the device by generateSchedule.
alter table public.enrollments add column resumes jsonb
  check (resumes is null or jsonb_typeof(resumes) = 'array');
