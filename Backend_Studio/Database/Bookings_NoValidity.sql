ROLLBACK;

-- ============================================================
-- Bookings (MB / SP / AC) : no validity (2026-11-22)
--
-- A booking never expires any more. The three "Booking Validity"
-- switches are taken off System Configuration (soft delete) :
--   CFG-MOD-008-0092  Booking Validity
--   CFG-MOD-008-0096  Booking Validity - SP
--   CFG-MOD-008-0100  Booking Validity - AC
-- "Minimum Booking Amount" (0091 / 0095 / 0099) stays a switch.
-- The "ValidUntil" column of "Bookings" stays; it is not read.
--
-- Run after Bookings_Engine.sql.
-- Safe to run more than once. Run the whole script (F5).
-- ASCII only.
-- ============================================================

BEGIN;

UPDATE "SystemConfigurations"
SET    "IsDeleted" = true
WHERE  "ConfigurationCode" IN ('CFG-MOD-008-0092', 'CFG-MOD-008-0096', 'CFG-MOD-008-0100')
AND    NOT "IsDeleted";

COMMIT;

SELECT "ConfigurationCode", "ConfigurationName", "IsDeleted"
FROM   "SystemConfigurations"
WHERE  "ConfigurationCode" BETWEEN 'CFG-MOD-008-0091' AND 'CFG-MOD-008-0102'
ORDER  BY "ConfigurationCode";
