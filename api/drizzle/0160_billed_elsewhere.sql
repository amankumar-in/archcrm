-- Someone closing a job said that what is not billed here is billed outside ArchCRM, so it is not asked about again.
alter table project add column if not exists billed_elsewhere boolean not null default false;
