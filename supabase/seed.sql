-- =====================================================================
-- Asamblea en vivo · Datos de ejemplo (TODOS FICTICIOS)
--
-- Cómo aplicarlo: después del esquema, en Supabase > SQL Editor, pega
-- este archivo y pulsa Run. Se puede repetir: borra y vuelve a crear
-- la asociación de ejemplo.
--
-- Los correos usan el dominio example.com, reservado para ejemplos:
-- nunca llegan a nadie.
-- =====================================================================

-- Empezar de cero con la asociación de ejemplo (borra en cascada sus datos).
delete from public.asociaciones where id = '00000000-0000-4000-8000-000000000001';

insert into public.asociaciones (id, nombre, cif)
values ('00000000-0000-4000-8000-000000000001', 'Asociación Vecinal El Olivar (ficticia)', 'G00000000');

-- 20 socios inventados. Los tres últimos no tienen derecho a voto
-- (por ejemplo, socios juveniles), para probar que no cuentan para el quórum.
insert into public.socios (asociacion_id, numero_socio, nombre, apellidos, email, derecho_voto) values
  ('00000000-0000-4000-8000-000000000001', '001', 'Ana',      'Robles Prieto',     'ana.robles@example.com',      true),
  ('00000000-0000-4000-8000-000000000001', '002', 'Bruno',    'Castaño Vidal',     'bruno.castano@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '003', 'Carmen',   'Ibarra Soler',      'carmen.ibarra@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '004', 'David',    'Montero Llorente',  'david.montero@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '005', 'Elena',    'Quintana Ruiz',     'elena.quintana@example.com',  true),
  ('00000000-0000-4000-8000-000000000001', '006', 'Fermín',   'Ochoa Benítez',     'fermin.ochoa@example.com',    true),
  ('00000000-0000-4000-8000-000000000001', '007', 'Gloria',   'Navas Cifuentes',   'gloria.navas@example.com',    true),
  ('00000000-0000-4000-8000-000000000001', '008', 'Héctor',   'Lozano Arrieta',    'hector.lozano@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '009', 'Irene',    'Valverde Gómez',    'irene.valverde@example.com',  true),
  ('00000000-0000-4000-8000-000000000001', '010', 'Javier',   'Peralta Moya',      'javier.peralta@example.com',  true),
  ('00000000-0000-4000-8000-000000000001', '011', 'Lucas',    'Esteve Marín',      'lucas.esteve@example.com',    true),
  ('00000000-0000-4000-8000-000000000001', '012', 'Marta',    'Salcedo Bravo',     'marta.salcedo@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '013', 'Nuria',    'Toledo Ferrer',     'nuria.toledo@example.com',    true),
  ('00000000-0000-4000-8000-000000000001', '014', 'Óscar',    'Rivas Calderón',    'oscar.rivas@example.com',     true),
  ('00000000-0000-4000-8000-000000000001', '015', 'Paula',    'Mendoza Aguirre',   'paula.mendoza@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '016', 'Ramón',    'Gallardo Pastor',   'ramon.gallardo@example.com',  true),
  ('00000000-0000-4000-8000-000000000001', '017', 'Sofía',    'Herrero Campos',    'sofia.herrero@example.com',   true),
  ('00000000-0000-4000-8000-000000000001', '018', 'Tomás',    'Del Pino Rojas',    null,                          false),
  ('00000000-0000-4000-8000-000000000001', '019', 'Úrsula',   'Benavente Cano',    null,                          false),
  ('00000000-0000-4000-8000-000000000001', '020', 'Víctor',   'Escudero Nieto',    null,                          false);

-- Una asamblea de ejemplo en borrador, con su orden del día.
insert into public.asambleas (id, asociacion_id, titulo, tipo, lugar, fecha, hora_primera, hora_segunda, presidente, secretario)
values (
  '00000000-0000-4000-8000-000000000101',
  '00000000-0000-4000-8000-000000000001',
  'Asamblea General Ordinaria 2027',
  'ordinaria',
  'Local social, calle del Olivo 1 (ficticio)',
  '2027-02-20', '18:00', '18:30',
  'Ana Robles Prieto',
  'Carmen Ibarra Soler'
);

insert into public.puntos_orden (asamblea_id, orden, titulo, descripcion, requiere_votacion, materia, tipo_mayoria) values
  ('00000000-0000-4000-8000-000000000101', 1, 'Lectura y aprobación del acta anterior', null, true, 'ordinaria', 'simple'),
  ('00000000-0000-4000-8000-000000000101', 2, 'Aprobación de cuentas de 2026', 'Ingresos y gastos del ejercicio.', true, 'ordinaria', 'simple'),
  ('00000000-0000-4000-8000-000000000101', 3, 'Modificación del artículo 8 de los estatutos', 'Cambio de la cuota anual.', true, 'estatutos', 'cualificada'),
  ('00000000-0000-4000-8000-000000000101', 4, 'Ruegos y preguntas', null, false, 'ordinaria', 'simple');
