-- Animales de EJEMPLO para la demo (nombres y descripciones inventados).
INSERT INTO animals (name, species, sex, size, age_group, age_text, description, good_with_dogs, good_with_cats, good_with_kids, status, urgent, arrived_at) VALUES
('Luna',   'dog', 'female', 'medium', 'adult',  '3 años',   'Cariñosa y tranquila. Le encanta pasear por el monte los domingos con los voluntarios y se lleva bien con otros perros.', 1, NULL, 1, 'available', 0, '2025-04-12'),
('Toby',   'dog', 'male',   'large',  'senior', '9 años',   'Un abuelo noble que solo pide una manta y un sofá. Lleva mucho tiempo en el refugio y busca un hogar tranquilo para sus últimos años.', 1, 0, 1, 'available', 1, '2022-11-03'),
('Kira',   'dog', 'female', 'small',  'puppy',  '6 meses',  'Pura energía. Aprende rápido y necesita una familia con tiempo para educarla y jugar con ella.', 1, 1, 1, 'available', 0, '2026-09-20'),
('Rocco',  'dog', 'male',   'large',  'adult',  '5 años',   'Grande y bonachón. Al principio es tímido con la gente nueva, pero en cuanto te conoce no se separa de ti.', 0, NULL, NULL, 'available', 0, '2024-06-01'),
('Nala',   'cat', 'female', 'small',  'adult',  '2 años',   'Gata independiente y dormilona. Perfecta para un piso tranquilo.', NULL, 1, 1, 'available', 0, '2025-12-15'),
('Simba',  'cat', 'male',   'medium', 'puppy',  '4 meses',  'Gatito juguetón que ronronea en cuanto lo coges en brazos.', NULL, 1, 1, 'reserved', 0, '2026-10-02'),
('Canela', 'dog', 'female', 'medium', 'adult',  '4 años',   'Mezcla de podenco, muy dulce. Le gusta correr y después dormir a tu lado.', 1, 0, 1, 'available', 0, '2025-02-28'),
('Bigotes','cat', 'male',   'medium', 'senior', '11 años',  'Gato veterano y muy tranquilo. Necesita un hogar sin prisas y mucho cariño.', NULL, 1, NULL, 'available', 1, '2023-08-19');
