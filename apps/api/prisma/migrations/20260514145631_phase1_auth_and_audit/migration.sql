-- CreateEnum
CREATE TYPE "SupplierUserStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "CustomerAuthStatus" AS ENUM ('ACTIVE', 'SUSPENDED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AuditAction" ADD VALUE 'LOGIN_FAILED';
ALTER TYPE "AuditAction" ADD VALUE 'LOGIN_LOCKED';
ALTER TYPE "AuditAction" ADD VALUE 'SUPPLIER_LOGIN';
ALTER TYPE "AuditAction" ADD VALUE 'CUSTOMER_LOGIN';
ALTER TYPE "AuditAction" ADD VALUE 'SUPPLIER_QUOTE';
ALTER TYPE "AuditAction" ADD VALUE 'SUPPLIER_ACCEPT';
ALTER TYPE "AuditAction" ADD VALUE 'SUPPLIER_REJECT';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_INITIATED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_SUCCEEDED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_FAILED';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_REFUNDED';
ALTER TYPE "AuditAction" ADD VALUE 'UNAUTHORIZED_ACCESS';

-- CreateTable
CREATE TABLE "supplier_users" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "email" CITEXT NOT NULL,
    "fullName" TEXT,
    "phoneE164" TEXT,
    "status" "SupplierUserStatus" NOT NULL DEFAULT 'INVITED',
    "language" "Language" NOT NULL DEFAULT 'en',
    "lastLoginAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "supplier_magic_links" (
    "id" TEXT NOT NULL,
    "supplierUserId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "supplier_magic_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_auths" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "status" "CustomerAuthStatus" NOT NULL DEFAULT 'ACTIVE',
    "lastLoginAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_auths_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_magic_links" (
    "id" TEXT NOT NULL,
    "customerAuthId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "channel" TEXT NOT NULL DEFAULT 'whatsapp',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "ip" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_magic_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_attempts" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT,
    "email" CITEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "succeeded" BOOLEAN NOT NULL DEFAULT false,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "supplier_users_supplierId_status_idx" ON "supplier_users"("supplierId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_users_tenantId_email_key" ON "supplier_users"("tenantId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "supplier_magic_links_tokenHash_key" ON "supplier_magic_links"("tokenHash");

-- CreateIndex
CREATE INDEX "supplier_magic_links_supplierUserId_expiresAt_idx" ON "supplier_magic_links"("supplierUserId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "customer_auths_customerId_key" ON "customer_auths"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "customer_magic_links_tokenHash_key" ON "customer_magic_links"("tokenHash");

-- CreateIndex
CREATE INDEX "customer_magic_links_customerAuthId_expiresAt_idx" ON "customer_magic_links"("customerAuthId", "expiresAt");

-- CreateIndex
CREATE INDEX "login_attempts_email_createdAt_idx" ON "login_attempts"("email", "createdAt");

-- CreateIndex
CREATE INDEX "login_attempts_ip_createdAt_idx" ON "login_attempts"("ip", "createdAt");

-- AddForeignKey
ALTER TABLE "supplier_users" ADD CONSTRAINT "supplier_users_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "supplier_magic_links" ADD CONSTRAINT "supplier_magic_links_supplierUserId_fkey" FOREIGN KEY ("supplierUserId") REFERENCES "supplier_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_auths" ADD CONSTRAINT "customer_auths_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_magic_links" ADD CONSTRAINT "customer_magic_links_customerAuthId_fkey" FOREIGN KEY ("customerAuthId") REFERENCES "customer_auths"("id") ON DELETE CASCADE ON UPDATE CASCADE;
