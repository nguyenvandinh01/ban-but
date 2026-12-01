import { z } from 'zod';

const slug = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug chỉ chứa chữ thường, số và dấu gạch ngang');

const phone = z
  .string()
  .min(8)
  .max(20)
  .regex(/^[0-9+\s()-]+$/, 'Số điện thoại không hợp lệ');

const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
};

export const registerSchema = z.object({
  email: z.email().max(120),
  password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự').max(128),
  fullName: z.string().min(1).max(100),
  phone: phone.optional(),
});

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});

export const updateProfileSchema = z
  .object({
    fullName: z.string().min(1).max(100).optional(),
    phone: phone.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  });

export const categoryCreateSchema = z.object({
  name: z.string().min(1).max(100),
  slug,
  description: z.string().max(500).nullable().optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Cần ít nhất một trường để cập nhật' },
);

export const productCreateSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(1).max(200),
  slug,
  description: z.string().max(2000).nullable().optional(),
  price: z.number().int().min(0),
  stockQuantity: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
});

/**
 * KHÔNG dùng productCreateSchema.partial(): partial vẫn giữ default của Zod,
 * khiến PUT chỉ sửa giá cũng ghi đè stockQuantity = 0 và isActive = true.
 */
export const productUpdateSchema = z
  .object({
    categoryId: z.string().min(1).optional(),
    name: z.string().min(1).max(200).optional(),
    slug: slug.optional(),
    description: z.string().max(2000).nullable().optional(),
    price: z.number().int().min(0).optional(),
    stockQuantity: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  });

export const productImagesSchema = z.object({
  imageKeys: z.array(z.string().min(1)).min(1).max(5),
});

export const productQuerySchema = z.object({
  ...pagination,
  category: z.string().max(120).optional(),
  q: z.string().max(120).optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name']).default('newest'),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
});

export const cartAddSchema = z.object({
  productId: z.string().min(1),
  quantity: z.number().int().min(1).max(999),
});

export const cartUpdateSchema = z.object({
  quantity: z.number().int().min(1).max(999),
});

export const orderCreateSchema = z.object({
  recipientName: z.string().min(1).max(100),
  recipientPhone: phone,
  shippingAddress: z.string().min(5).max(500),
  note: z.string().max(500).nullable().optional(),
});

export const orderStatusSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'shipping', 'completed', 'cancelled']),
});

export const idempotencySchema = z.string().min(8).max(200);

export const adminOrderQuerySchema = z.object({
  ...pagination,
  status: z
    .enum(['pending', 'confirmed', 'shipping', 'completed', 'cancelled'])
    .optional(),
});

export const adminUserQuerySchema = z.object({ ...pagination });

export const paramIdSchema = z.object({ id: z.string().min(1) });

export const productIdParamSchema = z.object({
  productId: z.string().min(1),
});

export const imageIdParamSchema = z.object({
  id: z.string().min(1),
  imageId: z.string().min(1),
});

export const stockSchema = z.object({
  stockQuantity: z.number().int().min(0),
});

export const adminUserUpdateSchema = z
  .object({
    fullName: z.string().min(1).max(100).optional(),
    phone: phone.nullable().optional(),
    role: z.enum(['customer', 'admin']).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  });
