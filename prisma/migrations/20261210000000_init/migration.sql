-- CreateTable
CREATE TABLE `admin_users` (
    `id` CHAR(24) NOT NULL,
    `username` VARCHAR(32) NOT NULL,
    `email` VARCHAR(254) NULL,
    `passwordHash` VARCHAR(100) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `role` ENUM('owner', 'staff') NOT NULL DEFAULT 'staff',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `mustChangePassword` BOOLEAN NOT NULL DEFAULT false,
    `passwordChangedAt` DATETIME(3) NULL,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `admin_users_username_key`(`username`),
    UNIQUE INDEX `admin_users_email_key`(`email`),
    INDEX `admin_users_active_idx`(`active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `customers` (
    `id` CHAR(24) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `name` VARCHAR(100) NOT NULL,
    `passwordHash` VARCHAR(100) NOT NULL,
    `locale` ENUM('ar', 'en') NOT NULL DEFAULT 'ar',
    `emailVerifiedAt` DATETIME(3) NULL,
    `passwordChangedAt` DATETIME(3) NULL,
    `lastLoginAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `customers_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `auth_tokens` (
    `id` CHAR(24) NOT NULL,
    `customerId` CHAR(24) NOT NULL,
    `purpose` VARCHAR(32) NOT NULL,
    `tokenHash` CHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `auth_tokens_tokenHash_key`(`tokenHash`),
    INDEX `auth_tokens_customerId_purpose_idx`(`customerId`, `purpose`),
    INDEX `auth_tokens_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `banners` (
    `id` CHAR(24) NOT NULL,
    `titleAr` VARCHAR(300) NOT NULL,
    `titleEn` VARCHAR(300) NOT NULL,
    `subtitleAr` VARCHAR(500) NOT NULL DEFAULT '',
    `subtitleEn` VARCHAR(500) NOT NULL DEFAULT '',
    `image` VARCHAR(1024) NOT NULL,
    `imageKey` VARCHAR(512) NULL,
    `link` VARCHAR(1024) NOT NULL DEFAULT '',
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `banners_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `coupons` (
    `id` CHAR(24) NOT NULL,
    `code` VARCHAR(64) NOT NULL,
    `type` ENUM('percent', 'fixed') NOT NULL,
    `value` DOUBLE NOT NULL,
    `minSubtotal` DOUBLE NULL,
    `expiresAt` DATETIME(3) NULL,
    `usageLimit` INTEGER NULL,
    `usedCount` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `coupons_code_key`(`code`),
    INDEX `coupons_active_idx`(`active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `products` (
    `id` CHAR(24) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `category` VARCHAR(64) NOT NULL,
    `nameAr` VARCHAR(300) NOT NULL,
    `nameEn` VARCHAR(300) NOT NULL,
    `descriptionAr` TEXT NOT NULL,
    `descriptionEn` TEXT NOT NULL,
    `price` DOUBLE NOT NULL,
    `compareAtPrice` DOUBLE NULL,
    `images` JSON NOT NULL,
    `imageMeta` JSON NULL,
    `variants` JSON NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `isCustomizable` BOOLEAN NOT NULL DEFAULT false,
    `allowText` BOOLEAN NOT NULL DEFAULT false,
    `allowPhoto` BOOLEAN NOT NULL DEFAULT false,
    `maxChars` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `products_slug_key`(`slug`),
    INDEX `products_active_category_sortOrder_idx`(`active`, `category`, `sortOrder`),
    INDEX `products_active_featured_sortOrder_idx`(`active`, `featured`, `sortOrder`),
    INDEX `products_active_stock_idx`(`active`, `stock`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `orders` (
    `id` CHAR(24) NOT NULL,
    `orderNumber` VARCHAR(32) NOT NULL,
    `customerId` CHAR(24) NULL,
    `customerName` VARCHAR(200) NOT NULL,
    `customerPhone` VARCHAR(32) NOT NULL,
    `customerEmail` VARCHAR(254) NULL,
    `customerAddress` TEXT NOT NULL,
    `governorate` VARCHAR(100) NOT NULL,
    `governorateAr` VARCHAR(100) NULL,
    `governorateEn` VARCHAR(100) NULL,
    `subtotal` DOUBLE NOT NULL,
    `shippingFee` DOUBLE NOT NULL,
    `discount` DOUBLE NOT NULL DEFAULT 0,
    `total` DOUBLE NOT NULL,
    `paymentMethod` ENUM('instapay', 'vodafone_cash') NOT NULL,
    `receiptKey` VARCHAR(512) NULL,
    `receiptHistory` JSON NOT NULL,
    `paymentRejectionReason` TEXT NULL,
    `couponCode` VARCHAR(64) NULL,
    `idempotencyKey` VARCHAR(128) NULL,
    `stockRestored` BOOLEAN NOT NULL DEFAULT false,
    `status` ENUM('pending_payment', 'payment_review', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled') NOT NULL DEFAULT 'pending_payment',
    `statusHistory` JSON NOT NULL,
    `internalNotes` JSON NOT NULL,
    `tracking` JSON NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `orders_orderNumber_key`(`orderNumber`),
    UNIQUE INDEX `orders_idempotencyKey_key`(`idempotencyKey`),
    INDEX `orders_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `orders_status_updatedAt_idx`(`status`, `updatedAt`),
    INDEX `orders_createdAt_idx`(`createdAt`),
    INDEX `orders_customerPhone_idx`(`customerPhone`),
    INDEX `orders_customerEmail_idx`(`customerEmail`),
    INDEX `orders_customerId_idx`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_items` (
    `id` CHAR(24) NOT NULL,
    `orderId` CHAR(24) NOT NULL,
    `position` INTEGER NOT NULL,
    `productId` CHAR(24) NOT NULL,
    `slug` VARCHAR(200) NOT NULL,
    `nameAr` VARCHAR(300) NOT NULL,
    `nameEn` VARCHAR(300) NOT NULL,
    `image` VARCHAR(1024) NOT NULL,
    `unitPrice` DOUBLE NOT NULL,
    `quantity` INTEGER NOT NULL,
    `variant` JSON NULL,
    `customization` JSON NULL,

    INDEX `order_items_productId_idx`(`productId`),
    UNIQUE INDEX `order_items_orderId_position_key`(`orderId`, `position`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `rate_limits` (
    `key` VARCHAR(255) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `rate_limits_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `settings` (
    `id` INTEGER NOT NULL DEFAULT 1,
    `instapayHandle` VARCHAR(200) NOT NULL,
    `vodafoneCashNumber` VARCHAR(32) NOT NULL,
    `whatsappNumber` VARCHAR(32) NOT NULL,
    `contactEmail` VARCHAR(254) NOT NULL,
    `freeShippingThreshold` DOUBLE NULL,
    `staleOrderExpiryHours` INTEGER NOT NULL DEFAULT 72,
    `storeNameAr` VARCHAR(300) NOT NULL DEFAULT '',
    `storeNameEn` VARCHAR(300) NOT NULL DEFAULT '',
    `announcementBarAr` VARCHAR(500) NOT NULL DEFAULT '',
    `announcementBarEn` VARCHAR(500) NOT NULL DEFAULT '',
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shipping_zones` (
    `id` CHAR(24) NOT NULL,
    `governorateAr` VARCHAR(100) NOT NULL,
    `governorateEn` VARCHAR(100) NOT NULL,
    `fee` DOUBLE NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `updatedBy` VARCHAR(64) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `shipping_zones_governorateEn_key`(`governorateEn`),
    INDEX `shipping_zones_active_idx`(`active`),
    INDEX `shipping_zones_governorateAr_idx`(`governorateAr`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `auth_tokens` ADD CONSTRAINT `auth_tokens_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `orders`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
