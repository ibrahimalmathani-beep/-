import type { ErrorCode } from "@/server/errors";

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  FORBIDDEN: "ليست لديك صلاحية لهذه العملية.",
  VALIDATION: "تحقق من البيانات المدخلة.",
  NOT_FOUND: "العنصر غير موجود.",
  ALREADY_REVIEWED: "تمت مراجعة هذا الطلب من شخص آخر. حدّث الصفحة.",
  DATE_OUT_OF_RANGE: "يمكن التسجيل لليوم أو لآخر 3 أيام فقط.",
  PENDING_WITHDRAWAL_EXISTS: "لديك طلب سحبية بانتظار الاعتماد. انتظر قرار الطلب الحالي.",
  OVERDRAFT_REQUIRES_PERMISSION: "المبلغ أعلى من رصيد الخياط. الاعتماد بيد المدير.",
  NOTHING_TO_SETTLE: "لا يوجد رصيد مستحق للتصفية.",
  ALREADY_REVERSED: "تم إلغاء هذه الحركة مسبقًا.",
  LAST_ADMIN: "لا يمكن إزالة آخر مدير للنظام. أضف مديرًا آخر أولًا.",
  INVALID_CREDENTIALS: "رقم الجوال أو كلمة المرور غير صحيحة.",
  TOO_MANY_ATTEMPTS: "محاولات كثيرة خاطئة. انتظر ربع ساعة ثم حاول، أو اطلب من المدير إعادة تعيين كلمة المرور.",
};
