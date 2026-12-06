-- AlterEnum
ALTER TYPE "VerifiedVia" ADD VALUE 'OFFLINE';

-- AlterTable
ALTER TABLE "FeeStructure" ADD COLUMN     "description" TEXT,
ADD COLUMN     "sectionIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "studentIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
