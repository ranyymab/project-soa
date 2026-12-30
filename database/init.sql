-- Systeme Hospitalier Interoperable - database creation (MariaDB / MySQL)
-- Each service owns its own database. Tables are created by JPA/Hibernate (hbm2ddl=update).
-- Usage: mysql -u root < database/init.sql

CREATE DATABASE IF NOT EXISTS hospital_patient      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS hospital_appointment  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS hospital_prescription CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS hospital_lab          CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS hospital_legacy       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Optional least-privilege application account (local demo).
-- CREATE USER IF NOT EXISTS 'hospital'@'localhost' IDENTIFIED BY 'hospital';
-- GRANT ALL PRIVILEGES ON hospital_patient.* TO 'hospital'@'localhost';
-- GRANT ALL PRIVILEGES ON hospital_appointment.* TO 'hospital'@'localhost';
-- GRANT ALL PRIVILEGES ON hospital_prescription.* TO 'hospital'@'localhost';
-- GRANT ALL PRIVILEGES ON hospital_lab.* TO 'hospital'@'localhost';
-- GRANT ALL PRIVILEGES ON hospital_legacy.* TO 'hospital'@'localhost';
-- FLUSH PRIVILEGES;
