-- نقش «ناظر» (فقط‌خواندنی). به دلیل محدودیت پستگرس در استفاده از مقدار جدید enum
-- در همان تراکنش، این مهاجرت جدا و فقط شامل همین دستور است.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'viewer';
