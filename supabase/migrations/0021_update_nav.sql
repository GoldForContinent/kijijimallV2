-- Point the primary navigation at dedicated discovery pages instead of
-- homepage anchors. Home remains the full overview.
update public.settings
   set value = '[{"label":"Home","href":"/"},{"label":"Stores","href":"/stores"},{"label":"Services","href":"/services"},{"label":"Deals","href":"/deals"},{"label":"Marketplace","href":"/marketplace"},{"label":"Houses","href":"/housing"},{"label":"Orders","href":"/orders"}]'
 where key = 'nav';
