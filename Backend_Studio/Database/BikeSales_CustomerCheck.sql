ROLLBACK;

-- ============================================================
-- Bike sales to customers not ready for registration
-- (2026-11-24, report only : nothing is changed)
--
-- Every live Sales Invoice - MB whose customer is an Outside
-- customer, or an Inbound customer missing a BRTA Form-17
-- detail (the same rules as BikeSaleCustomerRules in the API).
-- Fix each customer on Customer Profiles : Edit -> Inbound tab
-- (conversion) -> fill the listed fields -> Update.
-- Run after CustomerProfiles_Gender.sql. ASCII only.
-- ============================================================

WITH c AS
(
    SELECT p."CustomerId",
           p."CustomerCode",
           p."DisplayName",
           p."CustomerType",
           concat_ws(', ',
               CASE WHEN p."CustomerType" <> 'Inbound' THEN 'Conversion to Inbound' END,
               CASE WHEN NOT (p."CustomerType" = 'Inbound' AND p."IsCorporate") AND btrim(p."FatherName") = '' THEN 'Father''s Name' END,
               CASE WHEN NOT (p."CustomerType" = 'Inbound' AND p."IsCorporate") AND btrim(p."MotherName") = '' THEN 'Mother''s Name' END,
               CASE WHEN NOT (p."CustomerType" = 'Inbound' AND p."IsCorporate") AND btrim(p."Gender") = '' THEN 'Sex' END,
               CASE WHEN NOT (p."CustomerType" = 'Inbound' AND p."IsCorporate") AND btrim(p."NidNo") = '' THEN 'NID No' END,
               CASE WHEN NOT (p."CustomerType" = 'Inbound' AND p."IsCorporate") AND p."DateOfBirth" IS NULL THEN 'Date of Birth' END,
               CASE WHEN p."CustomerType" = 'Inbound' AND p."IsCorporate" AND btrim(p."ContactPersonName") = '' THEN 'Contact Person' END,
               CASE WHEN p."CustomerType" = 'Inbound' AND p."IsCorporate" AND btrim(p."ContactPersonNid") = '' THEN 'Contact Person NID' END,
               CASE WHEN btrim(p."PresentAddress") = '' THEN 'Present Address' END,
               CASE WHEN btrim(p."RegistrationAddress") = '' THEN 'Registration Address' END,
               CASE WHEN p."LocationId" IS NULL THEN 'Location' END
           ) AS "Missing"
    FROM   public."CustomerProfiles" p
    WHERE  NOT p."IsDeleted"
)
SELECT h."InvoiceNo",
       h."InvoiceDate",
       h."Status",
       c."CustomerCode",
       c."DisplayName"  AS "Customer",
       c."CustomerType",
       c."Missing"
FROM   public."SalesInvoicesMb" h
JOIN   c ON c."CustomerId" = h."CustomerId"
WHERE  NOT h."IsDeleted"
AND    c."Missing" <> ''
ORDER  BY h."InvoiceDate" DESC, h."InvoiceNo";
