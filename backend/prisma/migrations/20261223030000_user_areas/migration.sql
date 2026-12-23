ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'VISUALIZACAO';
ALTER TABLE "User" ADD COLUMN "areaAccess" JSONB, ADD COLUMN "dashboardNote" TEXT NOT NULL DEFAULT '';

-- Preserve os níveis anteriores por módulo, inclusive os personalizados.
WITH previous AS (
 SELECT u.id, COALESCE(c.access::text,'NENHUM') AS crm,
 COALESCE(a.access::text,'NENHUM') AS adm
 FROM "User" u
 LEFT JOIN "Permission" c ON c.role=u.role AND c.module='CRM'
 LEFT JOIN "Permission" a ON a.role=u.role AND a.module='ADMINISTRATIVO'
 WHERE u.role <> 'GESTOR'
)
UPDATE "User" u SET "areaAccess" = jsonb_build_object(
 'atendimento',p.crm,'contatos',p.crm,'funil',p.crm,'agenda',p.crm,
 'cadastros',p.adm,'vendas',p.adm,'dashboard',
 CASE WHEN p.crm='NENHUM' AND p.adm='NENHUM' THEN 'NENHUM' ELSE 'VER' END)
FROM previous p WHERE u.id=p.id;
