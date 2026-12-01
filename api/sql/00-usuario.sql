-- Ejecutar en MySQL Workbench conectado como root.
-- Crea la base fisioapp y el usuario de la API (solo permisos sobre esa base).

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
