-- DADOS DE DEMONSTRAÇÃO — só para o banco local (aplicado por `supabase db reset`).
-- Nomes e posições são fictícios; nunca enviar para produção.

insert into public.accommodations (slug, name, type_id, city, state, location, verification_status, confidence) values
  ('demo-pousada-centro', '[Demonstração] Pousada Centro', 'pousada', 'São Paulo', 'SP', extensions.st_point(-46.6380, -23.5480, 4326)::extensions.geography, 'nao_verificado', 0.1),
  ('demo-hotel-paulista', '[Demonstração] Hotel Paulista', 'hotel', 'São Paulo', 'SP', extensions.st_point(-46.6560, -23.5630, 4326)::extensions.geography, 'nao_verificado', 0.1),
  ('demo-camping-serra', '[Demonstração] Camping da Serra', 'camping', 'Mairiporã', 'SP', extensions.st_point(-46.5870, -23.3180, 4326)::extensions.geography, 'nao_verificado', 0.1),
  ('demo-chale-montanha', '[Demonstração] Chalé da Montanha', 'chale', 'Campos do Jordão', 'SP', extensions.st_point(-45.5900, -22.7400, 4326)::extensions.geography, 'nao_verificado', 0.1);

insert into public.attractions (slug, name, category_id, city, state, location, verification_status, confidence) values
  ('demo-museu', '[Demonstração] Museu do Centro', 'museu', 'São Paulo', 'SP', extensions.st_point(-46.6340, -23.5510, 4326)::extensions.geography, 'nao_verificado', 0.1),
  ('demo-cachoeira', '[Demonstração] Cachoeira da Serra', 'cachoeira', 'Mairiporã', 'SP', extensions.st_point(-46.5700, -23.3000, 4326)::extensions.geography, 'nao_verificado', 0.1),
  ('demo-mirante', '[Demonstração] Mirante do Pico', 'mirante', 'Campos do Jordão', 'SP', extensions.st_point(-45.6100, -22.7200, 4326)::extensions.geography, 'nao_verificado', 0.1);
