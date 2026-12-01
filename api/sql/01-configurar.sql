-- Ejecutar en MySQL Workbench conectado como root.
-- Crea el usuario de la API, las tablas y el administrador.
-- La base debe llamarse fisioapp (la crea si aun no existe).

CREATE DATABASE IF NOT EXISTS fisioapp
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'fisio_api'@'localhost' IDENTIFIED BY 'Utk0m1-_N4QLixf9mRojG_Zv';
CREATE USER IF NOT EXISTS 'fisio_api'@'127.0.0.1' IDENTIFIED BY 'Utk0m1-_N4QLixf9mRojG_Zv';

ALTER USER 'fisio_api'@'localhost' IDENTIFIED BY 'Utk0m1-_N4QLixf9mRojG_Zv';
ALTER USER 'fisio_api'@'127.0.0.1' IDENTIFIED BY 'Utk0m1-_N4QLixf9mRojG_Zv';

GRANT ALL PRIVILEGES ON fisioapp.* TO 'fisio_api'@'localhost';
GRANT ALL PRIVILEGES ON fisioapp.* TO 'fisio_api'@'127.0.0.1';
FLUSH PRIVILEGES;

USE fisioapp;
CREATE TABLE IF NOT EXISTS usuarios (
  id VARCHAR(64) NOT NULL,
  email VARCHAR(180) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nombre VARCHAR(120) NOT NULL DEFAULT '',
  apellido VARCHAR(120) NOT NULL DEFAULT '',
  telefono VARCHAR(40) NOT NULL DEFAULT '',
  rol ENUM('admin', 'profesional', 'usuario') NOT NULL DEFAULT 'usuario',
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  tipo_documento VARCHAR(10) NULL,
  num_documento VARCHAR(40) NULL,
  tipo_consulta VARCHAR(80) NULL,
  tarjeta_profesional VARCHAR(80) NULL,
  doc VARCHAR(80) NOT NULL DEFAULT '',
  modulos_permitidos JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS profesionales (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  rol VARCHAR(40) NOT NULL DEFAULT 'profesional',
  name1 VARCHAR(120) NOT NULL DEFAULT '',
  name2 VARCHAR(120) NOT NULL DEFAULT '',
  apell1 VARCHAR(120) NOT NULL DEFAULT '',
  apell2 VARCHAR(120) NOT NULL DEFAULT '',
  tipo VARCHAR(80) NOT NULL DEFAULT '',
  doc VARCHAR(80) NOT NULL DEFAULT '',
  cel VARCHAR(40) NOT NULL DEFAULT '',
  correo VARCHAR(180) NOT NULL DEFAULT '',
  reg_medico VARCHAR(80) NOT NULL DEFAULT '',
  tarjeta_profesional VARCHAR(80) NOT NULL DEFAULT '',
  tipo_documento VARCHAR(10) NOT NULL DEFAULT '',
  num_documento VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(180) NOT NULL DEFAULT '',
  telefono VARCHAR(40) NOT NULL DEFAULT '',
  estado VARCHAR(20) NOT NULL DEFAULT 'activo',
  firma MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_profesionales_ips (id_ips),
  KEY idx_profesionales_estado (estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pacientes (
  id VARCHAR(64) NOT NULL,
  numdoc VARCHAR(40) NOT NULL,
  name1 VARCHAR(120) NOT NULL DEFAULT '',
  name2 VARCHAR(120) NOT NULL DEFAULT '',
  apell1 VARCHAR(120) NOT NULL DEFAULT '',
  apell2 VARCHAR(120) NOT NULL DEFAULT '',
  celular VARCHAR(40) NOT NULL DEFAULT '',
  email VARCHAR(180) NOT NULL DEFAULT '',
  dir VARCHAR(255) NOT NULL DEFAULT '',
  fnacimiento DATE NULL,
  tipo_documento VARCHAR(10) NOT NULL DEFAULT '',
  sexo VARCHAR(20) NOT NULL DEFAULT '',
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uk_pacientes_numdoc (numdoc)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS datos_empresa (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL,
  nombre VARCHAR(180) NOT NULL DEFAULT '',
  nit VARCHAR(40) NOT NULL DEFAULT '',
  descripcion TEXT NULL,
  direccion VARCHAR(255) NOT NULL DEFAULT '',
  celular VARCHAR(40) NOT NULL DEFAULT '',
  wsp VARCHAR(40) NOT NULL DEFAULT '',
  logo TEXT NULL,
  tamano_logo VARCHAR(20) NOT NULL DEFAULT '112',
  padding_logo VARCHAR(20) NOT NULL DEFAULT '0',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_empresa_ips (id_ips)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS datos_pagina (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL,
  quienessomos TEXT NULL,
  mision TEXT NULL,
  vision TEXT NULL,
  nuestrosservicios TEXT NULL,
  nuestrosservicios_lm TEXT NULL,
  clasesrutinas TEXT NULL,
  clasesrutinas_lm TEXT NULL,
  tiendaonline TEXT NULL,
  tiendaonline_lm TEXT NULL,
  slogan VARCHAR(180) NOT NULL DEFAULT 'Tu recuperación es nuestro objetivo !',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_pagina_ips (id_ips)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS agendas (
  id VARCHAR(64) NOT NULL,
  id_profesional VARCHAR(64) NOT NULL,
  fecha DATE NOT NULL,
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  clase VARCHAR(80) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_agendas_fecha (fecha),
  KEY idx_agendas_prof (id_profesional)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS citas (
  id VARCHAR(64) NOT NULL,
  paciente VARCHAR(180) NOT NULL DEFAULT '',
  numdoc VARCHAR(40) NOT NULL DEFAULT '',
  telpaciente VARCHAR(40) NOT NULL DEFAULT '',
  estado VARCHAR(40) NOT NULL DEFAULT 'reservada',
  hora VARCHAR(20) NOT NULL DEFAULT '',
  id_agenda VARCHAR(64) NULL,
  tipo VARCHAR(80) NOT NULL DEFAULT '',
  fecha DATE NULL,
  idprofesional VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_citas_agenda (id_agenda),
  KEY idx_citas_fecha (fecha),
  KEY idx_citas_prof (idprofesional)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS vitrina (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  tipo VARCHAR(80) NOT NULL DEFAULT '',
  nombre VARCHAR(180) NOT NULL DEFAULT '',
  descripcion TEXT NULL,
  precio DECIMAL(12,2) NULL,
  precio_compra DECIMAL(12,2) NULL,
  precios JSON NULL,
  cant INT NOT NULL DEFAULT 0,
  publicado TINYINT(1) NOT NULL DEFAULT 1,
  img TEXT NULL,
  imagenes JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vitrina_ips (id_ips),
  KEY idx_vitrina_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS facturas_cabecera (
  id VARCHAR(64) NOT NULL,
  idpac VARCHAR(64) NOT NULL,
  idfact VARCHAR(64) NOT NULL,
  idips VARCHAR(64) NOT NULL DEFAULT '1',
  fecha DATE NOT NULL,
  id_usuario VARCHAR(64) NULL,
  nombre_usuario VARCHAR(180) NOT NULL DEFAULT '',
  vendido_en DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fact_cab_fecha (fecha),
  KEY idx_fact_cab_idfact (idfact),
  KEY idx_fact_cab_ips (idips)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS facturas_detalle (
  id VARCHAR(64) NOT NULL,
  cabecera_id VARCHAR(64) NULL,
  idpac VARCHAR(64) NOT NULL,
  idfact VARCHAR(64) NOT NULL,
  idips VARCHAR(64) NOT NULL DEFAULT '1',
  categoria VARCHAR(80) NOT NULL DEFAULT '',
  nombre VARCHAR(180) NOT NULL DEFAULT '',
  combo VARCHAR(180) NOT NULL DEFAULT '',
  precio DECIMAL(12,2) NOT NULL DEFAULT 0,
  precio_compra DECIMAL(12,2) NULL,
  cant INT NOT NULL DEFAULT 1,
  subt DECIMAL(12,2) NOT NULL DEFAULT 0,
  fecha DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fact_det_cab (cabecera_id),
  KEY idx_fact_det_idfact (idfact),
  KEY idx_fact_det_fecha (fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventario_movimientos (
  id VARCHAR(64) NOT NULL,
  id_producto VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL DEFAULT '1',
  tipo ENUM('entrada','salida') NOT NULL,
  cantidad INT NOT NULL,
  stock_resultante INT NOT NULL,
  origen VARCHAR(40) NOT NULL DEFAULT 'manual',
  numero_ingreso VARCHAR(40) NOT NULL DEFAULT '',
  idfact VARCHAR(64) NULL,
  id_usuario VARCHAR(64) NOT NULL,
  nombre_usuario VARCHAR(180) NOT NULL DEFAULT '',
  nota VARCHAR(240) NOT NULL DEFAULT '',
  ocurrido_en DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_inv_producto (id_producto),
  KEY idx_inv_fecha (ocurrido_en),
  KEY idx_inv_tipo (tipo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS counters (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL,
  id_fact INT NOT NULL DEFAULT 1,
  id_ingreso INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uk_counters_ips (id_ips)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hc_cabeceras (
  id VARCHAR(64) NOT NULL,
  idpaciente VARCHAR(64) NOT NULL,
  idprofesional VARCHAR(64) NOT NULL,
  idips VARCHAR(64) NOT NULL DEFAULT '1',
  tipo_c VARCHAR(80) NOT NULL DEFAULT '',
  fecha VARCHAR(40) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_hc_pac (idpaciente),
  KEY idx_hc_prof (idprofesional)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS hc_secciones (
  coleccion VARCHAR(64) NOT NULL,
  idhc VARCHAR(64) NOT NULL,
  idpaciente VARCHAR(64) NOT NULL DEFAULT '',
  idprofesional VARCHAR(64) NOT NULL DEFAULT '',
  idips VARCHAR(64) NOT NULL DEFAULT '1',
  fecha VARCHAR(40) NOT NULL DEFAULT '',
  payload JSON NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (coleccion, idhc),
  KEY idx_hc_sec_pac (idpaciente)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS catalogos (
  id BIGINT NOT NULL AUTO_INCREMENT,
  tipo VARCHAR(20) NOT NULL,
  codigo VARCHAR(40) NOT NULL DEFAULT '',
  nombre VARCHAR(500) NOT NULL DEFAULT '',
  payload JSON NOT NULL,
  PRIMARY KEY (id),
  KEY idx_cat_tipo (tipo),
  KEY idx_cat_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS archivos (
  nombre VARCHAR(180) NOT NULL,
  mime VARCHAR(120) NOT NULL,
  tamano INT UNSIGNED NOT NULL,
  contenido LONGBLOB NOT NULL,
  optimizada TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO usuarios (
  id, email, password_hash, nombre, apellido, telefono, rol, id_ips, estado, doc, modulos_permitidos
)
SELECT
  'd4a25317-879f-4805-b320-32f0f38e01b1',
  'admin@fisio.local',
  '$2a$10$JvJ/JS4PYREsUYNr6r8e.etEVPvhqYkCCJHCNUaGfx4Qoaq58dNv6',
  'Administrador',
  '',
  '',
  'admin',
  '1',
  'activo',
  '',
  '["home","quienes_somos","about","users_admin","agendas","reservas","hc","informes","vitrina","ventas","profesional","parametros"]'
WHERE NOT EXISTS (
  SELECT 1 FROM usuarios WHERE email = 'admin@fisio.local'
);

INSERT INTO counters (id, id_ips, id_fact)
SELECT 'fcec53c8-58f1-42f8-8f68-cc813680be51', '1', 1
WHERE NOT EXISTS (
  SELECT 1 FROM counters WHERE id_ips = '1'
);
