-- Rebrand the persisted site content from KijijiMall to PataKaribu.
-- Code defaults are already updated; this keeps existing DB overrides in sync.

begin;

update settings
set value = 'PataKaribu'
where key = 'site_name';

update settings
set value = 'Get almost everything, near you.'
where key = 'tagline';

update settings
set value = 'PataKaribu is not a party to marketplace transactions. Always meet in a public place and inspect before you pay.'
where key = 'footer_note';

update agreement_versions
set title = replace(title, 'KijijiMall', 'PataKaribu'),
    body  = replace(body,  'KijijiMall', 'PataKaribu')
where title like '%KijijiMall%' or body like '%KijijiMall%';

commit;
