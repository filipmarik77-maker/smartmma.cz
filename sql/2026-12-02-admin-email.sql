-- Admin je jen smartmma.cz@gmail.com
delete from public.app_admins where email <> 'smartmma.cz@gmail.com';
insert into public.app_admins(email) values ('smartmma.cz@gmail.com') on conflict do nothing;
select * from public.app_admins;
