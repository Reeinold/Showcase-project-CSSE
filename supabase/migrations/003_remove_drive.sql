-- Hapus dukungan tautan Google Drive: media hanya upload Supabase Storage
-- (thumbnail/screenshot/video) atau tautan YouTube untuk video.
alter table public.projects drop column if exists drive_video_url;
