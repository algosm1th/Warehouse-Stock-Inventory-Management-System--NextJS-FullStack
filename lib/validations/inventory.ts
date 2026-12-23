// lib/validations/inventory.ts
import { z } from "zod";

// MongoDB ObjectId validator (24-character hexadecimal string)
const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid MongoDB ObjectId format");

// 1. Product Create Schema (matches your Product model fields)
export const createProductSchema = z
  .object({
    name: z.string().trim().min(1, "Product name is required").max(150),
    sku: z.string().trim().min(1, "SKU is required").max(80),
    price: z
      .number({ invalid_type_error: "Price must be a number" })
      .nonnegative("Price cannot be negative"),
    quantity: z
      .number({ invalid_type_error: "Quantity must be a number" })
      .int("Quantity must be an integer")
      .nonnegative("Stock quantity cannot be negative"),
    reservedQuantity: z.number().int().nonnegative().optional(),
    status: z.string().trim().min(1, "Status is required"),
    categoryId: objectIdSchema,
    supplierId: objectIdSchema,
    qrCodeUrl: z.string().url().optional().nullable(),
    qrCodeFileId: z.string().optional().nullable(),
    imageUrl: z.string().url().optional().nullable(),
    imageFileId: z.string().optional().nullable(),
    expirationDate: z.string().datetime().optional().nullable(),
  })
  .strict(); // Rejects unexpected extra fields (e.g., userId, deletedAt, isAdmin)

// 2. Product Update Schema (allows partial updates, still blocks negative values & extra keys)
export const updateProductSchema = createProductSchema.partial().strict();

// 3. Order Item & Order Create Schemas (matches Order & OrderItem models)
export const orderItemSchema = z
  .object({
    productId: objectIdSchema,
    productName: z.string().trim().min(1).optional(),
    sku: z.string().trim().optional().nullable(),
    quantity: z
      .number({ invalid_type_error: "Quantity must be a number" })
      .int("Quantity must be a whole number")
      .positive("Order quantity must be at least 1"),
    price: z
      .number({ invalid_type_error: "Price must be a number" })
      .nonnegative("Item price cannot be negative"),
    subtotal: z.number().nonnegative().optional(),
    warehouseId: objectIdSchema.optional().nullable(),
    warehouseName: z.string().optional().nullable(),
  })
  .strict();

export const createOrderSchema = z
  .object({
    clientId: objectIdSchema.optional().nullable(),
    status: z
      .enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"])
      .optional(),
    paymentStatus: z.enum(["unpaid", "paid", "refunded", "partial"]).optional(),
    tax: z.number().nonnegative("Tax cannot be negative").optional().nullable(),
    shipping: z.number().nonnegative("Shipping cannot be negative").optional().nullable(),
    discount: z.number().nonnegative("Discount cannot be negative").optional().nullable(),
    shippingAddress: z.record(z.string(), z.any()).optional().nullable(),
    billingAddress: z.record(z.string(), z.any()).optional().nullable(),
    notes: z.string().max(1000).optional().nullable(),
    items: z.array(orderItemSchema).min(1, "Order must include at least one item"),
  })
  .strict(); // Rejects extra fields like overriding subtotal/total/userId directly
