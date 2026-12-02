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
  foto TEXT NULL,
  debe_cambiar_clave TINYINT(1) NOT NULL DEFAULT 0,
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
  tipos_hc JSON NULL,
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
  profesional JSON NULL,
  usuario JSON NULL,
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

CREATE TABLE IF NOT EXISTS hc_tipos (
  id VARCHAR(40) NOT NULL,
  nombre VARCHAR(80) NOT NULL,
  modulos JSON NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS apariencia (
  id VARCHAR(64) NOT NULL,
  id_ips VARCHAR(64) NOT NULL,
  color_primario VARCHAR(20) NOT NULL DEFAULT '#1b6b57',
  color_acento VARCHAR(20) NOT NULL DEFAULT '#c4a35a',
  color_superficie VARCHAR(20) NOT NULL DEFAULT '#f6f4ef',
  color_texto VARCHAR(20) NOT NULL DEFAULT '#1e2a26',
  color_titulo VARCHAR(20) NOT NULL DEFAULT '#1b6b57',
  fuente VARCHAR(180) NOT NULL DEFAULT 'Source Sans 3',
  tamano VARCHAR(20) NOT NULL DEFAULT '15',
  tamano_titulo VARCHAR(20) NOT NULL DEFAULT '22',
  logo_menu TEXT NULL,
  logo_login TEXT NULL,
  fondo_portada TEXT NULL,
  color_velo VARCHAR(20) NOT NULL DEFAULT '#000000',
  opacidad_velo VARCHAR(10) NOT NULL DEFAULT '40',
  color_titulo_portada VARCHAR(20) NOT NULL DEFAULT '#ffffff',
  color_menu VARCHAR(20) NOT NULL DEFAULT '#ffffff',
  tamano_menu VARCHAR(20) NOT NULL DEFAULT '14',
  degradado TEXT NULL,
  sombra_titulos TINYINT(1) NOT NULL DEFAULT 1,
  titulo_pestana VARCHAR(80) NOT NULL DEFAULT 'OrtoRehabVertel',
  icono_pestana TEXT NULL,
  segundos_imagen VARCHAR(10) NOT NULL DEFAULT '10',
  PRIMARY KEY (id),
  UNIQUE KEY uk_apariencia_ips (id_ips)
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

-- Terapia y fisioterapia son el mismo servicio: se unifica en "fisioterapia".
UPDATE vitrina SET tipo = 'fisioterapia' WHERE tipo = 'terapia';
UPDATE facturas_detalle SET categoria = 'fisioterapia' WHERE categoria = 'terapia';
UPDATE citas SET tipo = 'fisioterapia' WHERE tipo = 'terapia';
UPDATE agendas SET clase = 'fisioterapia' WHERE clase = 'terapia';
UPDATE citas SET estado = '0' WHERE estado = 'reservada';
