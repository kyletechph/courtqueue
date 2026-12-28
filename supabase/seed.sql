-- SAMPLE courts. Replace the names, areas, positions and court counts with real ones.
-- To find a position, long-press the court in Google Maps and copy the two numbers.
insert into venues (name, area, lat, lng, courts, sports) values
  ('Kapitolyo Covered Court', 'Pasig', 14.5715, 121.0585, 2, '{badminton,pickleball}'),
  ('Barangka Covered Court', 'Mandaluyong', 14.5745, 121.0360, 3, '{pickleball}'),
  ('Shaw Badminton Hall', 'Mandaluyong', 14.5835, 121.0505, 6, '{badminton}'),
  ('Concepcion Covered Court', 'Marikina', 14.6505, 121.1030, 2, '{pickleball}'),
  ('Maybunga Sports Hall', 'Pasig', 14.5765, 121.0850, 4, '{badminton,pickleball}');
