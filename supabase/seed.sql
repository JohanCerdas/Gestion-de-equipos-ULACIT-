-- Opcional. Datos de catálogo; no crea usuarios ni contraseñas.
insert into public.equipment(code,name,category,location,description,status) values
('UL-LAP-001','Laptop Dell Latitude','Computadoras','Laboratorio de tecnología','16 GB RAM · Cargador incluido','available'),
('UL-PRO-001','Proyector Epson','Audiovisuales','Biblioteca','HDMI · Control remoto incluido','available'),
('UL-CAM-001','Cámara Canon EOS','Audiovisuales','Laboratorio de medios','Lente 18–55 mm · Estuche incluido','available'),
('UL-TAB-001','Tableta Samsung','Tabletas','Biblioteca','Pantalla de 11 pulgadas · Cargador incluido','available'),
('UL-MIC-001','Micrófono de conferencia','Audio','Laboratorio de medios','Conexión USB · Base incluida','available'),
('UL-LAP-002','Laptop Lenovo ThinkPad','Computadoras','Soporte técnico','Revisión de batería','maintenance')
on conflict(code) do nothing;
