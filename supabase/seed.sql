-- Test data. PINs here are for testing only: change them before sharing the site,
-- with  select set_pin('Rania', 'xxxx');  in the SQL Editor.

insert into participants (name, pin_hash) values
  ('Rania',  extensions.crypt('1111', extensions.gen_salt('bf'))),
  ('Victor', extensions.crypt('2222', extensions.gen_salt('bf'))),
  ('Homero', extensions.crypt('3333', extensions.gen_salt('bf')))
on conflict (name) do nothing;

insert into awards (title, description, position) values
  ('Le plus gros alcoolo', 'Celui ou celle qui ne refuse jamais un dernier verre.', 1),
  ('Le plus gros baiseur', 'Pas besoin d''explications.', 2);

insert into settings (key, value) values
  ('voting_open', 'true'),
  ('allow_self_vote', 'false')
on conflict (key) do nothing;
